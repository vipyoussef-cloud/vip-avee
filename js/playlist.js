/* 𝐕𝐈𝐏 𝐏𝐥𝐚𝐲𝐞𝐫 - playlist
   The queue is kept in IndexedDB so the same files come back after a reload.
   Tracks are stored as the File objects the user picked. */

const Playlist = (() => {
  const DB_NAME = 'vip-player';
  const STORE = 'tracks';
  let db = null;
  let items = [];        // [{id, name, meta, file}]
  let current = -1;
  const listeners = {};

  function on(evt, fn) { (listeners[evt] || (listeners[evt] = [])).push(fn); }
  function emit(evt, data) { (listeners[evt] || []).forEach(fn => fn(data)); }

  function open() {
    return new Promise((resolve, reject) => {
      if (db) return resolve(db);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' });
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'k' });
      };
      req.onsuccess = () => { db = req.result; resolve(db); };
      req.onerror = () => reject(req.error);
    });
  }

  function tx(store, mode) { return db.transaction(store, mode).objectStore(store); }
  function req2p(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }

  async function saveOrder() {
    await open();
    await req2p(tx('meta', 'readwrite').put({ k: 'order', ids: items.map(i => i.id) }));
    await req2p(tx('meta', 'readwrite').put({ k: 'current', index: current }));
  }

  async function load() {
    await open();
    const order = await req2p(tx('meta', 'readonly').get('order'));
    const cur = await req2p(tx('meta', 'readonly').get('current'));
    if (!order || !order.ids || !order.ids.length) { items = []; current = -1; emit('change'); return; }
    const store = tx(STORE, 'readonly');
    const found = await Promise.all(order.ids.map(id => req2p(store.get(id))));
    items = found.filter(Boolean);
    current = cur && typeof cur.index === 'number' && cur.index < items.length ? cur.index : -1;
    emit('change');
  }

  async function addFiles(fileList) {
    await open();
    const added = [];
    for (const f of Array.from(fileList)) {
      const id = 'trk-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
      const name = (f.name || 'audio').replace(/\.[a-z0-9]+$/i, '');
      const parts = name.split(' - ');
      const rec = {
        id, name,
        title: parts.length > 1 ? parts[1].trim() : name,
        artist: parts.length > 1 ? parts[0].trim() : '',
        file: f, size: f.size
      };
      await req2p(tx(STORE, 'readwrite').put(rec));
      items.push(rec);
      added.push(rec);
    }
    await saveOrder();
    emit('change');
    return added;
  }

  async function remove(id) {
    await open();
    const i = items.findIndex(t => t.id === id);
    if (i < 0) return;
    items.splice(i, 1);
    await req2p(tx(STORE, 'readwrite').delete(id));
    if (i === current) current = Math.min(current, items.length - 1);
    else if (i < current) current--;
    await saveOrder();
    emit('change');
  }

  async function move(id, dir) {
    const i = items.findIndex(t => t.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= items.length) return;
    const [t] = items.splice(i, 1);
    items.splice(j, 0, t);
    if (current === i) current = j;
    else if (i === current - 1 && j > i) current--;
    else if (i > current && j <= current) current++;
    await saveOrder();
    emit('change');
  }

  async function clear() {
    await open();
    items = []; current = -1;
    await req2p(tx(STORE, 'readwrite').clear());
    await saveOrder();
    emit('change');
  }

  async function setCurrent(i) {
    current = i;
    await saveOrder();
    emit('change');
    return items[i];
  }

  function nextIndex(shuffle) {
    if (!items.length) return -1;
    if (shuffle) {
      if (items.length === 1) return 0;
      let n = current;
      while (n === current) n = Math.floor(Math.random() * items.length);
      return n;
    }
    return (current + 1) % items.length;
  }
  function prevIndex() {
    if (!items.length) return -1;
    return (current - 1 + items.length) % items.length;
  }

  return {
    open, load, addFiles, remove, move, clear, setCurrent, nextIndex, prevIndex, on,
    get items() { return items; }, get current() { return current; },
    get currentItem() { return items[current] || null; }
  };
})();
