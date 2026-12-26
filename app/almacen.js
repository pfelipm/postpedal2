// Guarda en el propio navegador las canciones y su análisis, para no cargarlas cada vez.
// Si el navegador no lo permite, la app funciona igual pero olvida la música al cerrar.

const almacen = (() => {
    let base = null;
    const abrir = () => base ??= new Promise((si, no) => {
        const r = indexedDB.open('postpedal2', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('canciones', { keyPath: 'id' });
        r.onsuccess = () => si(r.result);
        r.onerror = () => no(r.error);
    });
    const hacer = async (modo, f) => {
        const bd = await abrir();
        return new Promise((si, no) => {
            const tx = bd.transaction('canciones', modo), r = f(tx.objectStore('canciones'));
            tx.oncomplete = () => si(r.result);
            tx.onerror = tx.onabort = () => no(tx.error);
        });
    };
    return {
        leer: () => hacer('readonly', s => s.getAll()),
        guardar: c => hacer('readwrite', s => s.put(c)),
        borrar: id => hacer('readwrite', s => s.delete(id))
    };
})();
