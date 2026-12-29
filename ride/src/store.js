/* His progress is kept twice on this device, in two different kinds of browser storage. If one is ever lost, the other fills it back in. */
const open = () => new Promise((ok, no) => { const r = indexedDB.open('ride', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('blocked')); });
let db = null; const get = () => db || (db = open());
export async function readCopy(key) { try { const d = await get(); return await new Promise((ok, no) => { const r = d.transaction('k').objectStore('k').get(key); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); } catch (e) { return null; } }
export function writeCopy(key, v) { get().then(d => { d.transaction('k', 'readwrite').objectStore('k').put(v, key); }).catch(() => { /* private window: play on */ }); }
/* two lists of entries, joined, each entry once, oldest first */
export function join(a, b) { const have = new Set(a.map(q => q.i)), more = (Array.isArray(b) ? b : []).filter(q => q && q.y && !have.has(q.i)); return more.length ? [...a, ...more].sort((x, y) => x.t - y.t) : a; }
