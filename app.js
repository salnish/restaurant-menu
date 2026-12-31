const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};
const $ = id => document.getElementById(id);
const icons = { 'Main Course': '🍛', 'Poth (Buff)': '🍖', 'Meals': '🍚', 'Fish Fry': '🐟', 'Pickles': '🥒',
  'Rice Items': '🍚', 'Recommended': '⭐', 'Hot Mixing Dishes': '🥘', 'Drinks': '🥤', 'Snacks': '🥟' };

function card(item) {
  const box = el('article', undefined, 'card' + (item.inStock ? '' : ' out'));
  const pic = el('div', icons[item.category] || '🍽️', 'pic');
  if (item.image) {
    const img = el('img');
    img.loading = 'lazy';
    img.alt = item.name;
    img.src = item.image;
    img.onerror = () => img.remove();
    pic.append(img);
  }
  const priced = typeof item.price === 'number';
  pic.append(el('b', !item.inStock ? 'Out of stock' : priced ? '₹' + item.price : 'Ask price', 'price'));
  const title = el('h3');
  const mark = el('span', undefined, 'mark ' + (item.veg ? 'veg' : 'nonveg'));
  mark.title = item.veg ? 'Veg' : 'Non-veg';
  title.append(mark, item.name);
  const body = el('div', undefined, 'body');
  body.append(title);
  if (item.desc) body.append(el('p', item.desc));
  box.append(pic, body);
  return box;
}

function draw(menu) {
  const q = $('search').value.trim().toLowerCase();
  const vegOnly = $('vegonly').getAttribute('aria-pressed') === 'true';
  const groups = new Map();
  for (const item of menu.items) {
    if (vegOnly && !item.veg) continue;
    if (q && !(item.name + ' ' + item.category).toLowerCase().includes(q)) continue;
    if (!groups.has(item.category)) groups.set(item.category, []);
    groups.get(item.category).push(item);
  }
  $('menu').textContent = '';
  $('tabs').textContent = '';
  let n = 0;
  for (const [name, list] of groups) {
    const section = el('section', undefined, name === 'Recommended' ? 'featured' : '');
    section.id = 'c' + n++;
    const grid = el('div', undefined, 'grid');
    grid.append(...list.map(card));
    section.append(el('h2', name), grid);
    $('menu').append(section);
    const tab = el('button', (icons[name] || '🍽️') + ' ' + name);
    tab.type = 'button';
    tab.onclick = () => section.scrollIntoView({ behavior: 'smooth' });
    $('tabs').append(tab);
  }
  if (!groups.size) $('menu').append(el('p', 'No dishes match your search.'));
  spy();
}

function spy() {
  const sections = [...document.querySelectorAll('section')];
  const line = document.querySelector('.bar').offsetHeight + 20;
  let now = 0;
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= line) now = i; });
  [...$('tabs').children].forEach((tab, i) => {
    if (i === now && !tab.classList.contains('on')) {
      $('tabs').scrollTo({ left: tab.offsetLeft - 12, behavior: 'smooth' });
    }
    tab.classList.toggle('on', i === now);
  });
}

function orderButtons(menu) {
  const add = (text, href, cls) => {
    const a = el('a', text, cls);
    a.href = href;
    $('order').append(a);
  };
  const phone = (menu.phone || '').replace(/[^\d+]/g, '');
  let wa = (menu.whatsapp || '').replace(/\D/g, '');
  if (wa.length === 10) wa = '91' + wa;
  if (wa) add('WhatsApp order', 'https://wa.me/' + wa, 'wa');
  if (phone) add('Call', 'tel:' + phone, 'call');
  if (/^https:\/\//.test(menu.partyMenu || '')) add('Party menu', menu.partyMenu, 'party');
}

async function load() {
  try {
    const res = await fetch('menu.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    const menu = await res.json();
    document.title = menu.name + ' | Menu';
    $('name').textContent = menu.name;
    $('info').textContent = menu.info;
    draw(menu);
    orderButtons(menu);
    $('search').oninput = () => draw(menu);
    $('vegonly').onclick = () => {
      $('vegonly').setAttribute('aria-pressed', $('vegonly').getAttribute('aria-pressed') !== 'true');
      draw(menu);
    };
    addEventListener('scroll', spy, { passive: true });
  } catch {
    $('menu').textContent = 'Could not load the menu. Please refresh.';
  }
}
load();
