// These four sketches use the same table as the live Collaboration chart.
function arcs(i) {
  const x = 10 + 32 * (i + 1);
  const y = 48 - (16 + i * 5);
  return `<path d="M10 48 C10 ${y} ${x} ${y} ${x} 48" pathLength="1"/>
          <circle cx="${x}" cy="48" r="6.5"/>`;
}

function chains(i) {
  const y = 272 - i * 27;
  return `<rect x="-12" y="${y - 21}" width="24" height="42" rx="12"
    transform="rotate(${i % 2 ? 32 : -32} 0 ${y})"/>`;
}

function dots(i) {
  return `<circle cx="${17 + i * 34}" cy="18" r="13"/>`;
}

export function preview(table, initial, petal) {
  const options = {
    arcs:   {label: 'Arcs',   box: '0 0 340 60', mark: arcs},
    petals: {label: 'Petals', box: '-60 -60 120 120', mark: petal},
    chains: {label: 'Chains', box: '-30 0 60 300', mark: chains},
    dots:   {label: 'Dots',   box: '0 0 340 36', mark: dots}
  };
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('chart-preview.css', import.meta.url);
  document.head.append(css);
  const picker = document.createElement('div');
  picker.className = 'chart-picker';
  picker.setAttribute('role', 'group');
  picker.setAttribute('aria-label', 'Collaboration chart style');
  const cells = Array.from(table.querySelectorAll('td'));

  function show(key) {
    const {box, mark} = options[key];
    table.dataset.style = key;
    cells.forEach((cell, row) => {
      const count = Number(cell.textContent);
      const units = Array.from({length: count}, (_, i) =>
        `<g style="--delay:${row * 55 + i * 32}ms">${mark(i, count)}</g>`
      ).join('');
      const origin = key === 'arcs' ? '<circle class="hub" cx="10" cy="48" r="8"/>' : '';
      cell.querySelector('svg')?.remove();
      cell.insertAdjacentHTML('afterbegin',
        `<svg viewBox="${box}" aria-hidden="true">${units}${origin}</svg>`);
    });
    for (const button of picker.children) {
      button.setAttribute('aria-pressed', String(button.value === key));
    }
  }

  for (const [key, {label}] of Object.entries(options)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = key;
    button.textContent = label;
    button.addEventListener('click', () => {
      show(key);
      const url = new URL(location.href);
      url.searchParams.set('chart', key);
      history.replaceState(history.state, '', url);
    });
    picker.append(button);
  }
  table.after(picker);
  show(Object.hasOwn(options, initial) ? initial : 'arcs');
  const observer = new IntersectionObserver(([entry]) => {
    table.classList.toggle('in-view', entry.isIntersecting);
  });
  observer.observe(table);
}
