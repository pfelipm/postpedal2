// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba qué dice la voz y cuándo, en sesiones de los dos tipos, y que el robot suena afinado:
//   node pruebas-voz.js        («--tabla» enseña cuánto habla; «--ejemplo», el guion de una sesión)
const { guionDeVoz, frasesDe, crearRobot, notasDeVoz, ACORDE_FIJO, VOZ, SR_VOZ } = require('./voz.js');
const { VOCES } = require('./voces.js');
const { ratosDePie, relojDe, POSTURA } = require('./postura.js');
const { metasVolantes } = require('./metas.js');
const { generarSesion } = require('./sesion.js');
const { generarSesionMusical } = require('./guion.js');
const C = require('./compositor.js').crearCompositor();

let s = 11, casos = 0, fallos = 0;
const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
const mal = (ok, texto, op) => { if (!ok) { fallos++; if (fallos < 15) console.log('FALLO', texto, JSON.stringify(op)); } };
const biblioteca = Array.from({ length: 30 }, (_, i) => {
    const dur = 190 + Math.floor(azar() * 130), bpm = 62 + azar() * 125, partes = Array.from({ length: 6 }, azar);
    const curva = Array.from({ length: dur }, (_, k) => limitar(partes[Math.floor(k / dur * 6)] + (azar() - 0.5) * 0.1, 0, 1));
    return { nombre: 'c' + i, id: 'c' + i, dur, bpm, estable: 1, tempo: 1, golpes: Array.from({ length: Math.floor(dur * bpm / 60) }, (_, k) => 0.3 + k * 60 / bpm), energia: { curva, inicio: 0, fin: dur - 1, nivel: -14, viveza: -20 } };
});

// Las dos voces saben decir lo mismo, aunque una tenga más versiones, y cada frase cabe en su sitio del audio sin tocar a la siguiente.
const mudo = k => k.replace(/\d$/, ''), claves = Object.keys(VOCES).flatMap(q => Object.keys(VOCES[q].frases).map(k => `${q} ${k}`)), tipos = q => [...new Set(Object.keys(VOCES[q].frases).map(mudo))].sort().join();
mal(tipos('femenina') === tipos('masculina'), 'a una voz le faltan frases');
for (const q of Object.keys(VOCES)) Object.entries(VOCES[q].frases).forEach(([k, [a, d]], i, l) => mal(d > 0.15 && d < 5 && (!l[i + 1] || a + d + 0.15 <= l[i + 1][1][0]), `frase ${k} mal cortada en ${q}`));

const cuanto = {}, falta = { meta: [0, 0], mitad: [0, 0], final: [0, 0], calma: [0, 0], fin: [0, 0], inicio: [0, 0], carga: [0, 0] }, usadas = new Set();
for (const [tipo, generar] of [['generada', op => generarSesionMusical(op, C)], ['propia', op => generarSesion(biblioteca, op)]])
    for (const minutos of [20, 30, 45, 60]) for (const intensidad of [1, 2.5, 4, 5]) for (const recuperacion of [0, 1, 2]) for (const terreno of ['llano', 'mixto', 'escalada']) for (const dePie of ['nunca', 'ratos', 'serie']) {
        const op = { minutos, intensidad, recuperacion, terreno, semilla: 1 + casos % 7, pedaladas: 8, dePie }, x = generar(op), ratos = dePie === 'nunca' ? [] : ratosDePie(x), metas = metasVolantes(x);
        for (const modo of ['justo', 'todo']) for (const q of ['femenina', 'masculina', 'robot']) {
            const g = guionDeVoz(x, ratos, metas, modo, frasesDe(q)), id = { tipo, modo, q, ...op };
            if (q === 'femenina') casos++;
            mal(JSON.stringify(g) === JSON.stringify(guionDeVoz(x, ratos, metas, modo, frasesDe(q))), 'no sale siempre igual', id);
            g.forEach((e, i) => {
                usadas.add(`${q} ${e.clave}`);
                mal(frasesDe(q)[e.clave], `${q} no sabe decir ${e.clave}`, id);
                const sig = g[i + 1];
                mal(e.t >= 1 && e.t + e.dur <= x.dur, `${e.clave} fuera de la sesión`, id);
                if (sig) mal(sig.t - e.t - e.dur >= (e.grupo === 'cuenta' && sig.grupo === 'cuenta' ? 0 : 0.35), `${e.clave} pisa a ${sig.clave} (${(sig.t - e.t - e.dur).toFixed(2)} s)`, id);
            });
            // Cada rato de pie: entrada, tres, dos, uno y arriba, a golpe de pedal, y luego sentarse.
            const cuentas = g.filter(e => e.grupo === 'cuenta');
            mal(cuentas.length === ratos.length * 5 && g.filter(e => mudo(e.clave) === 'sienta').length === ratos.length, 'cuentas de más o de menos', id);
            ratos.forEach((r, i) => {
                const suyas = cuentas.slice(i * 5, i * 5 + 5), { pedal } = relojDe(x.canciones[r.cancion]), c = x.canciones[r.cancion], paso = suyas.slice(1).map(e => pedal(c.entrada + (e.t - c.t0) * c.tempo));
                mal(suyas.slice(1).map(e => mudo(e.clave)).join() === 'tres,dos,uno,arriba' && paso.every((p, k) => !k || Math.abs(p - paso[k - 1] - 1) < 0.02), 'la cuenta no va a golpe de pedal', id);
                mal(Math.abs(suyas[4].t - r.t) < 0.6, `«arriba» a ${(suyas[4].t - r.t).toFixed(2)} s`, id);
                const v = mudo(suyas[0].clave), se = r.serie;
                mal(v === (!se || se.n === 1 ? 'prepara' : se.n === se.de ? 'ultima' : { 2: 'segunda', 3: 'tercera', 4: 'cuarta', 5: 'quinta' }[se.n]), `dice ${v}`, { ...id, se });
                if (!se || se.n === 1) { falta.carga[1]++; falta.carga[0] += g.some(e => ['carga', 'serie'].includes(mudo(e.clave)) && r.t - e.t > 5 && r.t - e.t < POSTURA.levantarse + 3); }
            });
            // Dentro de la serie la carga no se toca.
            const serie = ratos.filter(r => r.serie);
            if (serie.length) { const a = serie[0].t, z = serie[serie.length - 1]; mal(!g.some(e => e.t > a && e.t < z.t + z.dur && ['baja', 'finserie', 'suave', 'carga', 'aprieta', 'lento'].includes(mudo(e.clave))), 'manda tocar la carga en la serie', id); }
            mal(dePie !== 'nunca' || !g.some(e => ['prepara', 'tres', 'sienta', 'carga', 'baja', 'animo', 'aguanta'].includes(mudo(e.clave))), 'habla de levantarse sin tocar', id);
            for (const m of metas) { falta.meta[1]++; falta.meta[0] += g.some(e => mudo(e.clave) === 'meta' && e.t >= m.t && e.t < m.t + 6); }
            // Tras la calma no se vuelve a apretar, y el gran final va antes y es de verdad lo más duro que queda.
            const calma = g.find(e => mudo(e.clave) === 'calma'), final = g.find(e => mudo(e.clave) === 'final');
            if (calma) mal(x.tramos.every(y => y.t + y.dur <= calma.t + 1 || y.esfuerzo <= VOZ.calma) && !g.some(e => e.t > calma.t && !['calma', 'fin'].includes(mudo(e.clave))), 'pide algo más después de la calma', id);
            if (final) mal((!calma || final.t < calma.t) && final.t > x.dur / 2 && !x.tramos.some(y => y.t > final.t + 60 && y.esfuerzo > Math.max(...x.tramos.filter(z => z.t < final.t + 25 && z.t + z.dur > final.t).map(z => z.esfuerzo)) + 3), 'el gran final no es lo último duro', id);
            for (const k of ['mitad', 'final', 'calma', 'fin', 'inicio']) { falta[k][1]++; falta[k][0] += g.some(e => mudo(e.clave) === k); }
            const k = `${tipo} ${modo} ${minutos} min`, o = cuanto[k] ??= { n: 0, voz: 0, ordenes: 0 };
            o.n++; o.voz += g.reduce((a, e) => a + e.dur, 0) / x.dur; o.ordenes += g.filter(e => !['tres', 'dos', 'uno', 'arriba'].includes(mudo(e.clave))).length / (x.dur / 60);
            mal(g.reduce((a, e) => a + e.dur, 0) / x.dur < (modo === 'justo' ? 0.1 : 0.15), 'habla demasiado', id);
        }
    }
for (const [k, [si, de]] of Object.entries(falta)) mal(si >= de * 0.93, `«${k}» solo sale ${si} de ${de} veces`);
mal(claves.every(k => usadas.has(k)), 'frases que no se usan nunca: ' + claves.filter(k => !usadas.has(k)).join(', '));

// El robot: con una voz de mentira (un zumbido a 118 Hz), lo que sale tiene que estar en las notas del acorde y no en las suyas.
(async () => {
    const x = Float32Array.from({ length: SR_VOZ }, (_, i) => { let y = 0; for (let k = 1; k < 20; k++) y += Math.sin(2 * Math.PI * 118 * k * i / SR_VOZ) / k; return y * 0.15; });
    const notas = notasDeVoz('carga1', ACORDE_FIJO), y = await crearRobot()(x, () => notas), n = 8192, ini = 6000, energia = z => {
        let dentro = 0, todo = 0;
        for (let f = 130; f < 700; f += 1.5) {
            let a = 0, b = 0;
            for (let i = 0; i < n; i++) { const v = z[ini + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); a += v * Math.cos(2 * Math.PI * f * i / SR_VOZ); b += v * Math.sin(2 * Math.PI * f * i / SR_VOZ); }
            const e = a * a + b * b; todo += e;
            if (notas.some(m => { const h = 440 * 2 ** ((m - 69) / 12), k = Math.round(f / h); return k > 0 && k < 8 && Math.abs(f - k * h) < 6; })) dentro += e;
        }
        return dentro / todo;
    };
    const antes = energia(x), luego = energia(y), rms = z => Math.sqrt(z.reduce((a, v) => a + v * v, 0) / z.length);
    mal(y.length === x.length && y.every(v => Math.abs(v) <= 1), 'el robot satura o cambia la duración');
    mal(luego > 0.8 && luego > antes + 0.3, `robot desafinado: ${antes.toFixed(2)} → ${luego.toFixed(2)}`);
    mal(Math.abs(20 * Math.log10(rms(y) / rms(x))) < 2, 'el robot cambia de volumen');
    if (process.argv.includes('--tabla')) for (const [k, o] of Object.entries(cuanto)) console.log(k.padEnd(24), `habla el ${(100 * o.voz / o.n).toFixed(1)} % del tiempo, ${(o.ordenes / o.n).toFixed(1)} frases por minuto`);
    if (process.argv.includes('--tabla')) console.log(Object.entries(falta).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(', '), `| robot afinado: ${antes.toFixed(2)} → ${luego.toFixed(2)}`);
    if (process.argv.includes('--ejemplo')) {
        const op = { minutos: 45, intensidad: 4, recuperacion: 1, terreno: 'mixto', semilla: 1, pedaladas: 8, dePie: 'serie' }, z = generarSesionMusical(op, C);
        for (const e of guionDeVoz(z, ratosDePie(z), metasVolantes(z), 'justo', VOCES.femenina.frases)) console.log(`${Math.floor(e.t / 60)}:${(e.t % 60).toFixed(1).padStart(4, '0')} ${e.clave}`);
    }
    console.log(`${casos} guiones, ${fallos} fallos`);
    process.exit(fallos ? 1 : 0);
})();
