// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba las sesiones de música generada (sin sintetizarlas) y el material musical:
//   node pruebas-guion.js
const { generarSesionMusical } = require('./guion.js');
const { crearCompositor } = require('./compositor.js');
const { planTransicion } = require('./mezclador.js');
const { trazarViaje, pedalada } = require('./viaje.js');
const C = crearCompositor();

let fallos = 0;
const mal = (ok, texto) => { if (!ok) { fallos++; if (fallos < 25) console.log('FALLO', texto); } };

// Melodías: ninguna nota larga puede quedar un semitono por encima de una nota del acorde.
C.MOTIVOS.forEach((M, i) => {
    mal(M.mel.reduce((s, n) => s + n[1], 0) === 32, `la melodía ${i} no suma ocho compases`);
    for (const vuelta of ['vuelta', 'alzada']) for (const [p, d, m] of M.mel) {
        const nombre = M[vuelta][Math.floor(p / 8)], ac = C.ACORDES[nombre];
        if (d >= 1.5) for (const [voz, n] of [['melodía', m], ['segunda voz', C.segunda(m, ac)]])
            mal(!C.choca(n, ac), `melodía ${i} (${vuelta}), pulso ${p}: la ${voz} choca con ${nombre}`);
    }
});

let casos = 0, casan = 0, uniones = 0, peor = 0;
const huellas = new Set(), trazados = new Set();
let finales = 0;
for (const minutos of [20, 30, 45, 60]) for (const intensidad of [1, 2.5, 4, 5]) for (const recuperacion of [0, 1, 2]) for (const terreno of ['llano', 'mixto', 'escalada']) for (const semilla of [1, 2, 3]) {
    const op = { minutos, intensidad, recuperacion, terreno, semilla, pedaladas: 8, dePie: semilla === 2 ? 'serie' : 'ratos' }, s = generarSesionMusical(op, C), id = JSON.stringify(op);
    casos++;
    peor = Math.max(peor, Math.abs(s.dur - minutos * 60));
    mal(Math.abs(s.dur - minutos * 60) < 15, `dura ${(s.dur / 60).toFixed(2)} min ${id}`);
    mal(Math.abs(s.tramos.reduce((a, t) => a + t.dur, 0) - s.dur) < 0.5, `los tramos no suman ${id}`);
    mal(s.tramos[0].esfuerzo <= 60 && s.tramos.at(-1).esfuerzo <= 55, `empieza a ${s.tramos[0].esfuerzo} y acaba a ${s.tramos.at(-1).esfuerzo} ${id}`);
    mal(new Set(s.canciones.map(c => c.nombre)).size === s.canciones.length, `título repetido ${id}`);
    for (const t of s.tramos) {
        mal(t.dur >= 7, `tramo de ${t.dur.toFixed(1)} s ${id}`);
        mal(t.esfuerzo >= 40 && t.esfuerzo <= 97, `esfuerzo ${t.esfuerzo} ${id}`);
        // La pieza de la serie de pie va más despacio en llano, y la anterior se despide a su paso.
        const lenta = [0, 1].some(k => s.canciones[t.cancion + k]?.receta.papel === 'tandas');
        mal(terreno === 'llano' ? t.rpm >= (lenta ? 73 : 80) && t.rpm <= 98 : terreno === 'escalada' ? t.rpm >= 58 && t.rpm <= 72 : t.rpm >= 58 && t.rpm <= 98, `cadencia ${t.rpm} ${id}`);
    }
    s.canciones.forEach((c, i) => {
        // Mientras se funde con la siguiente (y 2 s antes, al cuadrarse), el tempo no puede moverse.
        const g = c.golpes.filter(t => t >= c.salida - 2), paso = 60 / c.bpmFin;
        if (i < s.canciones.length - 1) mal(g.length > 8 && g.every((t, k) => !k || Math.abs(t - g[k - 1] - paso) < 1e-6), `la pieza ${i + 1} cambia de tempo al fundir ${id}`);
        mal(c.receta.partes.every(p => p.c % (c.receta.papel === 'tandas' ? 2 : 4) === 0 && p.bpm.every(b => b > (terreno === 'llano' && [0, 1].some(k => s.canciones[i + k]?.receta.papel === 'tandas') ? 73 : 80) && b < 140)), `partes raras ${id}`);
        if (i) { uniones++; const p = planTransicion(s.canciones[i - 1], c); casan += p.casa; if (terreno !== 'mixto') mal(p.dif < 0.001, `las piezas ${i} y ${i + 1} no enlazan a tempo ${id}`); }
    });
    // Viaje 3D: el aro que se cruza es del esfuerzo que toca y el camino no salta de una canción a otra.
    const v = trazarViaje(s);
    s.canciones.forEach((c, i) => {
        for (const x of c.tramos) { const n = Math.floor(pedalada(v, c, i, (x.a + x.b) / 2)); mal(v.esfuerzo[n] === x.esfuerzo, `el aro ${n} es de ${v.esfuerzo[n]} y suena un tramo de ${x.esfuerzo} ${id}`); }
        if (i) mal(Math.abs(pedalada(v, s.canciones[i - 1], i - 1, s.canciones[i - 1].salida) - v.inicio[i]) <= 0.5, `el camino salta al entrar la pieza ${i + 1} ${id}`);
    });
    // Trazado: curvas dentro de lo cómodo, ataques más rectos que las subidas y una espiral que acaba derecha.
    const media = (cond) => { let a = 0, n = 0; v.curva.forEach((x, i) => { if (i < v.total && cond(v.esfuerzo[i])) { a += Math.abs(x); n++; } }); return n ? a / n : null; };
    const recta = media(e => e >= 80), resto = media(e => e < 80);
    mal(v.curva.every((x, i) => Math.abs(x) <= 0.04 && (!i || Math.abs(x - v.curva[i - 1]) < 0.013)), `curva brusca ${id}`);
    if (recta !== null) mal(recta < resto * 0.45, `los ataques no van rectos ${id}`);
    if (v.final) { finales++; const g = v.giro.at(-1) / (2 * Math.PI); mal(Math.abs(g - Math.round(g)) < 1e-5 && v.giro.every((x, i) => !i || Math.abs(x - v.giro[i - 1]) < 0.6), `la espiral no acaba derecha o gira de golpe ${id}`); }
    trazados.add(Array.from(v.curva.slice(0, 200), x => x.toFixed(4)).join());
    mal(JSON.stringify(generarSesionMusical(op, C).canciones) === JSON.stringify(s.canciones), `la misma semilla da otra sesión ${id}`);
}
for (let semilla = 1; semilla <= 300; semilla++) huellas.add(generarSesionMusical({ minutos: 30, intensidad: 2.5, recuperacion: 1, terreno: 'mixto', semilla, pedaladas: 8 }, C)
    .canciones.map(c => [c.receta.motivo, c.receta.tono, c.receta.papel, c.receta.arpegio, c.receta.bajo]).join('|'));
mal(huellas.size === 300, `solo ${huellas.size} sesiones distintas de 300`);
for (const terreno of ['llano', 'mixto', 'escalada']) {
    const m = i => generarSesionMusical({ minutos: 45, intensidad: i, recuperacion: 1, terreno, semilla: 4, pedaladas: 8 }, C).media;
    mal(m(1) < m(2.5) && m(2.5) < m(5), 'la intensidad no sube el esfuerzo');
}
// Títulos: sin repetidos, y sin volver a salir en las siguientes «otra mezcla».
const { TITULOS } = require('./titulos.js'), titulos = Object.values(TITULOS).flat();
mal(new Set(titulos).size === titulos.length, 'hay títulos repetidos');
mal(titulos.length === 500, `hay ${titulos.length} títulos y se anuncian 500`);
mal(titulos.every(t => t === t.trim() && t.length > 8 && t.length <= 40), 'hay títulos demasiado cortos o largos');
// Se empiece en la semilla que se empiece, 24 mezclas de una hora seguidas no repiten ninguno.
const usados = Array.from({ length: 130 }, (_, k) => generarSesionMusical({ minutos: 60, intensidad: 4, recuperacion: 1, terreno: 'mixto', semilla: k + 1, pedaladas: 8 }, C).canciones.map(c => c.nombre));
for (let s = 0; s + 24 <= usados.length; s++) {
    const vistos = usados.slice(s, s + 24).flat();
    mal(vistos.every(Boolean) && new Set(vistos).size === vistos.length, `${vistos.length - new Set(vistos).size} títulos repetidos en las 24 mezclas que siguen a la semilla ${s + 1}`);
}
mal(new Set(usados.flat()).size > 480, `en 130 mezclas solo salen ${new Set(usados.flat()).size} títulos`);
mal(trazados.size > casos * 0.95, `solo ${trazados.size} trazados distintos de ${casos}`);
console.log(`${finales} sesiones acaban en espiral y hay ${trazados.size} trazados distintos`);
console.log(`${casos} sesiones, ${fallos} fallos. Fundidos a compás: ${Math.round(100 * casan / uniones)} %. Mayor desvío de duración: ${peor.toFixed(1)} s`);
process.exit(fallos ? 1 : 0);
