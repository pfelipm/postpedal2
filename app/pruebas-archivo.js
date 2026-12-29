// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba que las sesiones se guardan y se recuperan iguales, y que un archivo estropeado no pasa:
//   node pruebas-archivo.js
const { sesionADoc, docATexto, leerSesion, emparejar, rehacerSesion, carpetaEnMovil } = require('./archivo.js');
const { generarSesion } = require('./sesion.js');
const { generarSesionMusical, montarSesionMusical } = require('./guion.js');
const C = require('./compositor.js').crearCompositor();

let fallos = 0, casos = 0;
const mal = (ok, texto) => { if (!ok) { fallos++; if (fallos < 25) console.log('FALLO', texto); } };
const pasar = s => leerSesion(docATexto(sesionADoc(s)), C);
const copia = x => JSON.parse(JSON.stringify(x));

for (const [ua, si] of [
    ['(Linux; Android 10; K) Chrome/143.0.0.0 Mobile', true], ['(Linux; Android 10; K) Chrome/131.0.0.0 Mobile', false],
    ['(Android 15; Mobile; rv:145.0) Firefox/145.0', true], ['(Android 15; Mobile; rv:140.0) Firefox/140.0', false],
    ['(iPhone; CPU iPhone OS 18_6 like Mac OS X)', true], ['(iPhone; CPU iPhone OS 17_5 like Mac OS X)', false],
    ['(Macintosh; Intel Mac OS X 10_15_7) Version/26.0 Safari', true], ['(Macintosh; Intel Mac OS X 10_15_7) Version/17.4 Safari', false]
]) mal(carpetaEnMovil(ua) === si, `elegir carpeta: ${ua}`);

let s = 5;
const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
const EXT = ['.flac', '.m4a', '.mp3'];
const bib = Array.from({ length: 16 }, (_, i) => {
    const dur = 170 + azar() * 160, bpm = 62 + azar() * 125, nombre = `Canción ñ ${i}`;
    const partes = Array.from({ length: 6 }, azar);
    return {
        id: `${nombre}${EXT[i % 3]}|${1e6 + i * 977}`, nombre, dur, bpm, estable: 1, tempo: 1, corregida: i % 5 === 0, golpes: Array.from({ length: Math.floor(dur * bpm / 60) }, (_, k) => 0.3 + k * 60 / bpm),
        energia: { curva: Array.from({ length: Math.floor(dur) }, (_, k) => Math.min(1, Math.max(0, partes[Math.floor(k / dur * 6)] + (azar() - 0.5) * 0.1))), inicio: 0, fin: dur - 1, nivel: -14, viveza: -30 + azar() * 15 }
    };
});

for (const minutos of [20, 30, 45, 60]) for (const intensidad of [1, 2.5, 4, 5]) for (const recuperacion of [0, 1, 2]) for (const terreno of ['llano', 'mixto', 'escalada']) {
    const op = { minutos, intensidad, recuperacion, terreno, semilla: 1 + casos % 50, pedaladas: 8 }, id = JSON.stringify(op);
    casos++;
    // Generada: idéntica hasta el último decimal.
    const g = generarSesionMusical(op, C), dg = pasar(g);
    mal(JSON.stringify(montarSesionMusical(dg.ajustes, dg.piezas, C)) === JSON.stringify(g), `la generada no vuelve igual ${id}`);
    // Propia: mismas canciones, puntos y esfuerzos, con la biblioteca en otro orden y con canciones de más.
    const p = generarSesion(bib.slice(0, 13), op), dp = pasar(p), otra = [...bib].reverse(), r = rehacerSesion(dp, emparejar(dp, otra));
    mal(r.canciones.map(c => c.id).join() === p.canciones.map(c => c.id).join(), `otras canciones ${id}`);
    mal(Math.abs(r.dur - p.dur) < 0.05 && r.media === p.media && r.tramos.length === p.tramos.length, `cambia el perfil ${id}`);
    mal(r.tramos.every((t, i) => { const u = p.tramos[i]; return t.esfuerzo === u.esfuerzo && t.rpm === u.rpm && Math.abs(t.t - u.t) < 0.05; }), `cambia algún tramo ${id}`);
    mal(docATexto({ ...sesionADoc(r), creada: '' }) === docATexto({ ...dp, creada: '' }), `guardarla otra vez da otro archivo ${id}`);
    // Sin algunas canciones, el resto sigue cuadrando.
    if (p.canciones.length > 2) {
        const sin = emparejar(dp, bib.filter(c => c.id !== p.canciones[0].id && c.id !== p.canciones.at(-1).id)), q = rehacerSesion(dp, sin);
        mal(sin.filter(x => !x).length === 2 && !sin[0] && !sin.at(-1), `no detecta las que faltan ${id}`);
        mal(q.canciones.length === p.canciones.length - 2 && q.tramos[0].t === 0 && Math.abs(q.tramos.reduce((a, t) => a + t.dur, 0) - q.dur) < 0.05, `mal montada sin las que faltan ${id}`);
    }
}

// Reconocer canciones: renombradas, en otro formato, con tildes descompuestas o con otra duración.
const op = { minutos: 30, intensidad: 4, recuperacion: 1, terreno: 'mixto', semilla: 3, pedaladas: 8 }, base = generarSesion(bib, op), doc = pasar(base);
const con = f => emparejar(doc, bib.map(c => ({ ...c, ...f(c) })));
const partir = c => [c.id.slice(0, c.id.lastIndexOf('|')), c.id.slice(c.id.lastIndexOf('|') + 1)];
mal(con(c => ({ id: `renombrada|${partir(c)[1]}` })).every(x => x && x.exacta), 'no reconoce una canción renombrada');
mal(con(c => ({ id: `${partir(c)[0].replace(/\.\w+$/, '.ogg').toUpperCase().normalize('NFD')}|77`, dur: c.dur + 0.4 })).every(x => x && !x.exacta), 'no reconoce otro formato');
mal(con(c => ({ id: `${partir(c)[0]}|77`, dur: c.dur + 30 })).every(x => !x), 'da por buena otra versión');
mal(rehacerSesion(doc, doc.canciones.map(() => null)) === null, 'monta una sesión sin canciones');
const corta = rehacerSesion(doc, con(c => ({ id: `${partir(c)[0]}|77`, dur: c.dur - 1.9 })));
mal(corta.canciones.every(c => c.salida <= c.dur && c.tramos.at(-1).b === c.salida && c.tramos.every(t => t.b > t.a)), 'se sale de una copia algo más corta');

// Pulso corregido: viaja con la sesión, pero no pisa una corrección hecha en este dispositivo.
const j = doc.canciones.findIndex(x => x.pulso);
mal(j >= 0 && doc.canciones.every((x, i) => !!x.pulso === base.canciones[i].corregida), 'guarda pulsos que no tocan');
const limpia = rehacerSesion(doc, con(() => ({ corregida: false, bpm: 100, golpes: [0, 1, 2] }))), propia = rehacerSesion(doc, con(() => ({ corregida: true, bpm: 100, golpes: [0, 1, 2] })));
mal(limpia.canciones[j].corregida && limpia.canciones[j].golpes.length > 50 && Math.abs(limpia.canciones[j].bpm - base.canciones[j].bpm) < 0.001, 'no aplica el pulso corregido');
mal(propia.canciones[j].golpes.length === 3, 'pisa la corrección propia');

// La cadencia elegida viaja con la sesión, también si la otra copia tiene el pulso contado al doble, y la de aquí manda.
const alDoble = generarSesion(bib.map(c => ({ ...c, vueltas: 1 })), op), dv = pasar(alDoble), rv = (f = () => ({})) => rehacerSesion(dv, emparejar(dv, bib.map(c => ({ ...c, ...f(c) }))));
const rpms = s => s.tramos.map(t => t.rpm).join();
mal(rpms(rv()) === rpms(alDoble) && rpms(alDoble) !== rpms(base), 'no recupera la cadencia elegida');
mal(rpms(rv(c => ({ corregida: true, bpm: c.bpm * 2 }))) === rpms(alDoble), 'cambia la cadencia si el pulso está al doble');
mal(rv(() => ({ vueltas: 0.5 })).canciones.every(c => c.vueltas === 0.5), 'pisa la cadencia elegida aquí');
const vieja = copia(sesionADoc(base));
vieja.canciones.forEach(x => delete x.cadencia);
mal(rpms((d => rehacerSesion(d, emparejar(d, bib)))(leerSesion(JSON.stringify(vieja), C))) === rpms(base), 'no abre una sesión sin cadencia');

// Los puestos fijados viajan con la sesión, y una guardada sin ellos se abre igual.
const conPuestos = generarSesion(bib, { ...op, fijas: { abre: bib[3].id, final: bib[7].id, cierra: bib[9].id } }), dpu = pasar(conPuestos), rpu = rehacerSesion(dpu, emparejar(dpu, bib));
const puestos = s => s.canciones.map(c => c.puesto || '-').join();
mal(/^abre,.*,final,cierra$/.test(puestos(rpu)) && puestos(rpu) === puestos(conPuestos) && rpu.media === conPuestos.media, 'no recupera los puestos');
mal(docATexto({ ...sesionADoc(rpu), creada: '' }) === docATexto({ ...dpu, creada: '' }), 'guardar otra vez una sesión con puestos da otro archivo');
mal(!docATexto(sesionADoc(base)).includes('puesto'), 'guarda puestos que no hay');

// Archivos ajenos, estropeados o malintencionados: siempre un aviso claro, nunca una sesión rota.
const rechaza = (texto, que, motivo = /dañado/) => { try { leerSesion(texto, C); mal(false, `acepta ${que}`); } catch (e) { mal(motivo.test(e.message), `${que}: ${e.message}`); } };
const bg = sesionADoc(generarSesionMusical(op, C)), bp = sesionADoc(base), bpu = sesionADoc(conPuestos);
for (const [t, q] of [['', 'un archivo vacío'], ['hola', 'texto'], ['null', 'null'], ['[]', 'una lista'], ['{"a":1}', 'otro JSON']]) rechaza(t, q, /no es una sesión/);
rechaza(JSON.stringify({ ...bg, version: 2 }), 'una versión futura', /más nueva/);
const roto = (b, f, q) => { const d = copia(b); f(d); rechaza(JSON.stringify(d), q); };
roto(bpu, d => d.canciones[0].puesto = 'constructor', 'puesto raro'); roto(bg, d => delete d.ajustes, 'sin ajustes'); roto(bg, d => d.ajustes.terreno = 'constructor', 'terreno raro'); roto(bg, d => d.fuente = 'x', 'fuente rara');
roto(bg, d => d.piezas = [], 'sin piezas'); roto(bg, d => d.piezas[0] = null, 'pieza nula'); roto(bg, d => d.piezas[0].motivo = 99, 'motivo inexistente'); roto(bg, d => d.piezas[0].partes[0].c = 1e9, 'pieza infinita');
roto(bg, d => d.piezas[0].partes[0].bpm = [0, 0], 'tempo cero'); roto(bg, d => d.piezas[0].partes[0].tipo = '__proto__', 'parte rara'); roto(bg, d => d.piezas[0].partes = Array(20).fill({ ...d.piezas[0].partes[0], c: 96 }), 'pieza larguísima');
roto(bp, d => d.canciones[0].tempo = 9, 'tempo 9'); roto(bp, d => d.canciones[0].salida = 1e6, 'salida fuera'); roto(bp, d => d.canciones[0].tramos = [], 'sin tramos'); const m = doc.canciones.findIndex(x => x.tramos.length > 2);
mal(m >= 0, 'falta una canción con varios tramos para probar');
roto(bp, d => d.canciones[m].tramos.reverse(), 'tramos al revés'); roto(bp, d => d.canciones[m].tramos.pop(), 'tramos incompletos'); roto(bp, d => d.canciones[j].pulso.golpes.reverse(), 'pulso al revés'); roto(bp, d => d.canciones[0].archivo = 7, 'nombre numérico');
// Borrar o cambiar cualquier dato suelto: o se rechaza o la sesión que sale se puede montar.
for (const b of [bg, bp, bpu]) for (const quien of [b.piezas || b.canciones, [b.ajustes]]) for (const k of Object.keys(quien[0])) for (const v of [undefined, null, -1, 1e12, 'x', {}, [], [[]]]) {
    const d = copia(b); (quien[0] === b.ajustes ? d.ajustes : (d.piezas || d.canciones)[0])[k] = v;
    let l;
    try { l = leerSesion(JSON.stringify(d), C); } catch (e) { mal(/dañado/.test(e.message), `error interno con ${k}=${JSON.stringify(v)}: ${e.message}`); continue; }
    try { const r = l.piezas ? montarSesionMusical(l.ajustes, l.piezas, C) : rehacerSesion(l, emparejar(l, bib)); mal(r.dur > 0 && r.media > 0, `sesión rota con ${k}`); } catch (e) { mal(false, `no se monta con ${k}=${JSON.stringify(v)}: ${e.message}`); }
}

console.log(`${casos} sesiones de cada tipo, ${fallos} fallos. Tamaño: generada ${(docATexto(bg).length / 1024).toFixed(1)} KB, propia ${(docATexto(bp).length / 1024).toFixed(1)} KB`);
process.exit(fallos ? 1 : 0);
