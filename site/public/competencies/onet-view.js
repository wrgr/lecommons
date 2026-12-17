import data from './data.js?v=25072f208051';
import {roleBlocks} from './performance-view.js?v=25072f208051';
import {escape} from './model.js?v=25072f208051';
import {option,linkToRow} from './matrix.js?v=25072f208051';

const tasks = new Map(data.onetTasks.map(task => [task.id,{...task,mappings:[]}]));
for (const row of data.competencies) {
  const proposal = row.roleCriteria.onet;
  if (proposal.fit === 'Proposed') {
    tasks.set(proposal.id, {...proposal, mappings:[{row,performance:null}]});
  }
  for (const performance of row.performanceStatements) {
    tasks.get(String(performance.taskId))?.mappings.push({row,performance});
  }
}
const occupations = [...new Map([...tasks.values()].map(task => [task.code,task.occupation]))]
  .sort((a,b) => a[1].localeCompare(b[1]));
const fits = ['Close','Adapted','Proposed'];
const filters = {query:'',occupation:'',domain:'',fit:''};

export function onetMatches({query = '', occupation = '', domain = '', fit = ''} = {}) {
  const search = query.trim().toLowerCase();
  const terms = search.split(/\s+/).filter(Boolean);
  const exactTask = tasks.has(search) ? search : '';
  const results = [];
  for (const task of tasks.values()) {
    if (exactTask && task.id !== exactTask) continue;
    if (occupation && task.code !== occupation) continue;
    const mappings = task.mappings.filter(({row,performance}) => {
      if (domain && row.domain !== domain) return false;
      if (fit && row.roleCriteria.onet.fit !== fit) return false;
      const searchable = [task.id,task.code,task.occupation,task.statement,row.id,row.reviewId,row.label,row.domainLabel,
        row.roleCriteria.onet.basis,...row.roleCriteria.member,...row.roleCriteria.engineer,performance?.statement,performance?.mappingBasis,performance?.evidence,...(performance?.criteria||[])].join(' ').toLowerCase();
      return terms.every(term => searchable.includes(term));
    });
    if (mappings.length) results.push({...task,mappings});
  }
  return results;
}

function renderTask(task,expanded = false) {
  return `<article class="onet-task" aria-labelledby="onet-title-${task.id}">
    <div class="onet-quote"><h2 id="onet-title-${task.id}">${expanded ? `Task ${task.id}` : `<a href="#onet/${task.id}">Task ${task.id}</a>`}</h2>
      <p class="onet-occupation">${escape(task.occupation)} <span>${escape(task.code)}</span></p>
      <blockquote>${escape(task.statement)}</blockquote>
      <a class="onet-source" href="${escape(task.url)}">Occupation on O*NET OnLine</a></div>
    <div class="onet-atlas">${task.mappings.map(({row,performance}) => `<section aria-labelledby="onet-map-${row.id}">
      <p class="onet-domain">${escape(row.domainLabel)} <span class="onet-fit">${escape(row.roleCriteria.onet.fit)} comparison</span></p>
      <h3 id="onet-map-${row.id}">${linkToRow(row)}</h3>
      <p>${escape(row.roleCriteria.onet.basis)}</p>
      <details${expanded ? ' open' : ''}><summary>Review role criteria</summary>
        <p>${escape(row.statement)}</p>${roleBlocks(row,escape)}</details>
      ${performance ? `<details><summary>December 11 performance statement and evidence</summary>
        <p>${escape(performance.mappingBasis)}</p>

        <p>${escape(performance.statement)}</p>
        <dl><dt>Performance criterion</dt><dd>${performance.criteria.map(escape).join(' ')}</dd>
          <dt>Example evidence</dt><dd>${escape(performance.evidence)}</dd></dl></details>` : ''}</section>`).join('')}</div>
    </article>`;
}
function resultSummary(results) {
  const count = results.length;
  const roles = new Set(results.map(task => task.code)).size;
  return `${count} ${count===1?'task':'tasks'} · ${roles} ${roles===1?'occupation':'occupations'}`;
}
function renderResults(results) {
  return results.length ? results.map(task => renderTask(task)).join('') : '<p class="onet-empty">No O*NET tasks match these filters.</p>';
}

export function renderOnetView(taskId = '') {
  const task = tasks.get(taskId);
  const results = taskId ? [] : onetMatches(filters);
  return `<main class="onet-page">
    <header class="section-intro"><h1>O*NET task crosswalk</h1><p>Compare work described in O*NET 30.1 with the roles defined by the working group. The 39 existing mappings and four proposed comparisons illustrate related work.</p></header>
    <div class="atlas-view-actions">${taskId ? '<a href="#onet">Browse all O*NET tasks</a>' : ''}<a href="downloads/onet-comparisons.csv" download>Download all comparisons (CSV)</a><a href="downloads/performance-statements.csv" download>December 11 performance statements (CSV)</a></div>
    ${!taskId ? `<div id="onet-browser">
      <form id="onet-filters" aria-label="Filter O*NET tasks">
        <label>Search tasks and mappings<input type="search" name="query" value="${escape(filters.query)}" placeholder="Task ID, competency, or keyword"></label>
        <label>Occupation<select name="occupation">${option('','All occupations',filters.occupation)}${occupations.map(([code,label]) => option(code,label,filters.occupation)).join('')}</select></label>
        <label>Atlas domain<select name="domain">${option('','All domains',filters.domain)}${data.domains.map(domain => option(domain.id,domain.label,filters.domain)).join('')}</select></label>
        <label>Mapping fit<select name="fit">${option('','All mappings',filters.fit)}${fits.map(fit => option(fit,fit,filters.fit)).join('')}</select></label>
        <button type="reset" class="text-button">Reset filters</button>
      </form>
      <p id="onet-count" role="status">${resultSummary(results)}</p>
      <details class="onet-method"><summary>How to read the comparisons</summary><p>The Atlas assigns these labels to explain how closely each O*NET task matches the performance expected of a learning engineer.</p><dl>
        <dt>Proposed</dt><dd>A candidate comparison for review, separate from the 39 mapped performance statements.</dd>
        <dt>Close</dt><dd>The O*NET task describes similar work. The Atlas specifies how to demonstrate it for a learning decision or outcome.</dd>
        <dt>Adapted</dt><dd>The O*NET task provides a related example. The mapping explains the learning engineering judgment or responsibility added by the Atlas.</dd>
      </dl></details>
      <div class="onet-results">${renderResults(results)}</div>
    </div>` : task ? renderTask(task,true) : '<p class="onet-empty">This task ID does not have a mapping in the current Atlas.</p>'}
    <p class="onet-attribution">Task wording and occupation names are from the U.S. Department of Labor, Employment and Training Administration. <a href="https://www.onetcenter.org/license_db.html">O*NET database attribution and license (CC BY 4.0)</a></p>
    </main>`;
}

export function mountOnetView(browser) {
  const form = browser.querySelector('form');
  const count = browser.querySelector('#onet-count');
  const list = browser.querySelector('.onet-results');
  function updateResults() {
    const results = onetMatches(filters);
    count.textContent = resultSummary(results);
    list.innerHTML = renderResults(results);
  }
  function filter(event) {
    const {name,value} = event.target;
    if (!Object.hasOwn(filters,name) || filters[name] === value) return;
    filters[name] = value;
    updateResults();
  }
  form.addEventListener('submit',event => event.preventDefault());
  form.addEventListener('input',filter);
  form.addEventListener('change',filter);
  form.addEventListener('reset',event => {
    event.preventDefault();
    for (const name of Object.keys(filters)) {
      filters[name] = '';
      form.elements.namedItem(name).value = '';
    }
    updateResults();
  });
}
