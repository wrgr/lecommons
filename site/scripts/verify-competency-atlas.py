"""Check that public matrix and O*NET downloads describe the published Atlas."""

import csv
import hashlib
import json
from pathlib import Path
from posixpath import join
from xml.etree import ElementTree as ET
from zipfile import ZipFile


DOWNLOADS = Path(__file__).resolve().parents[1] / 'public' / 'competencies' / 'downloads'
XML = {'x': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}


def csv_rows(name, delimiter=','):
    with (DOWNLOADS / name).open(encoding='utf-8-sig', newline='') as source:
        return list(csv.DictReader(source, delimiter=delimiter))


def excel_rows(name, sheet_name, header=1):
    with ZipFile(DOWNLOADS / name) as workbook:
        book = ET.fromstring(workbook.read('xl/workbook.xml'))
        tab = book.find(f'x:sheets/x:sheet[@name="{sheet_name}"]', XML)
        assert tab is not None, f'{name} has no {sheet_name} worksheet.'
        relationship = tab.attrib['{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id']
        links = ET.fromstring(workbook.read('xl/_rels/workbook.xml.rels'))
        target = next(link.attrib['Target'] for link in links if link.attrib['Id'] == relationship)
        sheet = ET.fromstring(workbook.read(join('xl', target).lstrip('/')))
        values = [[cell.findtext('x:is/x:t', default=cell.findtext('x:v', default='', namespaces=XML), namespaces=XML)
                   for cell in row.findall('x:c', XML)] for row in sheet.findall('x:sheetData/x:row', XML)]
    return [dict(zip(values[header - 1], row)) for row in values[header:]]


def verify(expected, actual, name):
    assert len(expected) == len(actual), f'{name} has a different row count from the Atlas.'
    for index, (source, export) in enumerate(zip(expected, actual, strict=True), start=2):
        for field, value in source.items():
            assert export.get(field) == value, f'{name}, row {index} has a stale {field}.'


atlas = json.loads((DOWNLOADS / 'framework.json').read_text(encoding='utf-8'))
source = atlas['competencySource']
if source.get('download'):
    workbook = DOWNLOADS.parent / source['download']
    assert hashlib.sha256(workbook.read_bytes()).hexdigest() == source['sha256'], 'The source workbook differs from the published Atlas release.'
matrix = []
performances = []
for row in atlas['competencies']:
    matrix.append({'Domain': row['domainLabel'], 'Subdomain': row['subdomain'],
                   'Competency title': row['label'], 'Competency statement': row['statement']})
    for performance in row['performanceStatements']:
        performances.append({'Competency ID': row['id'], 'Competency title': row['label'],
                             'Performance statement': performance['statement'], 'Evidence criterion': performance['criteria'][0],
                             'Example evidence': performance['evidence'], 'O*NET Task ID': performance['taskId'],
                             'Occupation': performance['occupation'], 'Mapping fit': performance['fit']})
tasks = [{'O*NET Task ID': task['id'], 'Source task wording': task['statement'], 'Occupation': task['occupation']}
         for task in atlas['onetTasks']]
tasks.sort(key=lambda task: int(task['O*NET Task ID']))

full = 'learning-engineering-framework.xlsx'
verify(matrix, csv_rows('core-competency-matrix.tsv', '\t'), 'Matrix TSV')
verify(matrix, csv_rows('core-competency-matrix.csv'), 'Matrix CSV')
verify(matrix, excel_rows('core-competency-matrix.xlsx', 'Competency Matrix'), 'Matrix workbook')
verify(matrix, excel_rows(full, 'Competency Matrix'), 'Framework workbook matrix')
verify(performances, csv_rows('performance-statements.csv'), 'Performance CSV')
verify(performances, excel_rows(full, 'Performance Statements'), 'Framework workbook performance criteria')
verify(tasks, csv_rows('onet-tasks.csv'), 'O*NET tasks CSV')
verify(tasks, excel_rows(full, 'ONET Tasks'), 'Framework workbook O*NET sources')
notes = [{'Competency ID': row['id'], 'Status': label, 'Text': row[field]}
         for row in atlas['competencies']
         for field, label in [('draftCriterion', 'Draft performance criterion'),
                              ('discussedCriterion', 'Team-discussed criterion'), ('draftRoleNote', 'Draft role note')]
         if row.get(field)]
notes.extend({'Competency ID': row['id'], 'Status': 'Historical AI-generated suggestion', 'Text': text}
             for row in atlas['competencies'] for text in row.get('workbookSuggestions', []))
if notes:
    verify(notes, excel_rows(full, 'Workbook Review Notes'), 'Framework workbook review evidence')
if any('atlasSource' in row for row in atlas['competencies']):
    review = []
    for row in atlas['competencies']:
        draft = row.get('draftCriterion')
        suggestions = row.get('workbookSuggestions', [])
        review.append({'Competency ID': row['id'], 'Workbook row': str(row['sourceRow']), 'Title': row['label'],
                       'F · Team review target': row.get('discussedCriterion', ''),
                       'G · Historical suggestions': '\n'.join(f'{n}. {text}' for n, text in enumerate(suggestions, 1)),
                       'H · Atlas criterion': draft or row['performanceStatements'][0]['criteria'][0],
                       'I · Atlas source': row['atlasSource'], 'Atlas criterion status': 'Draft' if draft else 'O*NET mapped',
                       'H · Draft role note': row.get('draftRoleNote', ''),
                       'J · Competency provenance': row['catalogProvenance'],
                       'K · Applications and papers': row['practiceExamples']})
    verify(review, excel_rows(full, 'December 11 Review'), 'December 11 review history')

roles = atlas['roleReview']
workbook = DOWNLOADS.parent / roles['download']
assert hashlib.sha256(workbook.read_bytes()).hexdigest() == roles['sha256']
with ZipFile(workbook) as archive:
    tabs = ET.fromstring(archive.read('xl/workbook.xml')).find('x:sheets', XML)
    assert [sheet.attrib['name'] for sheet in tabs] == ['Criteria', 'O-NET comparisons']
expected_roles, comparisons = [], []
for row in atlas['competencies']:
    pair = row['roleCriteria']
    task = pair['onet']
    expected_roles.append({'ID': row['id'].upper(), 'Competency': row['label'], 'Domain': row['domainLabel'],
        'Subdomain': row['subdomain'], 'Competency statement': row['statement'],
        'New team member': '\n'.join('• ' + line for line in pair['member']),
        'Learning engineer': '\n'.join('• ' + line for line in pair['engineer']),
        'O*NET & sources': pair['sources'], 'Proposed classification': pair['proposedClassification']})
    comparisons.append({'Competency':row['id'].upper(), 'Task ID':task['id'], 'Occupation':task['occupation'],
        'Fit':task['fit'], 'Task wording':task['statement'], 'Occupation URL':task['url']})
verify(expected_roles, excel_rows(workbook.name, roles['sheet'], 4), 'Public role workbook')
verify(expected_roles, excel_rows(full, 'Performance Review'), 'Framework role criteria')
verify(expected_roles, csv_rows('performance-review.csv'), 'Performance review CSV')
verify(comparisons, csv_rows('onet-comparisons.csv'), 'O*NET comparisons')
print(f'Verified Atlas downloads against {atlas["version"]}.')
