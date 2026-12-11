import data from './data.js?v=d41752bcde76';
import {cycleContext, cycleSVG, renderCycleWork} from './cycle-view.js?v=d41752bcde76';

export function updatePublicCycleSelectors(root, selection, domain) {
  for (const node of root.querySelectorAll('.atlas-cycle-explorer [data-flower-stage], .atlas-cycle-explorer [data-cycle-responsibility]')) {
    const id = node.dataset.cycleResponsibility ?? node.dataset.flowerStage;
    node.setAttribute('aria-pressed', String(id === selection));
  }
  for (const node of root.querySelectorAll('[data-cycle-domain]')) {
    node.setAttribute('aria-pressed', String(node.dataset.cycleDomain === domain));
  }
}

export function renderPublicCycleExplorer(stepId, roleId, escape, options = {}) {
  const {step, role, selection} = cycleContext(stepId, roleId);
  const domain = options.cycleScope ? 'wedges' : options.cycleDomain || '';
  const domainOptions = [{id: '', label: 'All domains'}, ...data.domains];
  if (data.domains.some(item => options.wedges?.[item.id] > 0)) {
    domainOptions.push({id: 'wedges', label: 'Selected ring domains'});
  }
  const wheel = cycleSVG(String(step.id), role?.id, escape, {prefix: 'public-cycle'})
    .replace('viewBox="-320 -320 640 640"', 'viewBox="-243 -243 486 486"')
    .replace('Learning Engineering Cycle with six steps and two continuing responsibilities', 'Six technical steps in the learning engineering cycle');

  return `<section class="atlas-cycle-explorer" aria-label="Explore the Learning Engineering Cycle">
    <fieldset class="atlas-cycle-domains"><legend>Domains</legend><div>
      ${domainOptions.map(item => `<button type="button" ${item.id === '' ? 'id="cycle-domain" ' : ''}data-cycle-domain="${escape(item.id)}" aria-pressed="${item.id === domain}">${escape(item.label)}</button>`).join('')}
    </div></fieldset>
    <div class="atlas-cycle-map">
      <figure class="atlas-cycle-wheel">${wheel}</figure>
      <section class="atlas-cycle-steps" aria-labelledby="atlas-steps-title">
        <h2 id="atlas-steps-title">Six technical steps</h2>
        <ol>${data.stages.map(item => `<li><button type="button" data-flower-stage="${item.id}" aria-pressed="${!role && item.id === step.id}"><span aria-hidden="true">${item.id + 1}</span>${escape(item.label)}</button></li>`).join('')}</ol>
        <p>Evidence can take the team back to an earlier step. <a href="/practice/competencies/#maps">Trace an example through the maps</a>.</p>
        <button type="button" class="text-button atlas-cycle-jump" id="cycle-jump">View selected work</button>
      </section>
    </div>
    <section class="atlas-cycle-responsibilities" aria-labelledby="atlas-responsibilities-title">
      <h2 id="atlas-responsibilities-title">Throughout all six steps</h2>
      <div>${data.responsibilities.map(item => `<button type="button" data-cycle-responsibility="${escape(item.id)}" aria-pressed="${role?.id === item.id}">${escape(item.label)}</button>`).join('')}</div>
    </section>
    <p class="cycle-announcement" id="cycle-announcement" role="status"></p>
    <section id="cycle-work" class="cycle-work" aria-labelledby="cycle-work-heading" data-cycle-context="${escape(selection)}">${renderCycleWork(stepId, roleId, escape, options)}</section>
    <details class="cycle-audit-links" data-preserve-open="cycle-sources"><summary>Sources and downloads</summary>
      <p>Jodi Lis and William Gray-Roncal describe the cycle in <em>From Parts to Purpose: A Systems Approach to Learning Engineering</em>.</p>
      <ul><li><button class="text-button" id="cycle-download">Download the wheel (SVG)</button></li><li><a href="downloads/cycle-realignment.xlsx" download>Download the cycle mappings (Excel)</a></li><li><a href="#coverage">See cycle coverage</a></li><li><a href="#performance/target">Review the team’s target criteria</a></li></ul>
    </details>
  </section>`;
}
