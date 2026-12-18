// Temporary type tester for local files, localhost and private LAN previews.
(() => {
  const host = location.hostname;
  if (host && !/^(localhost|127\.0\.0\.1|\[::1\]|(?:192\.168|10\.\d+|172\.(?:1[6-9]|2\d|3[01]))\.\d+\.\d+)$/.test(host)) return;

  const base = new URL('.', document.currentScript.src);
  const key = 'er.type-preview';
  const serif = { Thin: 200, Light: 300, Book: 350, Regular: 400, Medium: 500, Semibold: 600, Bold: 700 };
  const sans = { Light: 300, Regular: 420, Medium: 500, Semibold: 600, Bold: 700, Black: 800 };
  const regular = { Regular: 400 };
  const variable = { Thin: 100, Extralight: 200, Light: 300, Regular: 400, Medium: 500, Semibold: 600, Bold: 700, Extrabold: 800, Black: 900 };
  const families = {
    'Timeless Serif': { file: 'TimelessSerifVF', weights: serif, axis: 0, italic: 'TimelessSerifItalicVF' },
    'Timeless Serif Text': { file: 'TimelessSerifVF', weights: serif, axis: 100 },
    'Timeless Sans': { file: 'TimelessSansVF', weights: sans, axis: 100, italic: 'TimelessSansVF' },
    'Timeless Grotesk': { file: 'TimelessSansVF', weights: sans, axis: 0, italic: 'TimelessSansVF' },
    'Archivo': { file: 'Archivo', weights: variable },
    'Work Sans': { file: 'WorkSans', weights: variable },
    'Readex Pro': { file: 'ReadexPro', weights: { Extralight: 200, Light: 300, Regular: 400, Medium: 500, Semibold: 600, Bold: 700 } },
    'LCT Ciburial': { file: 'LCT-Ciburial-Regular', weights: regular },
    'Helvetica Neue': { weights: { Light: 300, Regular: 400, Medium: 500, Bold: 700 } },
    'Arial': { weights: { Regular: 400, Bold: 700 } },
    'Georgia': { weights: { Regular: 400, Bold: 700 } }
  };
  const roles = {
    headings: { label: 'Headings', family: 'Timeless Serif Text', cut: 'Regular',
      selector: 'h1, h2, h3, dt, summary, .explore, .more, .back, #newsletter a' },
    body: { label: 'Body text', family: 'Timeless Sans', cut: 'Medium',
      selector: 'body, header, nav, footer, .contact, .process ul, .purpose main p, .copy small, figcaption, caption, th, td' }
  };

  const panel = document.createElement('div');
  panel.id = 'type-preview';
  panel.setAttribute('popover', 'auto');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Type preview');
  panel.innerHTML = `
    <div class="type-title">Type preview
      <button popovertarget="type-preview" popovertargetaction="hide" aria-label="Close type preview"><img width="18" alt="" src="${base}icons/x.svg"></button>
    </div>
    ${Object.entries(roles).map(([id, {label}]) => `
      <fieldset id="type-${id}">
        <legend>${label}</legend>
        <div>
          <select aria-label="${label} font"></select>
          <select aria-label="${label} style"></select>
        </div>
        <label><input type="checkbox" checked aria-label="${label} stylistic alternates"> Stylistic alternates</label>
      </fieldset>`).join('')}
    <div class="type-actions">
      <button type="button" id="type-reset">Reset</button>
      <button popovertarget="type-preview" popovertargetaction="hide">Done</button>
    </div>`;

  const trigger = document.createElement('button');
  trigger.id = 'type-trigger';
  trigger.textContent = 'Aa';
  trigger.title = 'Type preview';
  trigger.setAttribute('aria-label', 'Type preview');
  trigger.setAttribute('popovertarget', panel.id);
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('type-preview.css', base);
  const overrides = document.createElement('style');
  document.head.append(css, overrides);
  document.body.append(trigger, panel);

  const choices = {};
  const controls = {};
  let saved = {};
  try { saved = JSON.parse(sessionStorage.getItem(key)) || {}; } catch {}

  function updateCuts(id, preferred) {
    const {font, cut} = controls[id];
    const family = families[font.value];
    const names = Object.keys(family.weights);
    const cuts = names.flatMap(name => family.italic && family.weights[name] >= 300
      ? [name, name + ' Italic'] : [name]);
    cut.replaceChildren(...cuts.map(name => new Option(name, name)));
    cut.value = [preferred, preferred?.replace(' Italic', ''), roles[id].cut, 'Regular']
      .find(name => cuts.includes(name));
    cut.disabled = cuts.length === 1;
  }

  function featuresFor(file) {
    if (file === 'TimelessSerifVF') return 'var(--serif-sets)';
    if (file === 'TimelessSansVF') return 'var(--sans-sets)';
    if (file === 'TimelessSerifItalicVF') return '"ss01", "ss02", "ss03", "ss04", "ss05", "ss06", "ss07", "ss09", "ss12", "ss13"';
    if (file === 'LCT-Ciburial-Regular') return '"ss01", "ss02"';
    return '';
  }

  function apply() {
    const rules = [];
    for (const [id, role] of Object.entries(roles)) {
      const {font, cut, alts} = controls[id];
      const name = font.value;
      choices[id] = {family: name, cut: cut.value, alts: alts.checked};
      const family = families[name];
      const italic = cut.value.endsWith(' Italic');
      const file = italic ? family.italic : family.file;
      const sets = featuresFor(file);
      alts.parentElement.hidden = !sets;
      if (name === role.family && cut.value === role.cut) {
        if (!alts.checked) rules.push(`${role.selector} { font-feature-settings: normal !important }`);
        continue;
      }
      const weight = family.weights[cut.value.replace(' Italic', '')];
      const face = file ? 'Preview ' + id : name;
      const style = italic ? 'italic' : 'normal';
      // The Timeless Sans file uses 0–100 for both style and italic axes.
      const axes = family.axis === undefined || file === 'TimelessSerifItalicVF'
        ? 'normal' : `"STYL" ${family.axis}, "ital" ${italic ? 100 : 0}`;
      if (file) rules.push(`@font-face {
        font-family: "${face}";
        src: url("${base}fonts/${file}.woff2") format("woff2");
        font-weight: ${weight};
        font-style: ${style};
        font-display: swap;
      }`);
      rules.push(`${role.selector} {
        font-family: "${face}", sans-serif !important;
        font-weight: ${weight} !important;
        font-style: ${style} !important;
        font-variation-settings: ${axes} !important;
        font-feature-settings: ${alts.checked && sets ? sets : 'normal'} !important;
      }`);
    }
    overrides.textContent = rules.join('\n');
    try {
      if (rules.length) sessionStorage.setItem(key, JSON.stringify(choices));
      else sessionStorage.removeItem(key);
    } catch {}
    // Repaint the scroll graphics after a font change reflows the page.
    if (document.body.classList.contains('purpose')) {
      requestAnimationFrame(() => document.fonts.ready.then(() => window.dispatchEvent(new Event('resize'))));
    }
  }

  function restore(values) {
    for (const [id, role] of Object.entries(roles)) {
      const {font} = controls[id];
      const value = values[id];
      controls[id].alts.checked = value?.alts !== false;
      font.value = Object.hasOwn(families, value?.family) ? value.family : role.family;
      updateCuts(id, typeof value?.cut === 'string' ? value.cut : role.cut);
    }
    apply();
  }

  for (const id of Object.keys(roles)) {
    const [font, cut] = panel.querySelectorAll('#type-' + id + ' select');
    const alts = panel.querySelector('#type-' + id + ' input');
    controls[id] = {font, cut, alts};
    alts.onchange = apply;
    for (const name of Object.keys(families)) font.add(new Option(name, name));
    font.onchange = () => { updateCuts(id, cut.value); apply(); };
    cut.onchange = apply;
  }
  panel.querySelector('#type-reset').onclick = () => restore({});
  restore(saved);
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    try { restore(JSON.parse(sessionStorage.getItem(key)) || {}); } catch {}
  });
})();
