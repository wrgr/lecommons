import {flowerSVG} from './flower.js';

export function renderHome(data, escape) {
  const example=data.competencies.find(row=>row.reviewId==='R44');
  return `<main class="atlas-home">
  <section class="atlas-hero" aria-labelledby="atlas-title">
    <div class="atlas-hero-copy">
      <h1 id="atlas-title">Learning<br>Engineering Atlas</h1>
      <p>Explore what learning engineers do, how their competencies connect, and what evidence would demonstrate them in practice.</p>
      <div class="atlas-hero-actions"><a class="atlas-primary" href="#explore">Open the competency matrix</a><a class="atlas-secondary" href="https://lecommons.org/practice/competencies/">Open CCC walkthrough</a><a class="atlas-secondary" href="#onet">Browse O*NET criteria</a></div>
      <dl class="atlas-home-counts"><div><dt>Domains</dt><dd>${data.domains.length}</dd></div><div><dt>Subdomains</dt><dd>${data.subdomains.length}</dd></div><div><dt>Competencies</dt><dd>${data.competencies.length}</dd></div></dl>
    </div>
    <div class="atlas-hero-map" aria-hidden="true" inert>${flowerSVG('','',escape,{depth:1,links:false})}</div>
  </section>
  <section class="atlas-ontology-feature" aria-labelledby="atlas-ontology-title">
    <div><h2 id="atlas-ontology-title"><a href="#ontology">Inspect the competency model</a></h2><p>Trace a competency to its performance statement, O*NET source task, and cycle placements. Each connection to another competency includes the conditions under which it applies.</p>
    </div>
    <div class="atlas-model-example" aria-label="Example ontology path"><span>Domain</span><strong>${escape(example.domainLabel)}</strong><span>Subdomain</span><strong>${escape(example.subdomain)}</strong><span>Competency</span><strong>${escape(example.label)}</strong></div>
  </section>
  <section class="atlas-home-paths" aria-label="More ways to use the Atlas">
    <a href="#cycle"><strong>Follow the learning engineering cycle</strong><span>Explore the work in each of six steps and two continuing responsibilities.</span></a><a href="#sources"><strong>Get the matrix and source files</strong><span>Download the four-column matrix, full framework, or machine-readable ontology.</span></a>
  </section></main>`;
}
