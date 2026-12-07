# Learning engineering competency walkthrough provenance

## Reference material

| Material | Source and use |
| --- | --- |
| Competency matrix | December 7, 2026 working framework, version `2026-12-07.matrix46`. The reference table contains 46 competency definitions across seven domains, including **Implement the learning system**. The walkthrough presents the four matrix columns. The domain selector and counts come from the displayed table. |
| Integrated Learning Engineering Cycle | Jodi Lis and William Gray-Roncal, *From Parts to Purpose: A Systems Approach to Learning Engineering*. The walkthrough follows six technical steps and two continuing responsibilities. The step prompts and outputs are short explanations for discussion. |
| Competency authoring guidance | The working framework draws on the IEEE recommended practice for writing demonstrable statements and on the data model for shareable competency definitions. [IEEE 1484.20.2-2022](https://standards.ieee.org/ieee/1484.20.2/10743/) · [IEEE 1484.20.3-2022](https://standards.ieee.org/ieee/1484.20.3/10749/) |
| Domain descriptions and worked example | The domain descriptions summarize the work and responsibilities in the framework. The customer-support rehearsal is a fictional teaching case. Its decisions, handoffs, and outcomes are illustrative. |

The competency wording, chapter order, and worked example are editorial materials for discussion. Framework adoption and formal validation are separate decisions.

## How to update the presentation

Use **Competencies → Use a different table** to paste the four columns from a spreadsheet with its header row. The reader accepts tab-separated text and CSV. A pasted table is stored locally in that browser when browser storage is available. Use **Restore reference table** to return to the bundled reference.

For a published update, edit [the reference snapshot](https://github.com/wrgr/lecommons/blob/main/site/src/competency-walkthrough/framework.json) and run `npm run build` from `site/`. The build generates the public page from the snapshot, [worked example and domain profiles](https://github.com/wrgr/lecommons/blob/main/site/src/competency-walkthrough/narrative.json), and presentation source under `site/src/competency-walkthrough/`. The existing GitHub Pages workflow publishes the build at [Learning Engineering Commons](https://lecommons.org/practice/competencies/).
