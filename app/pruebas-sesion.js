// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba el generador con bibliotecas inventadas y todas las combinaciones de ajustes:
//   node pruebas-sesion.js
const { generarSesion, cadenciaBaja, RETOQUE } = require('./sesion.js');
const { cadencia, otraCadencia } = require('./mezclador.js');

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

let casos = 0, fallos = 0, peorMs = 0, casadas = 0, uniones = 0;
const mal = (ok, texto, op) => { if (!ok) { fallos++; if (fallos < 15) console.log('FALLO', texto, JSON.stringify(op)); } };
for (const tam of [1, 4, 12, 40]) {
    const bib = Array.from({ length: tam }, (_, i) => cancion(i));
    const hay = bib.reduce((a, c) => a + c.dur, 0);
    for (const minutos of [15, 30, 45, 60]) for (const intensidad of [1, 3, 5]) for (const recuperacion of [0, 1, 2]) for (const terreno of ['llano', 'mixto', 'escalada']) {
        const op = { minutos, intensidad, recuperacion, terreno, semilla: 1 + casos % 5, pedaladas: 8, tam };
        const t0 = performance.now(), r = generarSesion(bib, op);
        peorMs = Math.max(peorMs, performance.now() - t0);
        casos++;
        const suma = r.tramos.reduce((a, t) => a + t.dur, 0);
        mal(Math.abs(suma - r.dur) < 0.5, `los tramos suman ${suma} y la sesión ${r.dur}`, op);
        if (hay * 0.85 > minutos * 60) mal(Math.abs(r.dur - minutos * 60) < 5, `dura ${(r.dur / 60).toFixed(2)} min`, op);
        mal(r.dur <= minutos * 60 + 5, 'se pasa de tiempo', op);
        mal(new Set(r.canciones.map(c => c.nombre)).size === r.canciones.length, 'repite canción', op);
        for (const t of r.tramos) {
            mal(t.dur >= 12, `tramo de ${t.dur.toFixed(1)} s`, op);
            mal(t.esfuerzo >= 35 && t.esfuerzo <= 97, `esfuerzo ${t.esfuerzo}`, op);
            mal(t.rpm >= 50 && t.rpm <= 117, `cadencia ${t.rpm}`, op);
        }
        r.canciones.forEach((c, i) => {
            mal(c.entrada >= 0 && c.salida <= c.dur && c.salida > c.entrada, `ventana ${c.entrada}-${c.salida} de ${c.dur}`, op);
            mal(Math.abs(c.tempo - 1) <= RETOQUE + 1e-9, 'tempo fuera de margen', op);
            if (i) { uniones++; const a = cadencia(r.canciones[i - 1]) * r.canciones[i - 1].tempo, q = a / cadencia(c); if (Math.min(...[q, q * 2, q / 2].map(v => Math.abs(v - 1))) <= 0.08) casadas++; }
        });
        mal(r.tramos[0].esfuerzo <= 65, `empieza a ${r.tramos[0].esfuerzo}`, op);
        mal(r.tramos.at(-1).esfuerzo <= 80, `acaba a ${r.tramos.at(-1).esfuerzo}`, op);
    }
    // «Otra mezcla» tiene que cambiar algo siempre que haya con qué.
    if (tam > 2) for (const minutos of [15, 45]) {
        const evitar = [];
        for (let v = 1; v <= 4; v++) {
            const n = generarSesion(bib, { minutos, intensidad: 5, recuperacion: 1, terreno: 'mixto', semilla: v, pedaladas: 8, evitar: evitar.slice(0, 3) }).canciones.map(c => c.nombre);
            mal(!evitar.some(e => e.join() === n.join()), 'otra mezcla repite sesión', { tam, minutos, v });
            evitar.unshift(n);
        }
    }
    // Más intensidad debe significar más esfuerzo medio.
    const media = i => generarSesion(bib, { minutos: 30, intensidad: i, recuperacion: 1, terreno: 'mixto', semilla: 1, pedaladas: 8 }).media;
    mal(media(1) < media(3) && media(3) < media(5), 'la intensidad no sube el esfuerzo', { tam });
}
// Con música de sobra, evita la canción larguísima y de pulso irregular.
{
    const bib = Array.from({ length: 8 }, (_, i) => cancion(i * 6 + 1)).map(c => ({ ...c, estable: 1 }));
    const larga = { ...cancion(0), nombre: 'larga', estable: 0.5 };
    larga.dur = 860; larga.energia = { ...larga.energia, fin: 859, curva: Array.from({ length: 860 }, (_, k) => (Math.floor(k / 90) % 3) / 2) };
    larga.golpes = Array.from({ length: Math.floor(860 * larga.bpm / 60) }, (_, k) => 0.3 + k * 60 / larga.bpm);
    let veces = 0;
    for (let semilla = 1; semilla <= 20; semilla++) veces += generarSesion([...bib, larga], { minutos: 20, intensidad: 3, recuperacion: 1, terreno: 'mixto', semilla, pedaladas: 8 }).canciones.some(c => c.nombre === 'larga');
    // Si hace falta para llegar, entra recortada, no como media sesión.
    const pocas = generarSesion([...bib.slice(0, 4), larga], { minutos: 20, intensidad: 3, recuperacion: 1, terreno: 'mixto', semilla: 1, pedaladas: 8 });
    mal(pocas.canciones.every(c => (c.salida - c.entrada) / c.tempo < 0.4 * pocas.dur), 'una canción se come la sesión', {});
    mal(veces <= 3, `usa la larga irregular ${veces} de 20 veces`, {});
}
// Cadencia: un golpe por pierna desde 100 BPM, aviso si no se llega a 60 RPM y posibilidad de elegir.
{
    const r = (bpm, vueltas) => cadencia({ bpm, vueltas });
    mal(r(84.5) === 84.5 && r(94) === 94 && r(99.9) === 99.9 && r(100) === 50 && r(106) === 53 && r(169) === 84.5 && r(204) === 51 && r(45) === 90, 'cadencia mal calculada', {});
    mal([100, 106, 113].every(bpm => cadenciaBaja({ bpm })) && [62, 94, 99, 114, 117, 140, 199].every(bpm => !cadenciaBaja({ bpm })), 'aviso de cadencia baja donde no toca', {});
    for (let bpm = 45; bpm <= 220; bpm += 0.5) {
        const o = otraCadencia({ bpm });
        if (!o) { mal(r(bpm) > 60 && r(bpm) < 90, `sin alternativa a ${bpm}`, {}); continue; }
        const v = otraCadencia({ bpm, vueltas: o.vueltas });
        mal(o.rpm >= 45 && o.rpm <= 120 && r(bpm, o.vueltas) === o.rpm && v && v.rpm === r(bpm), `no se puede ir y volver a ${bpm}`, {});
    }
    // Con música de sobra, una canción de 106 BPM no entra; si hace falta, entra, pero no para empezar.
    const bib = Array.from({ length: 9 }, (_, i) => ({ ...cancion(i * 6 + 1), bpm: 128 + i * 6, estable: 1 })), lenta = { ...cancion(1), nombre: 'lenta', bpm: 106, estable: 1 };
    lenta.energia.viveza = -40;      // la más tranquila: sin la regla abriría la sesión
    let dentro = 0, abre = 0;
    for (let semilla = 1; semilla <= 20; semilla++) for (const terreno of ['llano', 'mixto', 'escalada']) {
        const de = (b, minutos) => generarSesion(b, { minutos, intensidad: 3, recuperacion: 1, terreno, semilla, pedaladas: 8 }).canciones.map(c => c.nombre);
        dentro += de([...bib, lenta], 20).includes('lenta');
        abre += de([...bib.slice(0, 5), lenta], 60)[0] === 'lenta';
    }
    mal(dentro <= 3, `usa la de cadencia baja ${dentro} de 60 veces`, {});
    mal(abre === 0, `abre con la de cadencia baja ${abre} de 60 veces`, {});
    console.log(`Cadencia baja: entra ${dentro} de 60 veces si sobra música y abre ${abre} de 60 si falta`);
}
console.log(`${casos} sesiones, ${fallos} fallos. Fundidos a compás: ${Math.round(100 * casadas / uniones)} %. Lo más lento: ${Math.round(peorMs)} ms`);
process.exit(fallos ? 1 : 0);
