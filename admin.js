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
    input.value = item[key];
    if (type === 'number') input.min = 0;
    input.oninput = () => { item[key] = type === 'number' ? Number(input.value) : input.value; };
    wrap.append(label, input);
  }
  return wrap;
}

function render() {
  $('items').textContent = '';
  menu.items.forEach((item, i) => {
    const card = document.createElement('fieldset');
    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = 'Delete';
    del.onclick = () => { if (confirm(`Delete "${item.name}"?`)) { menu.items.splice(i, 1); render(); } };
    card.append(
      field(item, 'name', 'Item', 'text'),
      field(item, 'category', 'Category', 'text'),
      field(item, 'price', 'Price (₹)', 'number'),
      field(item, 'veg', 'Veg', 'checkbox'),
      field(item, 'inStock', 'In stock', 'checkbox'),
      del
    );
    $('items').append(card);
  });
}

async function save() {
  menu.name = $('rname').value.trim();
  menu.info = $('rinfo').value.trim();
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
    $('save').disabled = false;
  }
}

$('login').onsubmit = e => { e.preventDefault(); token = $('token').value.trim(); open(); };
$('add').onclick = () => { menu.items.push({ category: '', name: '', price: 0, veg: true, inStock: true }); render(); };
$('save').onclick = save;
$('logout').onclick = () => { sessionStorage.removeItem('token'); location.reload(); };

token = sessionStorage.getItem('token') || '';
if (token) open();
