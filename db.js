// Acceso a IndexedDB: usuarios, carrito y mensajes
const abrirDB = new Promise((ok, mal) => {
  const req = indexedDB.open('miros', 1);
  req.onupgradeneeded = () => {
    req.result.createObjectStore('usuarios', { keyPath: 'email' });
    req.result.createObjectStore('carrito', { keyPath: 'id' });
    req.result.createObjectStore('mensajes', { autoIncrement: true });
  };
  req.onsuccess = () => ok(req.result);
  req.onerror = () => mal(req.error);
});

async function db(tabla, metodo, valor) {
  const base = await abrirDB;
  return new Promise((ok, mal) => {
    const modo = metodo.startsWith('get') ? 'readonly' : 'readwrite';
    const tx = base.transaction(tabla, modo);
    const req = tx.objectStore(tabla)[metodo](...(valor === undefined ? [] : [valor]));
    tx.oncomplete = () => ok(req.result);
    tx.onerror = tx.onabort = () => mal(tx.error);
  });
}
