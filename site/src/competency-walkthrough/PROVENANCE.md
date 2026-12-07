# Learning engineering competency walkthrough provenance

## Reference material

| Material | Source and use |
| --- | --- |
| Competency matrix | Restored working framework, version `2026-12-07.matrix46-restored`. The reference table contains 46 competency definitions across seven domains, including **Implement the learning system**. The walkthrough presents the four matrix columns. The domain selector and counts come from the displayed table. |
| Integrated Learning Engineering Cycle | Jodi Lis and William Gray-Roncal, *From Parts to Purpose: A Systems Approach to Learning Engineering*. The walkthrough follows six technical steps and two continuing responsibilities. The step prompts and outputs are short explanations for discussion. |
| Competency authoring guidance | The working framework draws on the IEEE recommended practice for writing demonstrable statements and on the data model for shareable competency definitions. [IEEE 1484.20.2-2022](https://standards.ieee.org/ieee/1484.20.2/10743/) · [IEEE 1484.20.3-2022](https://standards.ieee.org/ieee/1484.20.3/10749/) |
| Domain descriptions and worked example | The domain descriptions summarize the work and responsibilities in the framework. The customer-support rehearsal is a fictional teaching case. Its decisions, handoffs, and outcomes are illustrative. |

The matrix uses the December 4 working wording. It includes the two Systems Engineering rows agreed later that Friday, the corresponding system requirements statement, and **Implement the learning system**, added December 7. The original comparison references show where the Atlas records relevant work in other frameworks. Each O*NET task link shows the original occupational task behind the corresponding performance criterion. The criteria for the Friday rows come from the Friday O*NET workbook. The Atlas adapted those tasks to learning engineering. [O*NET Database 30.1](https://www.onetcenter.org/dl_files/database/db_30_1_text.zip) · [O*NET license and attribution](https://www.onetcenter.org/license_db.html)

Open **Sources** on a statement in the walkthrough for its links. The index below covers the reference table. Pasted tables have their own provenance.

The public Atlas provides the full competency model, the O*NET criteria and source tasks, and workbook downloads. [Public Atlas](https://lecommons.org/competencies/) · [Full framework workbook](https://lecommons.org/competencies/downloads/learning-engineering-framework.xlsx)

## How to update the presentation

Use **Competencies → Use a different table** to paste the four columns from a spreadsheet with its header row. The reader accepts tab-separated text and CSV. A pasted table is stored locally in that browser when browser storage is available. Use **Restore reference table** to return to the bundled reference.

For a published update, update the reference snapshot and its statement source records together. Run `npm run build` from `site/` to generate the page and this index. The existing GitHub Pages workflow publishes both under Practice. [Reference snapshot](https://github.com/wrgr/lecommons/blob/main/site/src/competency-walkthrough/framework.json) · [Statement source records](https://github.com/wrgr/lecommons/blob/main/site/src/competency-walkthrough/provenance.json)

Refresh the public Atlas from the published Atlas checkout with `node site/scripts/refresh-competency-atlas.mjs <atlas checkout>`. The site build checks the walkthrough’s matrix and task IDs against that release.
