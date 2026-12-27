// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba que las canciones fijadas (abrir, gran final y cerrar) están en su sitio y que la sesión sigue siendo un
// entrenamiento completo. Cada tamaño de biblioteca va en su propio proceso, todos a la vez:
//   node pruebas-puestos.js
const { generarSesion, avisosFijas } = require('./sesion.js');

let s = 11;
const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
function cancion(i) {
    const dur = 170 + Math.floor(azar() * (i % 6 ? 160 : 420)), bpm = 62 + azar() * 125, n = Math.floor(dur);
    const partes = Array.from({ length: 6 }, () => azar());
    const curva = Array.from({ length: n }, (_, k) => Math.min(1, Math.max(0, partes[Math.floor(k / n * 6)] + (azar() - 0.5) * 0.1)));
    return {
        nombre: 'c' + i, dur, bpm, estable: i % 9 === 4 ? 0.5 : 1, tempo: 1, golpes: Array.from({ length: Math.floor(dur * bpm / 60) }, (_, k) => 0.3 + k * 60 / bpm),
        energia: { curva, inicio: 0, fin: n - 1, nivel: -14, viveza: -30 + azar() * 15 }
    };
}

let fallos = 0;
const mal = (ok, texto, op) => { if (!ok) { fallos++; if (fallos < 15) console.log('FALLO', texto, JSON.stringify(op)); } };

function tanda(tam) {
    let n = 0, cimas = 0, conFinal = 0;
    const bib = Array.from({ length: tam }, (_, i) => ({ ...cancion(i), id: 'id' + i })), hay = bib.reduce((a, c) => a + c.dur, 0);
    for (const minutos of [20, 30, 45, 60]) for (const intensidad of [1, 2.5, 4, 5]) for (const recuperacion of [0, 1, 2]) for (const terreno of ['llano', 'mixto', 'escalada']) for (let que = 1; que < 8; que++) {
        const ids = bib.map(c => c.id).sort(() => azar() - 0.5), fijas = {};
        if (que & 1) fijas.abre = ids[0];
        if (que & 2) fijas.final = ids[1];
        if (que & 4 && tam > 2) fijas.cierra = ids[2];
        const op = { minutos, intensidad, recuperacion, terreno, semilla: 1 + n % 7, pedaladas: 8, fijas, tam }, r = generarSesion(bib, op), cs = r.canciones, u = cs.length - 1;
        n++;
        if (fijas.abre) mal(cs[0].id === fijas.abre && cs[0].puesto === 'abre', 'no abre con la elegida', op);
        if (fijas.cierra) mal(cs[u].id === fijas.cierra && cs[u].puesto === 'cierra', 'no cierra con la elegida', op);
        mal(new Set(cs.map(c => c.id)).size === cs.length, 'repite canción', op);
        mal(cs.filter(c => c.puesto).length === Object.keys(fijas).length, 'puestos de más o de menos', op);
        mal(Math.abs(r.tramos.reduce((a, t) => a + t.dur, 0) - r.dur) < 0.5, 'los tramos no suman la sesión', op);
        mal(r.dur <= minutos * 60 + 5, 'se pasa de tiempo', op);
        if (hay * 0.8 > minutos * 60) mal(Math.abs(r.dur - minutos * 60) < 5, `dura ${(r.dur / 60).toFixed(2)} min`, op);
        mal(r.tramos[0].esfuerzo <= 68 && r.tramos.at(-1).esfuerzo <= 57, `empieza a ${r.tramos[0].esfuerzo} y acaba a ${r.tramos.at(-1).esfuerzo}`, op);
        for (const t of r.tramos) mal(t.dur >= 12 && t.esfuerzo >= 35 && t.esfuerzo <= 97, `tramo de ${t.dur.toFixed(1)} s al ${t.esfuerzo}`, op);
        for (const c of cs) mal(c.entrada >= 0 && c.salida <= c.dur && c.salida - c.entrada > 20 && c.tramos[0].a === c.entrada && c.tramos.at(-1).b === c.salida, `ventana ${c.entrada}-${c.salida} de ${c.dur}`, op);
        if (!fijas.final || tam === 2 && fijas.abre) continue;
        mal(cs[u - 1].id === fijas.final && cs[u - 1].puesto === 'final', 'el gran final no va justo antes de la última', op);
        // El ataque más duro cae en ella, se llega con un respiro y detrás solo queda la calma.
        const max = c => Math.max(...c.tramos.map(t => t.esfuerzo));
        if (cs[u - 1].t0 > r.dur * 0.12) { conFinal++; if (max(cs[u - 1]) >= Math.max(...cs.map(max)) - 1) cimas++; else if (process.env.VER) console.log(JSON.stringify([op, cs.map(c => c.tramos.map(t => Math.round((t.b - t.a) / c.tempo) + 's@' + t.esfuerzo).join(' '))])); }
        if (u > 1) mal(cs[u - 2].tramos.at(-1).esfuerzo <= 65, 'no hay respiro antes del gran final', op);
        mal(max(cs[u]) <= 55 || r.dur - cs[u].t0 > 300, `tras el gran final aún se aprieta al ${max(cs[u])}`, op);
    }
    mal(cimas === conFinal, `el gran final no es lo más duro en ${conFinal - cimas} de ${conFinal}`, { tam });
    console.log(`Con ${tam} canciones: ${n} sesiones, ${fallos} fallos. El gran final es lo más duro en ${cimas} de ${conFinal}`);
}

function sueltas() {
    // Fijar una canción que ya no está, o la misma dos veces, no rompe nada; «Otra mezcla» la respeta y cambia el resto.
    const bib = Array.from({ length: 12 }, (_, i) => ({ ...cancion(i * 6 + 1), id: 'id' + i })), op = { minutos: 30, intensidad: 3, recuperacion: 1, terreno: 'mixto', semilla: 1, pedaladas: 8 };
    const nombres = x => generarSesion(bib, { ...op, ...x }).canciones.map(c => c.nombre).join();
    mal(nombres({ fijas: { abre: 'nadie' } }) === nombres({}) && nombres({ fijas: {} }) === nombres({}), 'una canción que no está cambia la sesión', {});
    mal(nombres({ fijas: { abre: 'id3', cierra: 'id3' } }) === nombres({ fijas: { abre: 'id3' } }), 'la misma canción en dos puestos', {});
    const fijas = { abre: 'id1', final: 'id2', cierra: 'id3' }, a = nombres({ fijas });
    mal(a !== nombres({ fijas, semilla: 2, evitar: [a.split(',')] }), 'otra mezcla no cambia nada con canciones fijadas', {});
    // Avisos: solo cuando hay algo que contar.
    const con = (v, bpm = 80) => ({ bpm, energia: { viveza: v } }), avisos = (f, ...cs) => avisosFijas(cs.map((c, i) => ({ ...c, id: 'i' + i })), { terreno: 'mixto', fijas: f });
    const tres = [con(-10), con(-18), con(-25)], v = (f, cs = tres) => Object.values(avisos(f, ...cs)).join();
    mal(v({}) === '' && v({ abre: 'i2', final: 'i0', cierra: 'i1' }) === '', 'avisa sin motivo', {});
    mal(/calentar/.test(v({ abre: 'i0' })) && /tranquila/.test(v({ final: 'i2' })) && /gran final/.test(v({ cierra: 'i0' })) && !/gran final/.test(v({ cierra: 'i0', final: 'i1' })), 'no avisa cuando toca', {});
    mal(/56 RPM/.test(v({ abre: 'i0' }, [con(-18, 106), con(-18), con(-18)])) && /otra canción/.test(v({ final: 'i0' }, [con(-18)])), 'no avisa de la cadencia o de que falta canción', {});
}

if (process.argv[2]) { tanda(+process.argv[2]); process.exit(fallos ? 1 : 0); }
sueltas();
const { execFile } = require('child_process');
Promise.all([2, 3, 5, 12, 25].map(tam => new Promise(si => execFile(process.execPath, [__filename, tam], (e, salida) => { console.log(salida.trim()); si(e ? 1 : 0); }))))
    .then(r => process.exit(fallos || r.some(Boolean) ? 1 : 0));
