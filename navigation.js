// A fresh pen stroke for the current page. Keep the real link text intact
// so the tab remains readable to assistive technology throughout the reveal.
(() => {
  const link = document.querySelector('header nav [aria-current="page"]');
  if (!link) return;
  const label = document.createElement('span');
  label.textContent = link.textContent;
  link.replaceChildren(label);
  link.insertAdjacentHTML('afterbegin',
    '<svg viewBox="0 0 110 44" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1"/></svg>');
  const path = link.querySelector('path');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function draw() {
    const vary = amount => (Math.random() * 2 - 1) * amount;
    const tilt = -3 + vary(8);
    const left = 5 + vary(3), right = 105 + vary(3);
    const top = 4 + vary(2), bottom = 40 + vary(2);
    const start = 41 + vary(10);
    const end = start + 24 + vary(11);
    path.setAttribute('transform', 'rotate(' + tilt + ' 55 22)');
    path.setAttribute('d', `M${start} ${top + 1.5 + vary(1)}
      C${75 + vary(8)} ${top - 2} ${right} ${12 + vary(4)} ${right} 22
      S${85 + vary(6)} ${bottom} ${55 + vary(7)} ${bottom}
      S${left} ${33 + vary(4)} ${left} 22
      S${25 + vary(6)} ${top - 1} ${end} ${top}`);

    if (reduced.matches) return;
    const duration = 410;
    path.animate([{strokeDashoffset: 1}, {strokeDashoffset: 0}], {
      duration, easing: 'cubic-bezier(.38,.05,.28,1)'
    });

    // Reveal whole letters even in the proportional italic face.
    const range = document.createRange();
    const width = label.getBoundingClientRect().width;
    const letters = [{clipPath: 'inset(0 100% 0 0)'}];
    range.setStart(label.firstChild, 0);
    for (let i = 1; i < label.textContent.length; i++) {
      range.setEnd(label.firstChild, i);
      const right = 100 * (1 - range.getBoundingClientRect().width / width);
      letters.push({clipPath: 'inset(-20% ' + right + '% -20% -20%)'});
    }
    letters.push({clipPath: 'inset(-20%)'});
    label.animate(letters.map(key => ({...key, easing:'steps(1, end)'})), {
      delay: duration, duration: label.textContent.length * 40, fill: 'backwards'
    });
  }

  draw();
  window.addEventListener('pageshow', event => { if (event.persisted) draw() });
})();
