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


def excel_rows(name, sheet_name):
    with ZipFile(DOWNLOADS / name) as workbook:
        book = ET.fromstring(workbook.read('xl/workbook.xml'))
        tab = book.find(f'x:sheets/x:sheet[@name="{sheet_name}"]', XML)
        assert tab is not None, f'{name} has no {sheet_name} worksheet.'
        relationship = tab.attrib['{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id']
        links = ET.fromstring(workbook.read('xl/_rels/workbook.xml.rels'))
        target = next(link.attrib['Target'] for link in links if link.attrib['Id'] == relationship)
        sheet = ET.fromstring(workbook.read(join('xl', target).lstrip('/')))
        values = [[cell.findtext('x:is/x:t', default='', namespaces=XML)
                   for cell in row.findall('x:c', XML)] for row in sheet.findall('x:sheetData/x:row', XML)]
    return [dict(zip(values[0], row)) for row in values[1:]]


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
                              ('draftRoleNote', 'Draft role note'), ('discussedCriterion', 'Team-discussed criterion')]
         if row.get(field)]
if notes:
    verify(notes, excel_rows(full, 'Workbook Review Notes'), 'Framework workbook draft criteria and role notes')
print(f'Verified Atlas downloads against {atlas["version"]}.')
