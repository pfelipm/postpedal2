// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba el resumen de lo pedaleado y la lectura de carátulas, con archivos inventados de cada formato:
//   node pruebas-resumen.js
const { crearCuaderno, resumirPedaleo } = require('./resumen.js');
const { leerEtiquetas } = require('./caratula.js');
const { generarSesion } = require('./sesion.js');
const { generarSesionMusical } = require('./guion.js');
const { cadencia } = require('./mezclador.js');
const C = require('./compositor.js').crearCompositor();

let fallos = 0, casos = 0, s = 9;
const mal = (ok, texto) => { casos++; if (!ok) { fallos++; if (fallos < 20) console.log('FALLO', texto); } };
const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;

// --- Resumen ---

const bib = Array.from({ length: 12 }, (_, i) => {
    const dur = 170 + azar() * 160, bpm = 62 + azar() * 125, partes = Array.from({ length: 6 }, azar);
    return {
        id: 'i' + i, nombre: 'c' + i, dur, bpm, estable: 1, tempo: 1, golpes: Array.from({ length: Math.floor(dur * bpm / 60) }, (_, k) => 0.3 + k * 60 / bpm),
        energia: { curva: Array.from({ length: Math.floor(dur) }, (_, k) => partes[Math.floor(k / dur * 6)]), inicio: 0, fin: dur - 1, nivel: -14, viveza: -30 + azar() * 15 }
    };
});
// Hace sonar las canciones como el reproductor: avisa cada «paso» segundos y cada una suena los segundos que diga «cuanto».
function sonar(sesion, cuanto, paso = 0.5) {
    const q = crearCuaderno();
    for (const [i, c] of sesion.canciones.entries()) {
        const fin = Math.min(c.salida, c.entrada + cuanto(i) * c.tempo);
        for (let t = c.entrada + 0.2; t < fin; t += paso * c.tempo) q.anotar(c, t);
        if (cuanto(i) > 0) q.anotar(c, fin);
    }
    return resumirPedaleo(sesion.op, q.leer());
}
for (const minutos of [20, 45]) for (const intensidad of [1, 4]) for (let semilla = 1; semilla <= 6; semilla++) {
    const op = { minutos, intensidad, recuperacion: 1, terreno: 'mixto', semilla, pedaladas: 8 }, id = JSON.stringify(op);
    for (const x of [generarSesion(bib, { ...op, fijas: { final: 'i3' } }), generarSesionMusical(op, C)]) {
        const todo = sonar(x, () => 1e9), pulsos = x.tramos.reduce((a, t) => a + t.rpm * t.dur / 60, 0);
        mal(Math.abs(todo.dur - x.dur) < 0.1 && todo.media === x.media && todo.zonas.every((z, i) => Math.abs(z - x.zonas[i]) < 0.1), `completa, no coincide con la sesión ${id}`);
        mal(Math.abs(todo.pedaladas / pulsos - 1) < 0.01, `pedaladas ${todo.pedaladas} por ${pulsos} ${id}`);
        mal(!!todo.generada === !!x.generada && todo.canciones.map(c => c.puesto).join() === x.canciones.map(c => c.puesto).join(), `pierde datos ${id}`);
        // Pantalla apagada: los avisos llegan muy de tarde en tarde.
        mal(Math.abs(sonar(x, () => 1e9, 20).dur - x.dur) < 0.1, `depende de cada cuánto se avisa ${id}`);
        // A medias: la primera entera, la segunda saltada al minuto, la tercera casi sin sonar y nada más.
        const medias = sonar(x, i => [1e9, 60, 3][i] ?? 0), c0 = x.canciones[0], esperado = (c0.salida - c0.entrada) / c0.tempo + 60;
        mal(medias.canciones.length === 2 && Math.abs(medias.dur - esperado) < 1, `a medias dura ${medias.dur} y no ${esperado} ${id}`);
        mal(Math.abs(medias.zonas.reduce((a, b) => a + b) - medias.dur) < 0.1 && medias.tramos.every(t => t.dur > 0 && t.t >= 0), `a medias, zonas mal sumadas ${id}`);
        mal(medias.canciones.every(c => c.tramos[0].a === c.entrada && c.tramos.at(-1).b === c.salida), `a medias, tramos sueltos ${id}`);
    }
}
mal(resumirPedaleo({}, []) === null && sonar(generarSesion(bib, { minutos: 20, intensidad: 1, recuperacion: 1, terreno: 'llano', semilla: 1, pedaladas: 8 }), () => 2) === null, 'resume una sesión sin nada');
{
    const c = { ...generarSesion(bib, { minutos: 20, intensidad: 1, recuperacion: 1, terreno: 'llano', semilla: 1, pedaladas: 8 }).canciones[0] }, q = crearCuaderno();
    q.anotar(c, c.entrada); q.anotar(c, c.entrada + 90); c.salida = c.entrada + 93;      // «Siguiente»: la salida se adelanta
    q.anotar(c, c.entrada + 92.5); q.anotar(c, c.entrada + 97);
    const r = resumirPedaleo({}, q.leer());
    mal(Math.abs(r.dur * c.tempo - 93) < 0.01 && Math.abs(r.pedaladas - 93 / 60 * cadencia(c)) < 0.01, 'cuenta mal una canción saltada');
}

// --- Etiquetas ---

const u8 = (...x) => Buffer.concat(x.map(v => typeof v === 'string' ? Buffer.from(v, 'latin1') : Buffer.from(v)));
const be = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255], le = n => be(n).reverse(), sg = n => [n >>> 21 & 127, n >>> 14 & 127, n >>> 7 & 127, n & 127];
const jpg = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, ...Array.from({ length: 300 }, (_, i) => i % 7 ? i % 256 : 0), 0xFF, 0, 0xFF, 0xD9]), png = u8([0x89], 'PNG', Array(200).fill(5));
const utf16 = (t, grande) => { const b = Buffer.from(t, 'utf16le'); return grande ? u8([0xFE, 0xFF], b.swap16()) : u8([0xFF, 0xFE], b); };
const desinc = b => { const r = []; b.forEach((x, i) => { r.push(x); if (x === 0xFF && (b[i + 1] >= 0xE0 || !b[i + 1])) r.push(0); }); return Buffer.from(r); };
const id3 = (v, marcas, cuerpo) => u8('ID3', [v, 0, marcas], sg(cuerpo.length + 50), cuerpo, Array(50).fill(0), [0xFF, 0xFB, 0x90, 0], Array(500).fill(1));
const m2 = (id, d) => u8(id, be(d.length).slice(1), d), m3 = (id, d, f = 0) => u8(id, be(d.length), [0, f], d), m4 = (id, d, f = 0) => u8(id, sg(d.length), [0, f], d);
const caja = (t, ...d) => { const x = u8(...d); return u8(be(x.length + 8), t, x); }, dato = d => caja('data', be(1), be(0), d);
const ilst = caja('ilst', caja('\xA9nam', dato(Buffer.from('Canción ñ'))), caja('\xA9ART', dato(Buffer.from('Grupo €'))), caja('covr', dato(png), dato(jpg)));
const hdlr = caja('hdlr', Array(24).fill(0)), pista = caja('trak', Array(90).fill(3));
const bloque = (tipo, d, fin) => u8([tipo | (fin ? 128 : 0)], be(d.length).slice(1), d), nota = t => { const b = Buffer.from(t); return u8(le(b.length), b); };
const foto = (tipo, d) => u8(be(tipo), be(9), 'image/png', be(3), 'abc', be(1), be(1), be(24), be(0), be(d.length), d);
const flac = u8('fLaC', bloque(0, Array(34).fill(0)), bloque(4, u8(nota('lib'), le(3), nota('ALBUM=x'), nota('title=Canción ñ'), nota('ARTIST=Grupo €'))), bloque(6, foto(4, png)), bloque(6, foto(3, jpg)), bloque(1, Array(80).fill(0), true), Array(300).fill(7));
const tapas = u8([0], 'image/png\0', [4], 'atrás\0', png), frente = u8([0], 'image/jpeg\0', [3], '\0', jpg);
const archivos = {
    'ID3 2.2': id3(2, 0, u8(m2('TT2', u8([1], utf16('Canción ñ'))), m2('TP1', u8([1], utf16('Grupo €', true))), m2('PIC', u8([0], 'JPG', [3], 'x\0', jpg)))),
    'ID3 2.3': id3(3, 0, u8(m3('TIT2', u8([1], utf16('Canción ñ'), [0, 0])), m3('TPE1', u8([0], 'Grupo \x80\0')), m3('APIC', tapas), m3('APIC', frente))),
    'ID3 2.3 desincronizado': id3(3, 0x80, desinc(u8(m3('TIT2', u8([1], utf16('Canción ñ'))), m3('TPE1', u8([0], 'Grupo \x80')), m3('APIC', u8([1], 'image/jpeg\0', [3], utf16('ta'), [0, 0], jpg))))),
    'ID3 2.4': id3(4, 0, u8(m4('TIT2', u8([3], Buffer.from('Canción ñ'))), m4('TPE1', u8([3], Buffer.from('Grupo €'))), m4('TALB', u8([3], 'cifrado'), 4), m4('APIC', u8(sg(frente.length), desinc(frente)), 3))),
    'ID3 2.4 con cabecera extra y tamaños de iTunes': id3(4, 0x40, u8(sg(6), [1, 0], m4('TIT2', u8([3], Buffer.from('Canción ñ'))), m4('TPE1', u8([3], Buffer.from('Grupo €'))), m3('APIC', frente))),
    'FLAC': flac, 'FLAC con ID3 delante': u8('ID3', [3, 0, 0], sg(20), Array(20).fill(0), flac),
    'M4A': u8(caja('ftyp', 'M4A '), caja('moov', pista, caja('udta', caja('meta', be(0), hdlr, ilst))), caja('mdat', Array(900).fill(2))),
    'M4A con el índice al final': u8(caja('ftyp', 'M4A '), [0, 0, 0, 1], 'mdat', be(0), be(916), Array(900).fill(2), caja('moov', pista, caja('udta', caja('meta', hdlr, ilst))))
};
(async () => {
    const abrir = b => leerEtiquetas(new Blob([b])), datos = async r => r.imagen && Buffer.from(await r.imagen.arrayBuffer());
    for (const [que, b] of Object.entries(archivos)) {
        const r = await abrir(b), espera = que.startsWith('M4A') ? png : jpg;
        mal(r.titulo === 'Canción ñ' && r.artista === 'Grupo €', `${que}: «${r.titulo}» de «${r.artista}»`);
        mal((await datos(r))?.equals(espera), `${que}: carátula distinta`);
        // Cortado o con bytes cambiados: nunca un error, y la imagen, si la hay, de un tipo conocido.
        const t0 = performance.now();
        for (let k = 0; k < 150; k++) {
            const x = Buffer.from(k % 3 ? b : b.subarray(0, Math.floor(azar() * b.length)));
            if (k % 3) for (let j = 0; j < 1 + k % 9; j++) x[Math.floor(azar() * x.length)] = Math.floor(azar() * 256);
            try { const y = await abrir(x); mal(typeof y.titulo === 'string' && typeof y.artista === 'string' && (!y.imagen || /^image\/(jpeg|png|gif|webp)$/.test(y.imagen.type)), `${que}: estropeado, devuelve algo raro`); } catch (e) { mal(false, `${que}: estropeado, da error ${e.message}`); }
        }
        mal(performance.now() - t0 < 5000, `${que}: estropeado, tarda demasiado`);
    }
    for (const b of ['', 'hola', u8('RIFF', be(9), 'WAVE'), u8('OggS', Array(90).fill(0)), id3(3, 0, m3('APIC', u8([0], 'image/svg+xml\0', [3], '\0', '<svg onload=alert(1)>')))]) {
        const r = await abrir(b);
        mal(!r.titulo && !r.artista && !r.imagen, 'encuentra etiquetas donde no hay');
    }
    console.log(`${casos} comprobaciones, ${fallos} fallos`);
    process.exit(fallos ? 1 : 0);
})();
