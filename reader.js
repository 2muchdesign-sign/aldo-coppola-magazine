const book = document.querySelector('#book');
const previous = document.querySelector('#prev');
const next = document.querySelector('#next');
const jump = document.querySelector('#jump');
const zoom = document.querySelector('#zoom');
const dialog = document.querySelector('#detail');
const detailImage = document.querySelector('#detail-image');
const status = document.querySelector('#status');
const counter = document.querySelector('#counter');
const progress = document.querySelector('#progress');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const pageFromHash = () => Number(location.hash.match(/^#page-(\d+)$/)?.[1]) || 1;
const imageURL = index => `pages/p-${String(index + 1).padStart(2, '0')}.jpg`;
let current = 0;
let engine;
let titles = [];
let leaves = [];
let gesture;

function display(index, save = true) {
  current = index;
  for (let i = Math.max(0, index - 2); i <= Math.min(leaves.length - 1, index + 2); i++) {
    const img = leaves[i].firstElementChild;
    if (!img.hasAttribute('src')) img.src = imageURL(i);
  }
  if (!engine) leaves.forEach((leaf, i) => { leaf.hidden = i !== index; });
  leaves.forEach((leaf, i) => leaf.setAttribute('aria-hidden', String(i !== index)));
  previous.disabled = index === 0;
  next.disabled = index === titles.length - 1;
  jump.value = String(index);
  counter.textContent = `${String(index + 1).padStart(2, '0')} / ${titles.length}`;
  progress.style.width = `${(index + 1) / titles.length * 100}%`;
  status.textContent = `Страница ${index + 1} из ${titles.length}. ${titles[index]}`;
  if (save && (index !== 0 || location.hash)) history.replaceState(null, '', `#page-${index + 1}`);
}

function go(index, animate = true) {
  if (index < 0 || index >= titles.length || index === current) return;
  if (!engine) { display(index); return; }
  if (!animate || reduceMotion.matches || Math.abs(index - current) > 1) engine.turnToPage(index);
  else if (index > current) engine.flipNext('bottom');
  else engine.flipPrev('bottom');
}

previous.onclick = () => go(current - 1);
next.onclick = () => go(current + 1);
jump.onchange = () => go(Number(jump.value), false);
zoom.onclick = () => {
  detailImage.src = imageURL(current);
  detailImage.alt = titles[current];
  dialog.showModal();
  dialog.querySelector('.detail-scroll').scrollTo(0, 0);
};
document.querySelector('#close-zoom').onclick = () => dialog.close();
document.addEventListener('keydown', event => {
  if (dialog.open || document.activeElement === jump) return;
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    go(current + (event.key === 'ArrowRight' ? 1 : -1));
  }
});
book.addEventListener('pointerdown', event => {
  if (!engine && event.isPrimary) gesture = {x:event.clientX,y:event.clientY};
});
book.addEventListener('pointercancel', () => { gesture = undefined; });
book.addEventListener('pointerup', event => {
  if (engine || !gesture) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  gesture = undefined;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) go(current + (dx < 0 ? 1 : -1));
});
window.addEventListener('hashchange', () => go(pageFromHash() - 1, false));
fetch('pages.json').then(response => {
  if (!response.ok) throw new Error('Список страниц недоступен');
  return response.json();
}).then(list => {
  titles = list;
  const initial = Math.min(titles.length - 1, pageFromHash() - 1);
  leaves = titles.map((title, i) => {
    const leaf = document.createElement('div');
    leaf.className = 'leaf';
    const img = document.createElement('img');
    img.alt = title;
    img.width = 396;
    img.height = 574;
    img.decoding = 'async';
    if (Math.abs(i - initial) <= 2) img.src = imageURL(i);
    leaf.appendChild(img);
    return leaf;
  });
  book.replaceChildren(...leaves);
  jump.replaceChildren(...titles.map((title, i) => new Option(`${i + 1}. ${title}`, i)));
  if (window.St?.PageFlip && !reduceMotion.matches) {
    engine = new window.St.PageFlip(book, {
      width:396, height:574, size:'stretch', minWidth:350, maxWidth:690,
      minHeight:120, maxHeight:1000, autoSize:false, usePortrait:true,
      startPage:initial, flippingTime:780, drawShadow:true, maxShadowOpacity:.34,
      showCover:false, showPageCorners:true, mobileScrollSupport:false, swipeDistance:28
    });
    engine.on('flip', event => display(event.data));
    engine.loadFromHTML(leaves);
  }
  display(initial,false);
  jump.disabled = false;
  zoom.disabled = false;
}).catch(() => { status.textContent = 'Не удалось загрузить страницы. Обновите журнал.'; });
