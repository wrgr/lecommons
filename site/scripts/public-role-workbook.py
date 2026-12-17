"""Make the public download from the two current review tabs. Requires openpyxl at refresh time."""
from io import BytesIO
from sys import stdin, stdout
from zipfile import ZipFile, ZIP_DEFLATED
from openpyxl import load_workbook
from copy import copy
import re

book = load_workbook(BytesIO(stdin.buffer.read()))
assert book.sheetnames == ['Criteria', 'O-NET comparisons', 'Dec 15 original', 'Prior draft']
for name in book.sheetnames[2:]:
    del book[name]
criteria = book['Criteria']
criteria['F3'] = 'Select a competency ID to see its O*NET task and links to the catalog sources.'
for row in criteria.iter_rows(min_row=5):
    title = row[1]
    title.hyperlink = None
    for cell in row[:7]:
        if cell.column != 4:
            cell.comment = None
    for cell in row:
        if cell.comment:
            cell.comment.author = 'Learning Engineering Atlas'
book.properties.creator = 'Learning Engineering Atlas'
book.properties.lastModifiedBy = 'Learning Engineering Atlas'
for sheet in book:
    for row in sheet:
        for cell in row:
            if cell.hyperlink and cell.hyperlink.location:
                assert cell.hyperlink.location.split('!')[0].strip("'") in book.sheetnames
output = BytesIO()
book.save(output)
# Keep the digest stable across repeated refreshes of the same release.
with ZipFile(output) as source, ZipFile(stdout.buffer, 'w', ZIP_DEFLATED) as public:
    for original in source.infolist():
        contents = source.read(original)
        if original.filename == 'docProps/core.xml':
            contents = re.sub(rb'(<dcterms:modified[^>]*>)[^<]+', lambda m: m[1] + book.properties.created.isoformat().encode() + b'Z', contents)
        info = copy(original)
        info.date_time = (1980, 1, 1, 0, 0, 0)
        public.writestr(info, contents)
