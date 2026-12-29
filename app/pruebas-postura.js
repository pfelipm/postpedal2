// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba los ratos de pie y la serie en sesiones de los dos tipos y con todos los ajustes:
//   node pruebas-postura.js        («--tabla» enseña además cuántos salen)
const { ratosDePie, posturaEn, tipoDePie, tocaSerie, POSTURA, SERIE } = require('./postura.js');
const { metasVolantes } = require('./metas.js');
const { sesionADoc, docATexto, leerSesion } = require('./archivo.js');
const { montarSesionMusical } = require('./guion.js');
const { generarSesion, resistencia } = require('./sesion.js');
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

// En cualquier punto en el que la app pida ponerse de pie tiene que haber resistencia que aguante el peso.
for (let e = 40; e <= 100; e++) for (let r = 40; r <= 120; r++) if (tipoDePie(e, r)) mal(resistencia(e, r).v >= 65, `de pie con poca resistencia: ${e} % a ${r} RPM`);

const tabla = {}, series = {}, variantes = new Set();
for (const [tipo, generar] of [['generada', op => generarSesionMusical(op, C)], ['propia', op => generarSesion(biblioteca, op)]])
    for (const minutos of [20, 30, 45, 60]) for (const intensidad of [1, 2.5, 4, 5]) for (const recuperacion of [0, 1, 2]) for (const terreno of ['llano', 'mixto', 'escalada']) for (const semilla of [1, 2, 3]) {
        // Con las dos primeras semillas se pide serie; con la tercera, solo ratos sueltos.
        const op = { minutos, intensidad, recuperacion, terreno, semilla, pedaladas: 8, dePie: semilla < 3 ? 'serie' : 'ratos' }, x = generar(op), r = ratosDePie(x), id = { tipo, ...op };
        casos++;
        const suma = r.reduce((a, b) => a + b.dur, 0);
        mal(JSON.stringify(r) === JSON.stringify(ratosDePie(x)), 'no salen siempre los mismos', id);
        const serie = r.filter(b => b.serie), sueltos = r.filter(b => !b.serie);
        mal(sueltos.length + (serie.length ? 1 : 0) <= x.dur / POSTURA.cada, `${r.length} ratos`, id);
        // La serie: solo si se pide y la sesión da para ella, con tandas iguales, la misma carga y sin meterse en una meta.
        mal(!serie.length || tocaSerie(op), 'serie donde no toca', id);
        if (tipo === 'generada') mal(!!serie.length === tocaSerie(op), 'la música generada tiene que traer su serie', id);
        if (tocaSerie(op)) (series[`${tipo} ${minutos} ${intensidad} ${terreno}`] ??= []).push(+!!serie.length);
        if (serie.length) {
            const a = serie[0], z = serie[serie.length - 1], pausa = serie[1].t - a.t - a.dur, c = x.canciones[a.cancion];
            variantes.add(`${serie.length} × ${Math.round(a.dur)}/${Math.round(pausa)}`);
            mal(serie.length >= SERIE.veces[0] && serie.length <= SERIE.veces[1], `${serie.length} tandas`, id);
            serie.forEach((b, i) => {
                mal(b.serie.n === i + 1 && b.serie.de === serie.length && b.cancion === a.cancion, 'tandas mal contadas', id);
                mal(Math.abs(b.dur - a.dur) < 1 && b.dur >= SERIE.tanda[0] - 0.5 && b.dur <= SERIE.tanda[1] + 0.5, `tanda de ${b.dur.toFixed(1)} s`, id);
                if (i) { const p = b.t - serie[i - 1].t - serie[i - 1].dur; mal(Math.abs(p - pausa) < 1 && p >= SERIE.tanda[0] - 0.5 && p <= SERIE.tanda[1] + 0.5, `sentado ${p.toFixed(1)} s`, id); }
            });
            const es = c.tramos.filter(y => y.b > a.a + 0.1 && y.a < z.b - 0.1);
            mal(es.every(y => tipoDePie(y.esfuerzo, y.rpm ? Math.max(...y.rpm) : cadencia(c) * c.tempo)), 'la carga baja a mitad de la serie', id);
            mal(metasVolantes(x).every(m => m.t <= a.t || m.t >= z.t + z.dur - 1), 'una meta dentro de la serie', id);
            mal(a.t > x.dur * 0.25 && z.t + z.dur < x.dur * 0.75, 'serie lejos de la mitad', id);
            mal(sueltos.every(b => b.t + b.dur <= a.t - SERIE.libre + 1 || b.t >= z.t + z.dur + SERIE.libre - 1), 'sin aire junto a la serie', id);
            const antes = posturaEn(r, a.t - 14), uno = posturaEn(r, a.t + 5), fin1 = posturaEn(r, a.t + a.dur - 2), medio = posturaEn(r, a.t + a.dur + 5), casi = posturaEn(r, serie[1].t - 2), luego = posturaEn(r, z.t + z.dur + 1);
            mal(antes.aviso && !antes.ya && !antes.serie.dentro && uno.pie && !uno.aviso && uno.serie.dentro && fin1.pie && fin1.ya && !medio.pie && !medio.aviso && !medio.soltar && medio.serie.dentro && casi.ya && casi.serie.n === 2 && !luego.pie && luego.soltar && !luego.serie, 'los avisos de la serie no van en orden', id);
            // Guardada y abierta otra vez, la serie es la misma.
            if (tipo === 'generada' && semilla === 1) { const d = leerSesion(docATexto(sesionADoc(x)), C); mal(JSON.stringify(ratosDePie(montarSesionMusical(d.ajustes, d.piezas, C), d.ajustes.serie)) === JSON.stringify(r), 'cambia al guardarla', id); }
        }
        mal(suma <= x.dur * POSTURA.parte + 0.01, `${Math.round(100 * suma / x.dur)} % de pie`, id);
        r.forEach((b, i) => {
            const c = x.canciones[b.cancion];
            mal(b.serie || b.dur >= POSTURA.min && b.dur <= POSTURA[b.tipo].max + 1, `rato de ${b.dur.toFixed(1)} s`, id);
            mal(b.t >= x.dur * 0.19 || b.t >= POSTURA.calentar, 'de pie calentando', id);
            mal(b.t + b.dur < x.dur - 60, 'de pie al acabar', id);
            mal(b.a >= c.entrada && b.b <= c.salida, 'se sale de su canción', id);
            if (i && !b.serie) mal(b.t - r[i - 1].t - r[i - 1].dur >= POSTURA.sentado - 1, 'poco descanso', id);
            for (const y of c.tramos) if (y.b > b.a + 0.1 && y.a < b.b - 0.1) mal(tipoDePie(y.esfuerzo, y.rpm ? Math.max(...y.rpm) : cadencia(c) * c.tempo) === b.tipo, `de pie en un tramo de ${y.esfuerzo} %`, id);
            for (const y of c.tramos) if (y.b > b.a + 0.1 && y.a < b.b - 0.1) mal((y.rpm ? Math.max(...y.rpm) : cadencia(c) * c.tempo) < 85.5, 'de pie a más de 85 RPM', id);
            if (b.serie) return;
            const lejos = posturaEn(r, b.t - 16), pronto = posturaEn(r, b.t - 14), antes = posturaEn(r, b.t - 3), dentro = posturaEn(r, b.t + 10), casi = posturaEn(r, b.t + b.dur - 3), luego = posturaEn(r, b.t + b.dur + 0.01);
            mal(!lejos.pie && !lejos.aviso && !pronto.pie && pronto.aviso && !pronto.ya && !antes.pie && antes.aviso && antes.ya && dentro.pie && !dentro.aviso && casi.pie && casi.aviso && !luego.pie && luego.soltar && !pronto.soltar && !dentro.soltar, 'los avisos no van en orden', id);
        });
        // En el 3D, los arcos caen dentro del camino y en pedaladas enteras.
        const v = trazarViaje(x, r);
        mal(v.dePie.length === r.length && v.dePie.every(d => Number.isInteger(d.ini) && Number.isInteger(d.fin) && d.fin - d.ini >= 16 && d.fin < v.total), 'arcos fuera de sitio', id);
        mal(v.dePie.every(d => v.esfuerzo[d.ini] >= 75 && v.esfuerzo[d.fin - 1] >= 75), 'arco en un tramo suave', id);
        if (minutos === 45) (tabla[`${tipo} ${terreno} ${intensidad}`] ??= []).push([r.length, r.filter(b => b.tipo === 'sprint').length, 100 * suma / x.dur, suma / (r.length || 1)]);
    }
mal(posturaEn([], 10).resta === null && !posturaEn([], 10).pie, 'sin ratos tiene que ir sentado');
if (process.argv.includes('--tabla')) for (const [k, v] of Object.entries(tabla)) { const m = i => v.reduce((a, b) => a + b[i], 0) / v.length; console.log(k.padEnd(24), `${m(0).toFixed(1)} ratos (${Math.min(...v.map(b => b[0]))}-${Math.max(...v.map(b => b[0]))}), ${m(1).toFixed(1)} sprints, ${m(2).toFixed(0)} % de pie, ${m(3).toFixed(0)} s cada uno`); }
if (process.argv.includes('--tabla')) for (const [k, v] of Object.entries(series)) console.log(`Serie, ${k}`.padEnd(24), `en ${v.reduce((a, b) => a + b, 0)} de ${v.length} sesiones`);
mal(variantes.size >= 20, `solo ${variantes.size} series distintas`);
console.log(`${variantes.size} series distintas`);
console.log(`${casos} sesiones, ${fallos} fallos`);
process.exit(fallos ? 1 : 0);
