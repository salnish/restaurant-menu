const API = `https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}/contents/menu.json`;
const $ = id => document.getElementById(id);
let token = '', sha = '', menu;

const headers = () => ({ Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' });
const status = msg => { $('status').textContent = msg; };

async function open() {
  status('Loading…');
  try {
    const res = await fetch(API, { headers: headers(), cache: 'no-store' });
    if (!res.ok) throw new Error(res.status === 401 ? 'Wrong or expired token.' : 'Cannot open menu.json. Check config.js and token access.');
    const file = await res.json();
    sha = file.sha;
    const bytes = Uint8Array.from(atob(file.content.replace(/\n/g, '')), c => c.charCodeAt(0));
    menu = JSON.parse(new TextDecoder().decode(bytes));
    sessionStorage.setItem('token', token);
    $('rname').value = menu.name;
    $('rinfo').value = menu.info;
    for (const k of ['phone', 'whatsapp', 'partyMenu']) $(k).value = menu[k] || '';
    render();
    $('login').hidden = true;
    $('editor').hidden = false;
    status('');
  } catch (e) {
    status(e.message);
  }
}

function field(item, key, label, type) {
  const wrap = document.createElement('label');
  const input = document.createElement('input');
  input.type = type;
  if (type === 'checkbox') {
    input.checked = item[key];
    input.onchange = () => { item[key] = input.checked; };
    wrap.className = 'check';
    wrap.append(input, ' ' + label);
  } else {
    input.value = item[key] ?? '';
    if (type === 'number') input.min = 0;
    input.oninput = () => { item[key] = type !== 'number' ? input.value : input.value === '' ? null : Number(input.value); };
    wrap.append(label, input);
  }
  return wrap;
}

const previews = {}; // shows new photos before GitHub Pages republishes
let uploading = 0;

async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75);
}

async function upload(item, file) {
  uploading++;
  $('save').disabled = true;
  status('Uploading photo…');
  try {
    const data = await shrink(file);
    const path = `images/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.jpg`;
    const res = await fetch(API.replace('menu.json', path), {
      method: 'PUT',
      headers: headers(),
      body: JSON.stringify({ message: 'Add photo', content: data.split(',')[1] })
    });
    if (!res.ok) throw new Error('Photo upload failed. Try again.');
    previews[path] = data;
    item.image = path;
    render();
    status('Photo added. Tap "Save menu" to publish it.');
  } catch (e) {
    status(e.message);
  } finally {
    if (--uploading === 0) $('save').disabled = false;
  }
}

function photo(item) {
  const box = document.createElement('div');
  if (item.image) {
    const img = document.createElement('img');
    img.className = 'thumb';
    img.alt = item.name;
    img.src = previews[item.image] || item.image;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Remove photo';
    remove.onclick = () => { delete item.image; render(); };
    box.append(img, remove);
  }
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = () => { if (input.files[0]) upload(item, input.files[0]); };
  label.append(item.image ? 'Change photo' : 'Add photo', input);
  box.append(label);
  return box;
}

const opened = new WeakSet();

function render() {
  $('items').textContent = '';
  menu.items.forEach((item, i) => {
    const card = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = (item.name || 'New item') + (item.inStock ? '' : ' (out of stock)');
    card.open = opened.has(item);
    card.ontoggle = () => { card.open ? opened.add(item) : opened.delete(item); };
    card.append(summary);
    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = 'Delete';
    del.onclick = () => { if (confirm(`Delete "${item.name}"?`)) { menu.items.splice(i, 1); render(); } };
    card.append(
      field(item, 'name', 'Item', 'text'),
      field(item, 'category', 'Category', 'text'),
      field(item, 'price', 'Price (₹), blank = Ask price', 'number'),
      field(item, 'desc', 'Description', 'text'),
      field(item, 'veg', 'Veg', 'checkbox'),
      field(item, 'inStock', 'In stock', 'checkbox'),
      photo(item),
      del
    );
    $('items').append(card);
  });
}

async function save() {
  menu.name = $('rname').value.trim();
  menu.info = $('rinfo').value.trim();
  for (const k of ['phone', 'whatsapp', 'partyMenu']) menu[k] = $(k).value.trim();
  if (menu.items.some(i => !i.name.trim() || !i.category.trim())) return status('Every item needs a name and category.');

  $('save').disabled = true;
  status('Saving…');
  try {
    const bytes = new TextEncoder().encode(JSON.stringify(menu, null, 2));
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    const res = await fetch(API, {
      method: 'PUT',
      headers: headers(),
      body: JSON.stringify({ message: 'Update menu', content: btoa(bin), sha })
    });
    if (res.status === 409) throw new Error('Menu was changed elsewhere. Reload this page and edit again.');
    if (!res.ok) throw new Error('Save failed. Token needs Contents: Read and write.');
    sha = (await res.json()).content.sha;
    status('Saved. Customers will see it in a minute or two.');
  } catch (e) {
    status(e.message);
  } finally {
    $('save').disabled = uploading > 0;
  }
}

$('login').onsubmit = e => { e.preventDefault(); token = $('token').value.trim(); open(); };
$('add').onclick = () => { const item = { category: '', name: '', price: null, veg: true, inStock: true }; menu.items.push(item); opened.add(item); render(); };
$('save').onclick = save;
$('logout').onclick = () => { sessionStorage.removeItem('token'); location.reload(); };

token = sessionStorage.getItem('token') || '';
if (token) open();
