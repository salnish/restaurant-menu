const el = (tag, text, cls) => {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
};

async function load() {
  const main = document.getElementById('menu');
  try {
    const res = await fetch('menu.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    const menu = await res.json();

    document.title = menu.name + ' | Menu';
    document.getElementById('name').textContent = menu.name;
    document.getElementById('info').textContent = menu.info;
    main.textContent = '';

    const sections = {};
    for (const item of menu.items) {
      if (!sections[item.category]) {
        sections[item.category] = el('section');
        sections[item.category].append(el('h2', item.category));
        main.append(sections[item.category]);
      }
      const row = el('div', undefined, 'row' + (item.inStock ? '' : ' out'));
      const label = el('span');
      label.append(el('i', '●', item.veg ? 'veg' : 'nonveg'), ' ' + item.name);
      label.querySelector('i').title = item.veg ? 'Veg' : 'Non-veg';
      if (item.image) {
        const img = el('img', undefined, 'thumb');
        img.loading = 'lazy';
        img.alt = item.name;
        img.src = item.image;
        label.prepend(img);
      }
      row.append(label, el('b', item.inStock ? '₹' + item.price : 'Out of stock'));
      sections[item.category].append(row);
    }
  } catch {
    main.textContent = 'Could not load the menu. Please refresh.';
  }
}
load();
