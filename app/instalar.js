// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Instalación en el dispositivo, uso sin conexión y aviso de versión nueva.
// Si el navegador no lo admite, la app funciona igual desde la web.
{
    const $ = id => document.getElementById(id);

    // --- Versión nueva: se avisa y la persona decide cuándo ---

    const HORA = 3600e3;
    // En local estorbaría, porque serviría archivos viejos mientras se programa: hay que pedirlo con «?pwa».
    const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
    if ('serviceWorker' in navigator && (!local || location.search === '?pwa')) (async () => {
        const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
        // La primera instalación no es ninguna novedad: solo cuenta la que espera a relevar a otra.
        const mirar = () => { $('novedad').hidden = !(reg.waiting && reg.active); };
        const seguir = sw => { if (sw) sw.addEventListener('statechange', mirar); };
        reg.addEventListener('updatefound', () => seguir(reg.installing));
        seguir(reg.installing);
        mirar();
        $('actualizar').onclick = () => {
            const sw = reg.waiting;
            if (!sw) { location.reload(); return; }
            $('actualizar').textContent = 'Actualizando…';
            sw.addEventListener('statechange', () => { if (sw.state === 'activated') location.reload(); });
            sw.postMessage('actualizar');
        };
        let ultima = Date.now();
        const buscar = () => {
            if (document.hidden || !$('pedaleo').hidden || Date.now() - ultima < HORA) return;
            ultima = Date.now();
            reg.update().catch(() => { /* Sin conexión: ya se mirará. */ });
        };
        document.addEventListener('visibilitychange', buscar);
        setInterval(buscar, HORA / 4);
    })().catch(() => { /* Sin modo sin conexión: sigue siendo una web. */ });

    // --- Instalar ---

    // Instalada, conviene que el navegador no borre la música guardada si le falta espacio.
    const conservar = () => { navigator.storage?.persist?.().catch(() => { }); };
    if (matchMedia('(display-mode:standalone)').matches) conservar();
    let oferta = null;
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); oferta = e; $('instalar').hidden = false; });
    addEventListener('appinstalled', () => { oferta = null; $('instalar').hidden = true; conservar(); });
    $('instalar').onclick = async () => {
        if (!oferta) return;
        const o = oferta;
        oferta = null;      // cada oferta solo se puede usar una vez; el navegador dará otra si se rechaza
        $('instalar').hidden = true;
        await o.prompt();
    };
}
