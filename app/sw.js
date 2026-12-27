// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Guarda la app en el dispositivo para que funcione sin conexión. Una versión nueva se descarga aparte y espera:
// solo entra al pulsar «Actualizar» o al volver a abrir la app, nunca a mitad de una sesión.
// Estas dos líneas las escribe «node app/pruebas-version.js --sellar» cada vez que cambia algo.
const VERSION = '29450eea2a';
const ARCHIVOS = {"alac.js":"af9f4e95e324c990b7be","almacen.js":"536f82c7e37d6315bb93","analisis.js":"4db56bb6d894150eba43","app.js":"64b83e370a873f1e2292","archivo.js":"8cde2aafa2f96e1c4884","caratula.js":"f246d8c8f9299302474d","compositor.js":"98cd0f1dcf580d7c68fe","ejemplo.js":"185b9399d803d5049add","guion.js":"9d1c9ba6491d97ce035d","icono-180.png":"cef8dfe367cfaf4ca1d5","icono-512.png":"57c0d20238166270e424","icono.svg":"cbb26e7f385296d5f0ff","index.html":"0b3a0033196cca315fc4","instalar.js":"763220f30ca9338b9eb6","manifest.json":"757118713096b09dcc60","mezclador.js":"29761e7367aab7d3a358","pablo-pixel.webp":"3b7827dcd58983eb609c","pablo.webp":"e30480694206219c7821","resumen.js":"5afb6d80d0b48ad0bf31","sesion.js":"14e98749083370b4180d","taller.js":"d8d1cd24875eb4c49851","titulos.js":"d56514802fa0fe13a340","viaje.js":"00942a029261ffe7566c"};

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

addEventListener('message', e => { if (e.data === 'actualizar') skipWaiting(); });

addEventListener('fetch', e => {
    const url = new URL(e.request.url), base = new URL(registration.scope);
    if (e.request.method !== 'GET' || url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
    const nombre = url.pathname.slice(base.pathname.length) || 'index.html';
    if (!Object.hasOwn(ARCHIVOS, nombre)) return;
    e.respondWith(caches.open(ALMACEN + VERSION).then(c => c.match(nombre)).then(r => r || fetch(e.request)));
});
