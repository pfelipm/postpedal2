// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba dónde caen las metas volantes en sesiones de los dos tipos y con todos los ajustes:
//   node pruebas-metas.js        («--tabla» enseña además cuántas salen)
const { metasVolantes, metaCerca, METAS } = require('./metas.js');
const { generarSesion } = require('./sesion.js');
const { generarSesionMusical } = require('./guion.js');
const { trazarViaje } = require('./viaje.js');
const C = require('./compositor.js').crearCompositor();

let s = 11, casos = 0, fallos = 0;
const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
const mal = (ok, texto, op) => { if (!ok) { fallos++; if (fallos < 15) console.log('FALLO', texto, JSON.stringify(op)); } };
const biblioteca = Array.from({ length: 30 }, (_, i) => {
    const dur = 190 + Math.floor(azar() * 130), bpm = 62 + azar() * 125, partes = Array.from({ length: 6 }, azar);
    const curva = Array.from({ length: dur }, (_, k) => limitar(partes[Math.floor(k / dur * 6)] + (azar() - 0.5) * 0.1, 0, 1));
    return { nombre: 'c' + i, id: 'c' + i, dur, bpm, estable: 1, tempo: 1, golpes: Array.from({ length: Math.floor(dur * bpm / 60) }, (_, k) => 0.3 + k * 60 / bpm), energia: { curva, inicio: 0, fin: dur - 1, nivel: -14, viveza: -20 } };
});

const tabla = {};
for (const [tipo, generar] of [['generada', op => generarSesionMusical(op, C)], ['propia', op => generarSesion(biblioteca, op)]])
    for (const minutos of [20, 30, 45, 60]) for (const intensidad of [1, 2.5, 4, 5]) for (const recuperacion of [0, 1, 2]) for (const terreno of ['llano', 'mixto', 'escalada']) for (const semilla of [1, 2]) {
        const op = { minutos, intensidad, recuperacion, terreno, semilla, pedaladas: 8 }, x = generar(op), m = metasVolantes(x), id = { tipo, ...op };
        casos++;
        mal(JSON.stringify(m) === JSON.stringify(metasVolantes(x)), 'no salen siempre las mismas', id);
        mal(m.length <= (minutos >= 45 ? 2 : 1), `${m.length} metas`, id);
        m.forEach((a, i) => {
            const c = x.canciones[a.cancion], antes = x.tramos.find(t => Math.abs(t.t + t.dur - a.t) < 0.01), luego = x.tramos[x.tramos.indexOf(antes) + 1];
            mal(a.s > c.entrada && a.s <= c.salida + 0.01, 'fuera de su canción', id);
            mal(antes.esfuerzo >= METAS.esfuerzo && antes.esfuerzo - luego.esfuerzo >= METAS.bajada, `sin descanso detrás: de ${antes.esfuerzo} a ${luego.esfuerzo}`, id);
            mal(a.t > x.dur * 0.15 && a.t < x.dur * 0.8, 'demasiado pronto o tarde', id);
            if (i) mal(a.t - m[i - 1].t >= 299, 'demasiado juntas', id);
            mal(!metaCerca(m, a.t - METAS.aviso - 1) && metaCerca(m, a.t - 30).n === i + 1 && !metaCerca(m, a.t + 0.01), 'el aviso no va a su tiempo', id);
        });
        const v = trazarViaje(x, [], m);
        mal(v.metas.length === m.length && v.metas.every(p => Number.isInteger(p) && p > 0 && p < v.total), 'pancarta fuera del camino', id);
        (tabla[`${tipo} ${minutos}`] ??= []).push(m.length);
    }
if (process.argv.includes('--tabla')) for (const [k, v] of Object.entries(tabla)) console.log(k.padEnd(14), [0, 1, 2].map(n => `${n}: ${Math.round(100 * v.filter(x => x === n).length / v.length)} %`).join('   '));
console.log(`${casos} sesiones, ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
