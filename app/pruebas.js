// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba el analizador con pistas sintéticas de tempo conocido:  node pruebas.js
const { crearAnalizador } = require('./analisis.js');

const SR = 11025;
let semilla = 7;
const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;

function pista({ bpm, dur = 180, patron, swing = 0, deriva = 0, intro = 0, cambio = null, ruido = 0.01, colchon = 0.05 }) {
    const x = new Float32Array(dur * SR);
    const golpe = (t, tipo, vol) => {
        const a = Math.round(t * SR);
        const largo = { bombo: 0.18, caja: 0.14, plato: 0.04, bajo: 0.22 }[tipo] * SR;
        for (let i = 0; i < largo && a + i < x.length; i++) {
            if (a + i < 0) continue;
            const s = i / SR, env = Math.exp(-i / largo * 5);
            const y = tipo === 'bombo' ? Math.sin(2 * Math.PI * (50 * s + 6 * (1 - Math.exp(-s * 30))))
                : tipo === 'bajo' ? Math.sign(Math.sin(2 * Math.PI * 82 * s)) * 0.4
                    : (azar() * 2 - 1);
            x[a + i] += y * env * vol;
        }
    };
    const verdad = [];
    let t = 0.37, b = 0;
    while (t < dur) {
        const actual = (cambio && t > cambio.en ? cambio.bpm : bpm) * (1 + deriva * Math.sin(t / 17));
        const per = 60 / actual;
        verdad.push(t);
        const flojo = t < intro ? 0.12 : 1;
        for (const [pos, tipo, vol] of patron[b % patron.length]) {
            if (flojo < 1 && tipo !== 'plato') continue;
            golpe(t + (pos + (pos === 0.5 ? swing : 0)) * per + (azar() - 0.5) * 0.008, tipo, vol * flojo);
        }
        t += per; b++;
    }
    for (let i = 0; i < x.length; i++) {
        const s = i / SR, acorde = [110, 164.8, 220][Math.floor(s / 4) % 3];
        x[i] += (azar() * 2 - 1) * ruido + colchon * Math.sin(2 * Math.PI * acorde * s) * (0.6 + 0.4 * Math.sin(s / 9));
    }
    return { x, verdad };
}

const B = (p = 0, v = 0.8) => [p, 'bombo', v], C = (p = 0, v = 0.6) => [p, 'caja', v], P = (p, v = 0.15) => [p, 'plato', v], J = (p, v = 0.4) => [p, 'bajo', v];
const casa = [[B(), P(0.5, 0.25)], [B(), C(), P(0.5, 0.25)]];
const rock = [[B(), P(0), P(0.5)], [C(), P(0), P(0.5)], [B(), B(0.5), P(0), P(0.5)], [C(), P(0), P(0.5)]];
const metal = [[B(), B(0.5), P(0), J(0), J(0.5)], [C(), B(0.5), P(0), J(0), J(0.25), J(0.5)]];
const sincopa = [[B(), P(0), P(0.5)], [C(), B(0.75), P(0), P(0.5)], [B(0.5), P(0), P(0.5)], [C(), P(0), P(0.5), P(0.75)]];
const vals = [[B(), P(0)], [P(0, 0.3), C(0, 0.2)], [P(0, 0.3), C(0, 0.2)]];

const casos = [
    ['Electrónica 128', { bpm: 128, patron: casa }],
    ['Pop 100', { bpm: 100, patron: rock }],
    ['Pop 116 sincopado', { bpm: 116, patron: sincopa }],
    ['Rock 142', { bpm: 142, patron: rock }],
    ['Metal 184', { bpm: 184, patron: metal }],
    ['Batería humana (±2 %)', { bpm: 122, patron: rock, deriva: 0.02 }],
    ['Postrock: intro 70 s', { bpm: 92, patron: rock, intro: 70, dur: 240, colchon: 0.2 }],
    ['Lenta 72', { bpm: 72, patron: sincopa }],
    ['Vals 150', { bpm: 150, patron: vals }],
    ['Con swing 108', { bpm: 108, patron: rock, swing: 0.16 }],
    ['Cambio 90 → 130', { bpm: 90, patron: rock, cambio: { en: 80, bpm: 130 } }],
    ['Ruido alto 136', { bpm: 136, patron: rock, ruido: 0.12, colchon: 0.25 }]
];

const cadencia = b => { while (b >= 110) b /= 2; while (b < 55) b *= 2; return b; };
let fallos = 0;
for (const [nombre, o] of casos) {
    const { x, verdad } = pista(o);
    const t0 = Date.now();
    const r = crearAnalizador().analizar(x, SR);
    const ms = Date.now() - t0;
    // Error de fase: distancia de cada golpe detectado al golpe (o medio golpe) real más cercano.
    const rejilla = verdad.flatMap((v, i) => i + 1 < verdad.length ? [v, (v + verdad[i + 1]) / 2] : [v]);
    const err = r.golpes.filter(g => g > (o.intro || 0) + 5 && g < x.length / SR - 5).map(g => {
        let m = 9, s = 0;
        for (const v of rejilla) if (Math.abs(g - v) < m) { m = Math.abs(g - v); s = g - v; }
        return s;
    }).sort((a, b) => a - b);
    const med = err[err.length >> 1] * 1000;
    const p90 = err.map(e => Math.abs(e)).sort((a, b) => a - b)[Math.floor(err.length * 0.9)] * 1000;
    const real = cadencia(o.bpm), dif = Math.abs(cadencia(r.bpm) / real - 1);
    const ok = o.cambio ? r.estable < 0.85 : dif < 0.012 && p90 < 40;
    if (!ok) fallos++;
    console.log(`${ok ? 'OK   ' : 'FALLO'} ${nombre.padEnd(24)} real ${o.bpm}  detectado ${r.bpm.toFixed(2).padStart(6)}  estable ${Math.round(r.estable * 100)}%  desfase ${med.toFixed(0)} ms (p90 ${p90.toFixed(0)})  ${ms} ms`);
}
console.log(fallos ? `\n${fallos} caso(s) con fallo` : '\nTodo correcto');
process.exit(fallos ? 1 : 0);
