// Opt-in studies share the published biographies, photos and fragment links.
const layout = new URLSearchParams(location.search).get('layout');
const choices = { gallery: 'Gallery', journal: 'Journal', index: 'Index', original: 'Original' };
if (Object.hasOwn(choices, layout)) {
  const main = document.querySelector('main');
  const articles = [...main.querySelectorAll('article')];
  const picker = document.createElement('aside');
  picker.className = 'layout-switch';
  picker.setAttribute('aria-label', 'Layout previews');
  for (const [key, label] of Object.entries(choices)) {
    const link = document.createElement('a');
    link.textContent = label;
    link.href = '?layout=' + key;
    if (layout === key) link.setAttribute('aria-current', 'page');
    picker.append(link);
  }
  document.body.append(picker);
  main.classList.add(layout);
  const links = document.createElement('div');
  links.className = 'people';
  const flowers = ['bloom','whirl','seed','twist','crown','warp','solar','spool','fold'];
  articles.forEach((article, i) => {
    const name = article.querySelector('h2').textContent;
    if (layout === 'journal') {
      const flower = document.createElement('img');
      flower.alt = '';
      flower.src = '../images/' + flowers[i] + '.svg';
      article.querySelector('blockquote').prepend(flower);
    }
    if (layout === 'index' || layout === 'gallery') {
      const link = document.createElement('a');
      link.href = '#' + article.id;
      link.textContent = name;
      if (layout === 'gallery') {
        const portrait = article.querySelector('.portrait').cloneNode(true);
        portrait.setAttribute('aria-hidden', 'true');
        link.prepend(portrait);
        link.setAttribute('aria-controls', article.id);
      }
      links.append(link);
    }
  });
  if (links.childElementCount) {
    main.querySelector('h1').after(links);
    function highlight(active) {
      for (const [i, link] of [...links.children].entries()) {
        if (articles[i] === active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      }
    }
    if (layout === 'index') {
      let observer;
      function trackReadingPosition() {
        observer?.disconnect();
        const offset = Math.floor(innerHeight * .32);
        observer = new IntersectionObserver(entries => {
          const visible = entries.find(entry => entry.isIntersecting);
          if (visible) highlight(visible.target);
        }, {rootMargin: '-' + offset + 'px 0px -' + (innerHeight - offset - 1) + 'px 0px'});
        articles.forEach(article => observer.observe(article));
      }
      highlight(articles[0]);
      trackReadingPosition();
      window.addEventListener('resize', trackReadingPosition);
    } else {
      // Anchor links still work on reload and with browser back/forward.
      function select() {
        const active = articles.find(article => '#' + article.id === location.hash);
        articles.forEach((article, i) => {
          article.hidden = article !== active;
          links.children[i].setAttribute('aria-expanded', String(article === active));
        });
        highlight(active);
        if (active) {
          active.tabIndex = -1;
          active.focus({preventScroll:true});
          active.scrollIntoView({block:'center',behavior:'instant'});
        }
      }
      for (const article of articles) {
        const back = document.createElement('a');
        back.href = '#people';
        back.textContent = '↑ All grantees';
        article.append(back);
      }
      links.id = 'people';
      select();
      window.addEventListener('hashchange', select);
    }
  }
}
