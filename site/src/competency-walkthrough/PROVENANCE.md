# Learning engineering competency walkthrough provenance

## Reference material

| Material | Source and use |
| --- | --- |
| Competency matrix | Learning Engineering Atlas release `ATLAS_VERSION`. The reference table and this source index are generated from the public Atlas release. [Framework data](https://lecommons.org/competencies/downloads/framework.json) |
| Integrated Learning Engineering Cycle | Jodi Lis and William Gray-Roncal, *From Parts to Purpose: A Systems Approach to Learning Engineering*. The walkthrough follows six technical steps and two continuing responsibilities. The step prompts and outputs are short explanations for discussion. |
| Competency authoring guidance | The working framework draws on the IEEE recommended practice for writing demonstrable statements and on the data model for shareable competency definitions. [IEEE 1484.20.2-2022](https://standards.ieee.org/ieee/1484.20.2/10743/) · [IEEE 1484.20.3-2022](https://standards.ieee.org/ieee/1484.20.3/10749/) |
| Domain descriptions and worked example | The domain descriptions summarize the work and responsibilities in the framework. The customer-support rehearsal is a fictional teaching case. Its decisions, handoffs, and outcomes are illustrative. |

The original comparison references show where the Atlas records relevant work in other frameworks. O*NET tasks illustrate related work. The working group defines the role expectations. Four proposed comparisons are labeled separately from the 39 existing mappings. [O*NET database](https://www.onetcenter.org/database.html) · [O*NET license and attribution](https://www.onetcenter.org/license_db.html)

Open **Sources** on a statement in the walkthrough for its links. The index below covers the reference table. Pasted tables have their own provenance.

In the [role criteria workbook](https://lecommons.org/competencies/downloads/role-criteria.xlsx), read the competency statement in E first. F describes what every new team member should understand. A blank means the expectation depends on the assignment. G describes what the learning engineer manages. H links to O*NET and the resource catalog. Column I proposes [three classifications for Delphi review](https://lecommons.org/competencies/#performance/hiring). These describe learning engineer roles independently of the onboarding expectations in F. [Public Atlas](https://lecommons.org/competencies/#performance) · [Full framework](https://lecommons.org/competencies/downloads/learning-engineering-framework.xlsx)

## How to update the presentation

Use **Competencies → Use a different table** to paste the four columns from a spreadsheet with its header row. The reader accepts tab-separated text and CSV. A pasted table is stored locally in that browser when browser storage is available. Use **Restore reference table** to return to the bundled reference.

The public site builds this walkthrough and its sources from the same released Atlas data used by the matrix, wheel, and O*NET crosswalk. [Public Atlas source data](https://github.com/wrgr/lecommons/blob/main/site/public/competencies/downloads/framework.json)

### Refresh the public walkthrough

The refresh uses Python 3 with openpyxl to generate a public workbook containing the two current tabs. From the `lecommons/site` directory, run `node scripts/refresh-competency-atlas.mjs /path/to/atlas COMMIT_SHA` with the full commit ID of a built Atlas release. The refresh takes the walkthrough’s runtime, styles, layout, narrative and map data preparation from that commit. It rebuilds the public walkthrough and compares the result with the standalone Atlas. Run `npm run build` to check the complete site before publication. Edit shared walkthrough content in the Atlas repository. Maintain the public masthead, footer and provenance notes in LE Commons.
