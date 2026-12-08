const fields = [
  ['domain', 'Domain'],
  ['subdomain', 'Subdomain'],
  ['label', 'Competency title'],
  ['statement', 'Competency statement'],
];

const domainAliases = [
  ['Design', 'Learning design', 'Instructional design', 'Learning experience design'],
  ['Human–Machine Teaming', 'HMT', 'Human and machine teaming', 'Human–Machine Teaming (HMT)', 'HMT (Human–Machine Teaming)'],
];

const maxCharacters = 1_000_000;
const maxRows = 2_000;
const maxColumns = 128;

// Headers and domain names can vary in typography. Imported competency text stays intact.
function lookupKey(value) {
  return value.normalize('NFKC').toLowerCase().replace(/&/gu, 'and').replace(/[^\p{L}\p{N}]+/gu, '');
}

function identityText(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[‐‑‒–—]/gu, '-').replace(/\s+/gu, ' ').trim();
}

function preview(value) {
  const text = value.replace(/\s+/gu, ' ').trim();
  return text.length > 80 ? `${text.slice(0, 79)}…` : text;
}

function indexDomains(domains) {
  if (!Array.isArray(domains) || !domains.length) throw new Error('Provide the Atlas domain list before importing a table.');
  const result = new Map();
  for (const domain of domains) {
    if (!domain || typeof domain.id !== 'string' || !domain.id.trim() || typeof domain.label !== 'string' || !domain.label.trim()) {
      throw new Error('Each Atlas domain needs an ID and a display name.');
    }
    const names = [domain.label, domain.id];
    if (typeof domain.short === 'string' && domain.short.trim()) names.push(domain.short);
    const known = new Set(names.map(lookupKey));
    for (const aliases of domainAliases) {
      if (aliases.some(alias => known.has(lookupKey(alias)))) names.push(...aliases);
    }
    for (const name of names) {
      const key = lookupKey(name);
      if (!key) continue;
      if (result.has(key) && result.get(key) !== domain.id) {
        throw new Error(`The Atlas domain name “${preview(name)}” matches more than one domain.`);
      }
      result.set(key, domain.id);
    }
  }
  return result;
}

// Quoted cells may contain a delimiter, line break, or a doubled quote. A row number
// counts spreadsheet records, so a line break inside a cell does not shift error locations.
function* records(text, delimiter) {
  let cells = [];
  let cell = '';
  let state = 'plain';
  let atStart = true;
  let rowNumber = 1;

  function endCell() {
    if (cells.length >= maxColumns) throw new Error(`Row ${rowNumber} exceeds ${maxColumns} columns. Copy only the matrix and its review columns.`);
    cells.push(cell);
    cell = '';
    state = 'plain';
    atStart = true;
  }

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (state === 'quoted') {
      if (c !== '"') {
        cell += c;
      } else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else {
        state = 'closed';
      }
      continue;
    }
    if (c === delimiter) {
      endCell();
      continue;
    }
    if (c === '\r' || c === '\n') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      endCell();
      if (cells.some(value => value.trim())) yield { rowNumber, cells };
      cells = [];
      rowNumber++;
      continue;
    }
    if (state === 'closed') {
      if (c === ' ' || c === '\t') continue;
      throw new Error(`Row ${rowNumber} has text after a closing quote. Put the whole cell inside double quotes and double any quote inside it.`);
    }
    if (c === '"' && atStart) {
      cell = '';
      state = 'quoted';
      continue;
    }
    cell += c;
    if (c !== ' ' && c !== '\t') atStart = false;
  }
  if (state === 'quoted') throw new Error(`Row ${rowNumber} has an unclosed quote. Close the quoted cell or copy the row again from the spreadsheet.`);
  endCell();
  if (cells.some(value => value.trim())) yield { rowNumber, cells };
}

const headingNames = new Map(fields.map(([key, label]) => [lookupKey(label), key]));

function chooseTable(text) {
  // Score only the header. Commas, tabs and newlines in the body cannot change the format.
  let best;
  let parseError;
  for (const delimiter of ['\t', ',']) {
    try {
      const rows = records(text, delimiter);
      const header = rows.next().value;
      if (!header) continue;
      const names = header.cells.map(cell => headingNames.get(lookupKey(cell)));
      const matches = new Set(names.filter(Boolean)).size;
      if (!best || matches > best.matches || (matches === best.matches && header.cells.length > best.header.cells.length)) {
        best = { header, names, matches, rows };
      }
    } catch (error) {
      parseError ??= error;
    }
  }
  if (parseError && (!best || (!best.matches && best.header.cells.length === 1))) throw parseError;
  if (!best) throw new Error('Paste a table with a header and at least one competency row.');
  return best;
}

/** Convert pasted spreadsheet text to local Atlas rows. This function performs no I/O. */
export function parseCompetencyTable(text, domains) {
  if (typeof text !== 'string') throw new Error('Paste a table with a header and at least one competency row.');
  if (text.length > maxCharacters) throw new Error('The pasted table exceeds 1,000,000 characters. Copy a smaller range.');
  if (!text.trim()) throw new Error('Paste a table with a header and at least one competency row.');
  const table = chooseTable(text.replace(/^\uFEFF/u, ''));
  const positions = new Map();
  const missing = [];
  for (const [key, label] of fields) {
    const index = table.names.indexOf(key);
    if (index < 0) {
      missing.push(label);
    } else if (table.names.indexOf(key, index + 1) >= 0) {
      throw new Error(`The header contains “${label}” twice. Keep one column with that heading.`);
    } else {
      positions.set(key, index);
    }
  }
  if (missing.length) {
    const seen = table.header.cells.filter(cell => cell.trim()).slice(0, 12).map(cell => `“${preview(cell)}”`).join(', ');
    const required = missing.map(label => `“${label}”`).join(', ');
    throw new Error(`The header is missing ${required}. It contains ${seen || 'no headings'}. Copy the header row with the table and use tabs or commas between columns.`);
  }

  const domainIds = indexDomains(domains);
  const existing = new Map();
  const output = [];
  for (const { rowNumber, cells } of table.rows) {
    if (output.length >= maxRows) throw new Error('The pasted table exceeds 2,000 competency rows. Copy a smaller range.');
    if (cells.slice(table.header.cells.length).some(cell => cell.trim())) {
      throw new Error(`Row ${rowNumber} has more cells than the header. Put text containing a delimiter inside double quotes or copy the row again from the spreadsheet.`);
    }
    const row = {};
    for (const [key, label] of fields) {
      const value = (cells[positions.get(key)] ?? '').trim();
      if (!value) throw new Error(`Row ${rowNumber} is missing “${label}”. Fill in that cell and paste again.`);
      row[key] = value;
    }
    const domainId = domainIds.get(lookupKey(row.domain));
    if (!domainId) {
      throw new Error(`Row ${rowNumber} has an unknown domain “${preview(row.domain)}”. Choose a domain from the Atlas list (${domains.map(domain => domain.label).join(', ')}).`);
    }
    const identity = JSON.stringify([domainId, identityText(row.subdomain), identityText(row.label), identityText(row.statement)]);
    if (existing.has(identity)) {
      throw new Error(`Row ${rowNumber} repeats “${preview(row.label)}” from row ${existing.get(identity)} in the same domain and subdomain. Keep one row for that competency.`);
    }
    existing.set(identity, rowNumber);
    output.push({ domain: domainId, subdomain: row.subdomain, label: row.label, statement: row.statement });
  }
  if (!output.length) throw new Error('The table has a header and no competencies. Add at least one competency row.');
  return output;
}
