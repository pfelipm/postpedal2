// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba el paso de una canción a otra, también cuando la siguiente se atasca, con un reproductor y un reloj simulados:
//   node pruebas-mezclador.js
let ahora = 0;                 // reloj simulado, en segundos
const relojes = [];
globalThis.setInterval = (f, ms) => { relojes.push({ f, cada: ms / 1000, en: ahora + ms / 1000 }); return relojes.length; };
globalThis.setTimeout = (f, ms = 0) => { relojes.push({ f, en: ahora + ms / 1000 }); return relojes.length; };
const calma = () => new Promise(r => setImmediate(r));

class Parametro { constructor() { this.value = 0; } cancelScheduledValues() { } setValueAtTime(v) { this.value = v; } setValueCurveAtTime(c) { this.value = c[c.length - 1]; } linearRampToValueAtTime() { } setTargetAtTime() { this.value = 0; } }
const nodo = () => ({ connect: x => x, gain: new Parametro(), frequency: new Parametro(), threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} });
globalThis.window = globalThis;
globalThis.AudioContext = class {
    constructor() { this.state = 'running'; this.parado = 0; this.desde = 0; this.destination = nodo(); }
    get currentTime() { return (this.state === 'running' ? ahora : this.desde) - this.parado; }
    async resume() { if (this.state !== 'running') { this.parado += ahora - this.desde; this.state = 'running'; } }
    async suspend() { if (this.state === 'running') { this.desde = ahora; this.state = 'suspended'; } }
    createDynamicsCompressor() { return nodo(); } createAnalyser() { return nodo(); } createBiquadFilter() { return nodo(); } createGain() { return nodo(); } createMediaElementSource() { return nodo(); }
};
const elementos = [];
let averia = () => null;       // (elemento, nº de arranques de esa canción en ese elemento) → null, 'niega', 'cuelga' o 'recarga'
globalThis.Audio = class {
    constructor() { this.paused = true; this.t = 0; this.v = 1; this.n = elementos.push(this) - 1; this.oyentes = {}; this.cargas = 0; this.arranques = 0; }
    addEventListener(e, f) { this.oyentes[e] = f; }
    set src(u) { this._src = u; this.cargas++; this.arranques = 0; this.muerto = false; this.paused = true; this.t = 0; }
    get src() { return this._src; }
    get dur() { return DUR[this._src]; }
    get currentTime() { return this.t; }
    set currentTime(t) { this.t = t; }
    get playbackRate() { return this.v; }
    set playbackRate(v) { this.v = v; }
    get seeking() { return !!this.muerto; }
    get readyState() { return this.muerto ? 1 : 4; }
    play() {
        const que = averia(this, ++this.arranques);
        if (que === 'niega') return Promise.reject(new Error('no'));
        this.paused = false;
        this.muerto = que === 'cuelga' || que === 'recarga' && this.cargas < 2;
        return this.muerto ? new Promise((_, no) => { this.rechaza = no; }) : Promise.resolve();
    }
    pause() { this.paused = true; if (this.rechaza) { this.rechaza(new Error('pausa')); this.rechaza = null; } }
    avanzar(dt) {
        if (this.paused || this.muerto || mz.ctx.state !== 'running') return;
        this.t += dt * this.v;
        if (this.t >= this.dur) { this.t = this.dur; this.paused = true; this.oyentes.ended(); }
    }
};
const { Mezclador, fase, cadencia } = require('./mezclador.js');
const DUR = {};
let mz, silencio, sono;
const cancion = (n, bpm) => { DUR['u' + n] = 60; return { nombre: 'c' + n, url: 'u' + n, bpm, estable: 1, tempo: 1, ganancia: 1, dur: 60, entrada: 4, salida: 40, golpes: Array.from({ length: Math.floor(60 * bpm / 60) }, (_, k) => 0.3 + k * 60 / bpm), energia: { inicio: 0, fin: 59 } }; };

async function correr(seg, hasta = () => false) {
    for (const fin = ahora + seg; ahora < fin && !hasta();) {
        ahora += 0.05;
        elementos.forEach(e => e.avanzar(0.05));
        for (const r of [...relojes]) if (ahora >= r.en) { if (r.cada) r.en += r.cada; else relojes.splice(relojes.indexOf(r), 1); r.f(); }
        await calma();
        if (mz.indice >= 0 && mz.sonando) {
            const c = mz.visible.cancion;
            if (sono[sono.length - 1] !== c.nombre) sono.push(c.nombre);
            // El apagado del final no cuenta.
            if (!mz.adios && !mz.platos.some(p => !p.el.paused && !p.el.muerto && p.vol.gain.value > 0.5)) silencio += 0.05;
        }
    }
}
let fallos = 0, casos = 0;
const mal = (ok, texto) => { casos++; if (!ok) { fallos++; console.log('FALLO', texto); } };

// Toca tres canciones con la avería dada y cuenta qué ha pasado.
async function sesion(que, durante) {
    relojes.length = elementos.length = 0;
    averia = que;
    mz = new Mezclador();
    silencio = 0; sono = [];
    let acaba = 0;
    mz.alAcabar = () => { acaba++; };
    mz.lista = [cancion(1, 80), cancion(2, 82), cancion(3, 81)];
    const t0 = ahora;
    await mz.tocar(0);
    if (durante) await durante();
    await correr(400, () => acaba);
    return { acaba, dur: ahora - t0, sono: sono.join(), silencio, reintentos: mz.reintentos, registro: mz.registro };
}
const en = (n, f) => (e, k) => e._src === 'u' + n ? f(e, k) : null;

(async () => {
    const sana = await sesion(() => null);
    mal(sana.acaba === 1 && sana.sono === 'c1,c2,c3' && sana.reintentos === 0 && sana.silencio < 0.2, `sin averías: ${JSON.stringify(sana)}`);
    mal(sana.registro.length === 2 && sana.registro.every(r => r.ms < 15), `sin averías no funde a compás: ${JSON.stringify(sana.registro)}`);

    // Se cuelga una vez y a la siguiente arranca: entra unos segundos tarde, a compás y sin silencio.
    for (const n of [2, 3]) {
        const r = await sesion(en(n, (e, k) => k === 1 ? 'cuelga' : null));
        mal(r.acaba === 1 && r.sono === 'c1,c2,c3' && r.reintentos === 1 && r.silencio < 0.2, `se cuelga una vez la ${n}: ${JSON.stringify(r)}`);
        mal(r.dur > sana.dur && r.dur < sana.dur + 9 && r.registro.length === 2 && r.registro.every(x => x.ms < 15), `retraso de ${(r.dur - sana.dur).toFixed(1)} s con la ${n}: ${JSON.stringify(r.registro)}`);
    }
    // El navegador se niega dos veces: se reintenta enseguida.
    const niega = await sesion(en(2, (e, k) => k < 2 && e.cargas < 2 ? 'niega' : null));
    mal(niega.sono === 'c1,c2,c3' && niega.reintentos >= 1 && niega.dur < sana.dur + 5 && niega.silencio < 0.2, `se niega: ${JSON.stringify(niega)}`);
    // Solo se arregla cargándola de nuevo.
    const recarga = await sesion(en(2, () => 'recarga'));
    mal(recarga.sono === 'c1,c2,c3' && recarga.reintentos === 2 && recarga.silencio < 0.2, `recarga: ${JSON.stringify(recarga)}`);
    // Un plato no la reproduce nunca: al acabar la anterior, entra por el otro.
    const plato = await sesion(en(2, e => e.n === 1 ? 'cuelga' : null));
    mal(plato.acaba === 1 && plato.sono === 'c1,c2,c3' && plato.silencio < 0.5, `plato averiado: ${JSON.stringify(plato)}`);
    // La canción no hay quien la toque: se descarta y sigue la sesión. Si era la última, se termina.
    for (const modo of ['cuelga', 'niega']) {
        const rota = await sesion(en(2, () => modo));
        mal(rota.acaba === 1 && /^c1,(c2,)?(c1,)?c3$/.test(rota.sono) && rota.silencio < 5.5, `${modo} siempre la 2: ${JSON.stringify(rota)}`);
        const fin = await sesion(en(3, () => modo));
        mal(fin.acaba === 1 && fin.silencio < 5.5, `${modo} siempre la última: ${JSON.stringify(fin)}`);
    }
    // En pausa no corre la espera, y al seguir no se queda parada aunque la entrante no arranque.
    const pausa = await sesion(en(2, (e, k) => k < 3 && e.cargas < 2 ? 'cuelga' : null), async () => {
        await correr(38.5);
        mal(mz.trans && mz.trans.estado === 'previo', 'la prueba de la pausa no llega al paso de canción');
        await mz.alternar();
        const antes = mz.reintentos;
        await correr(60);
        mal(mz.reintentos === antes && !mz.sonando, 'reintenta en pausa');
        await mz.alternar();
        mal(mz.sonando, 'no sigue tras la pausa');
    });
    mal(pausa.acaba === 1 && pausa.sono === 'c1,c2,c3' && pausa.silencio < 0.2, `pausa: ${JSON.stringify(pausa)}`);
    // «Terminar» en pleno atasco: no vuelve a sonar nada.
    await sesion(en(2, () => 'cuelga'), async () => { await correr(45); mz.parar(); await correr(20); mal(elementos.every(e => e.paused) && mz.indice === -1, 'sigue vivo tras terminar'); mz.alAcabar(); });

    console.log(`${casos} comprobaciones del reproductor, ${fallos} fallos`);
    process.exit(fallos ? 1 : 0);
})();
