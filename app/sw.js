// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Guarda la app en el dispositivo para que funcione sin conexión. Una versión nueva se descarga aparte y espera:
// solo entra al pulsar «Actualizar» o al volver a abrir la app, nunca a mitad de una sesión.
// Estas dos líneas las rellena GitHub justo antes de publicar, con «node app/pruebas-version.js --sellar».
const VERSION = '';
const ARCHIVOS = {};

const ALMACEN = 'postpedal2-app-';

addEventListener('install', e => e.waitUntil((async () => {
    const cache = await caches.open(ALMACEN + VERSION);
    await Promise.all(Object.entries(ARCHIVOS).map(async ([nombre, huella]) => {
        const r = await fetch(`${nombre}?v=${VERSION}`, { cache: 'no-store' });
        if (!r.ok) throw new Error(nombre);
        // Recién publicada, la web puede servir unos archivos nuevos y otros viejos: si algo no cuadra, se deja para otra vez.
        const datos = await r.arrayBuffer(), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', datos))].map(b => b.toString(16).padStart(2, '0')).join('');
        if (!h.startsWith(huella)) throw new Error(`${nombre} es de otra versión`);
        await cache.put(nombre, new Response(datos, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } }));
    }));
})()));

addEventListener('activate', e => e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(ALMACEN) && k !== ALMACEN + VERSION) await caches.delete(k);
})()));

addEventListener('message', e => {
    if (e.data === 'actualizar') skipWaiting();
    // La página en marcha es de la versión anterior: las novedades de esta se las tiene que contar ella.
    if (e.data === 'novedades') e.waitUntil(caches.open(ALMACEN + VERSION).then(c => c.match('novedades.json')).then(r => r.json()).then(n => e.ports[0].postMessage(n), () => e.ports[0].postMessage(null)));
});

addEventListener('fetch', e => {
    const url = new URL(e.request.url), base = new URL(registration.scope);
    if (e.request.method !== 'GET' || url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
    const nombre = url.pathname.slice(base.pathname.length) || 'index.html';
    if (!Object.hasOwn(ARCHIVOS, nombre)) return;
    e.respondWith(caches.open(ALMACEN + VERSION).then(c => c.match(nombre)).then(r => r || fetch(e.request)));
});
