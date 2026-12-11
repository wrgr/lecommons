export function renderHome(data, escape) {
  const workbook = data.competencySource?.download;
  return `<main class="atlas-home atlas-entry">
    <section aria-labelledby="atlas-title" class="atlas-entry-intro">
      <h1 id="atlas-title">Learning Engineering Atlas</h1>
      <p>Explore what learning engineers do and how their work fits together.</p>
    </section>
    <nav class="atlas-entry-paths" aria-label="Start exploring the Atlas">
      <a href="#explore"><strong>Competency matrix</strong><span>Browse the competency statements by domain.</span></a>
      <a href="/practice/competencies/"><strong>Guided walkthrough</strong><span>Review the team’s target criteria alongside the Atlas evidence, then follow a worked example.</span></a>
      <a href="#cycle/0"><strong>Learning cycle wheel</strong><span>Explore where competencies come into play across the cycle.</span></a>
    </nav>
    <nav class="atlas-entry-tools" aria-label="Other Atlas tools">
      ${workbook ? `<a href="${escape(workbook)}" download>Download the competency workbook (.xlsx)</a>` : ''}
      <a href="/practice/competencies/#maps">Guide to the Atlas maps</a>
      <a href="#performance/target">Review the team’s target criteria</a>
      <a href="#onet">O*NET crosswalk</a>
      <a href="flow.html">Flow view</a>
      <a href="system-flow.html">System flow</a>
      <a href="#ontology">Ontology</a>
      <a href="evidence.html">Competency evidence map</a>
      <a href="#sources">Downloads and sources</a>
      <a href="#tools">All Atlas tools</a>
    </nav>
  </main>`;
}
