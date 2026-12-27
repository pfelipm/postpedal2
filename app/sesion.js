// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Generador de sesiones: elige y ordena canciones, y saca los tramos de su propia energía.
// La música manda: la cadencia sale del tempo de cada canción y los cambios de esfuerzo,
// de sus subidas y bajadas. Sin dependencias del navegador, para poder probarlo en Node.

if (typeof module !== 'undefined') Object.assign(globalThis, require('./mezclador.js'));

const ZONAS = [
    { hasta: 59, nombre: 'Zona 1', texto: 'Recuperación', color: '#3b82f6' },
    { hasta: 69, nombre: 'Zona 2', texto: 'Fondo', color: '#22c55e' },
    { hasta: 79, nombre: 'Zona 3', texto: 'Tempo', color: '#eab308' },
    { hasta: 89, nombre: 'Zona 4', texto: 'Umbral', color: '#f97316' },
    { hasta: 200, nombre: 'Zona 5', texto: 'VO₂ máx', color: '#ef4444' }
];
const indiceZona = e => ZONAS.findIndex(z => e <= z.hasta);
const zona = e => ZONAS[indiceZona(e)];

// Resistencia orientativa para un esfuerzo y una cadencia (heurística de PostPedal v1).
function resistencia(esfuerzo, rpm) {
    const v = limitar(Math.round((esfuerzo - rpm * 0.35) / 0.65), 0, 100);
    const texto = v >= 80 ? 'Alta' : v >= 65 ? 'Media alta' : v >= 50 ? 'Media' : v >= 35 ? 'Media baja' : v >= 20 ? 'Baja' : 'Casi libre';
    return { v, texto };
}

const TERRENOS = { llano: [80, 104], mixto: [60, 104], escalada: [60, 74] };
const RETOQUE = 0.06;      // cambio de tempo máximo que aplica el generador
const MIN_TRAMO = 25;      // segundos

function azarCon(semilla) {
    let s = semilla >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// Forma de la sesión entre 0 y 1: calentar, oleadas, ataque final y vuelta a la calma.
function forma(u, minutos, recuperacion) {
    if (u < 0.12) return 0.15 + 0.4 * u / 0.12;
    if (u > 0.92) return 0.45 - 0.35 * (u - 0.92) / 0.08;
    if (u > 0.8) return 1;
    const v = (u - 0.12) / 0.68, oleadas = Math.max(1, Math.round(minutos / 14));
    const amplitud = [0.08, 0.17, 0.28][recuperacion];
    return 0.62 + 0.14 * v - amplitud * Math.cos(2 * Math.PI * oleadas * v);
}

// Tempo que acerca la canción al terreno pedido sin pasarse del retoque permitido.
function tempoPara(c, terreno) {
    const [a, b] = TERRENOS[terreno], n = cadencia(c);
    return limitar(limitar(n, a, b) / n, 1 - RETOQUE, 1 + RETOQUE);
}

// Entre unos 100 y 113 BPM no hay cadencia cómoda: a vuelta por golpe se va muy rápido y a media no se
// llega a 60 RPM ni con el retoque. Esas canciones valen para subir, pero solo se usan si faltan otras.
const RPM_MIN = 60;
const cadenciaBaja = c => cadencia(c) * (1 + RETOQUE) < RPM_MIN;

const util = c => c.energia.fin - c.energia.inicio;

// Reordena por mejora progresiva (recocido simulado) y se queda con lo que cabe en el tiempo.
function elegir(biblioteca, op, azar) {
    const orden = [...biblioteca].sort((a, b) => a.energia.viveza - b.energia.viveza);
    const rango = new Map(orden.map((c, i) => [c, orden.length > 1 ? i / (orden.length - 1) : 0.5]));
    const total = op.minutos * 60, reserva = op.pedaladas * 60 / 50 + 5;
    // Ninguna canción cuenta por más del 30 % de la sesión: las larguísimas se recortan.
    const dur = new Map(biblioteca.map(c => [c, Math.min(util(c) / tempoPara(c, op.terreno), total * 0.3)]));
    const fuera = new Map(biblioteca.map(c => {
        const [a, b] = TERRENOS[op.terreno], n = cadencia(c) * tempoPara(c, op.terreno);
        return [c, Math.max(0, a / n - 1, n / b - 1)];
    }));
    const usadas = lista => {
        let t = 0, k = 0;
        // Cada fundido se come unos segundos de la canción que sale: se reservan aquí.
        while (k < lista.length && t < total + reserva * k) t += dur.get(lista[k++]);
        return { k, t };
    };
    const coste = lista => {
        const { k, t } = usadas(lista);
        const real = Math.min(t, total);
        let s = Math.max(0, t / total - 1.15) * 3, acum = 0;
        for (let i = 0; i < k; i++) {
            const c = lista[i], d = dur.get(c) * real / t;
            s += Math.abs(rango.get(c) - forma((acum + d / 2) / real, op.minutos, op.recuperacion)) * 1.6 * d / real * k;
            s += Math.min(1, fuera.get(c) * 6);
            if (!pulsoFirme(c)) s += 0.6;
            if (cadenciaBaja(c)) s += i ? 1 : 3;      // y menos aún para empezar
            // «Otra mezcla»: repetir canción en el mismo puesto que en las anteriores cuesta.
            for (const previa of op.evitar || []) if (previa[i] === c.nombre) s += 0.35;
            acum += d;
            if (i) {
                const p = planTransicion({ ...lista[i - 1], tempo: tempoPara(lista[i - 1], op.terreno) }, c);
                s += p.casa ? p.dif : 0.35;
            }
        }
        return s / Math.max(1, k);
    };
    let lista = [...biblioteca].sort(() => azar() - 0.5), c0 = coste(lista), mejor = lista, cm = c0;
    const vueltas = lista.length < 2 ? 0 : 4000;
    for (let v = 0; v < vueltas; v++) {
        const n = [...lista], i = Math.floor(azar() * n.length), j = Math.floor(azar() * n.length);
        if (azar() < 0.5) [n[i], n[j]] = [n[j], n[i]];
        else n.splice(j, 0, n.splice(i, 1)[0]);
        const c1 = coste(n), temp = 0.12 * (1 - v / vueltas) + 0.001;
        if (c1 < c0 || azar() < Math.exp((c0 - c1) / temp)) { lista = n; c0 = c1; if (c1 < cm) { mejor = n; cm = c1; } }
    }
    return mejor.slice(0, usadas(mejor).k);
}

// Ventana de la canción con más energía, con preferencia por empezar desde el principio.
function ventana(c, largo) {
    const { inicio, fin, curva } = c.energia;
    if (largo >= fin - inicio - 1) return [inicio, fin];
    const suma = [0];
    for (const v of curva) suma.push(suma[suma.length - 1] + v);
    let mejor = inicio, vm = -1;
    for (let a = inicio; a + largo <= fin; a++) {
        const v = (suma[Math.min(curva.length, Math.round(a + largo))] - suma[a]) / largo + (a === inicio ? 0.08 : 0);
        if (v > vm) { vm = v; mejor = a; }
    }
    return [mejor, mejor + largo];
}

// Parte un trozo de la curva donde más cambia la energía (segmentación binaria).
function partir(curva, a, b) {
    const cortes = [a, b];
    const s = [0], s2 = [0];
    for (const v of curva) { s.push(s[s.length - 1] + v); s2.push(s2[s2.length - 1] + v * v); }
    const error = (x, y) => { const n = y - x, m = (s[y] - s[x]) / n; return s2[y] - s2[x] - n * m * m; };
    const max = Math.max(1, Math.round((b - a) / 45));
    while (cortes.length - 1 < max) {
        let mejor = null;
        for (let i = 0; i + 1 < cortes.length; i++) {
            const x = cortes[i], y = cortes[i + 1];
            for (let m = x + MIN_TRAMO; m <= y - MIN_TRAMO; m++) {
                const g = error(x, y) - error(x, m) - error(m, y);
                if (!mejor || g > mejor.g) mejor = { g, m };
            }
        }
        if (!mejor || mejor.g < 0.35) break;
        cortes.push(mejor.m);
        cortes.sort((p, q) => p - q);
    }
    return cortes.slice(1).map((y, i) => ({ a: cortes[i], b: y, e: (s[y] - s[cortes[i]]) / (y - cortes[i]) }));
}

// op: { minutos, intensidad 1-5, recuperacion 0-2, terreno, semilla, pedaladas, evitar: [[nombres]] }
function generarSesion(biblioteca, op) {
    if (!biblioteca.length) return null;
    const azar = azarCon(op.semilla * 7919 + 17);
    for (let i = 0; i < 5; i++) azar();
    const lista = elegir(biblioteca, op, azar);
    const tempos = lista.map(c => tempoPara(c, op.terreno));
    const largos = lista.map((c, i) => util(c) / tempos[i]);
    const disponible = largos.reduce((s, d) => s + d, 0);
    const total = Math.min(op.minutos * 60, disponible);
    // Tope común de duración: se recortan primero las más largas y las cortas suenan enteras.
    let tope = Math.max(...largos);
    for (let a = 0, b = tope, v = 0; v < 40; v++) {
        tope = (a + b) / 2;
        largos.reduce((s, d) => s + Math.min(d, tope), 0) < total ? a = tope : b = tope;
    }

    const canciones = [];
    let t = 0;
    lista.forEach((c, i) => {
        let [entrada, salida] = ventana(c, Math.min(largos[i], tope) * tempos[i]);
        // El plato entrante necesita 3 s previos para cuadrarse en silencio.
        if (i && entrada < 3.5) { salida = Math.min(c.energia.fin, salida + 3.5 - entrada); entrada = 3.5; }
        // Las que se funden con otra dejan sitio para el fundido (hasta 16 pedaladas).
        if (i < lista.length - 1) salida = Math.min(salida, c.dur - 1 - op.pedaladas * 60 / cadencia(c));
        canciones.push({ ...c, tempo: tempos[i], entrada, salida, t0: t });
        t += (salida - entrada) / tempos[i];
    });
    // Lo que falte para la duración exacta se pide a la canción a la que más margen le quede.
    for (let falta = Math.min(op.minutos * 60, disponible) - t, v = 0; falta > 1 && v < canciones.length; v++) {
        const tras = canciones.map((c, i) => Math.max(0, (i < canciones.length - 1 ? Math.min(c.energia.fin, c.dur - 1 - op.pedaladas * 60 / cadencia(c)) : c.energia.fin) - c.salida));
        const antes = canciones.map((c, i) => Math.max(0, c.entrada - Math.max(c.energia.inicio, i ? 3.5 : 0)));
        const margen = tras.map((m, i) => m + antes[i]);
        const i = margen.indexOf(Math.max(...margen)), mas = Math.min(margen[i], falta * canciones[i].tempo);
        if (mas <= 0) break;
        const detras = Math.min(tras[i], mas);
        canciones[i].salida += detras;
        canciones[i].entrada -= mas - detras;
        falta -= mas / canciones[i].tempo;
    }
    t = 0;
    for (const c of canciones) { c.t0 = t; t += (c.salida - c.entrada) / c.tempo; }

    // Esfuerzo de cada tramo: la mitad la pone la forma de la sesión y la otra, la canción.
    const techo = 72 + op.intensidad * 5, suelo = 47 + op.intensidad * 2 - op.recuperacion * 3;
    const limite = [480, 300, 200][op.recuperacion];
    // La vuelta a la calma tiene su propio corte: el final baja aunque la canción siga arriba.
    const inicioCalma = t - limitar(t * 0.07, 40, 240);
    const separarCalma = (c, partes) => {
        const corte = c.entrada + (inicioCalma - c.t0) * c.tempo;
        const r = [];
        for (const p of partes) {
            if (corte <= p.a + 15) r.push({ ...p, calma: true });
            else if (corte >= p.b - 15) r.push(p);
            else r.push({ ...p, b: corte }, { ...p, a: corte, calma: true });
        }
        if (c === canciones[canciones.length - 1]) r[r.length - 1].calma = true;
        return r;
    };
    let seguido = 0;
    for (const c of canciones) {
        const partes = separarCalma(c, partir(c.energia.curva, Math.round(c.entrada), Math.min(c.energia.curva.length, Math.max(Math.round(c.salida), Math.round(c.entrada) + 1))));
        const es = partes.map(p => p.e), min = Math.min(...es), max = Math.max(...es), abre = Math.max(0.2, max - min);
        c.tramos = [];
        partes.forEach((p, i) => {
            const a = i ? p.a : c.entrada, b = i < partes.length - 1 ? p.b : c.salida;
            const u = (c.t0 + ((a + b) / 2 - c.entrada) / c.tempo) / t;
            const propia = partes.length > 1 ? 0.5 + (p.e - (min + max) / 2) / abre : 0.6;
            let e = suelo + limitar(0.55 * forma(u, op.minutos, op.recuperacion) + 0.45 * propia, 0, 1) * (techo - suelo);
            if (u < 0.12) e = Math.min(e, 58 + 80 * u);
            if (p.calma) e = Math.min(e, 55);
            e = Math.round(e);
            const seg = (b - a) / c.tempo;
            // Tope de tiempo seguido por encima del umbral: después toca respirar.
            if (e >= 80 && seguido >= limite) e = 64;
            seguido = e >= 80 ? seguido + seg : 0;
            const ant = c.tramos[c.tramos.length - 1];
            if (ant && Math.abs(ant.esfuerzo - e) < 3) ant.b = b;
            else c.tramos.push({ a, b, esfuerzo: e });
        });
    }

    return resumirSesion(op, canciones, t);
}

// Tramos seguidos, tiempo por zona y esfuerzo medio de unas canciones ya colocadas.
function resumirSesion(op, canciones, t) {
    const plano = canciones.flatMap((c, i) => c.tramos.map(x => ({
        cancion: i, esfuerzo: x.esfuerzo, rpm: Math.round(cadencia(c) * c.tempo),
        t: c.t0 + (x.a - c.entrada) / c.tempo, dur: (x.b - x.a) / c.tempo
    })));
    const zonas = ZONAS.map((_, z) => plano.filter(p => indiceZona(p.esfuerzo) === z).reduce((s, p) => s + p.dur, 0));
    return {
        op, canciones, tramos: plano, dur: t, zonas,
        media: Math.round(plano.reduce((s, p) => s + p.esfuerzo * p.dur, 0) / t),
        falta: Math.max(0, op.minutos * 60 - t)
    };
}

if (typeof module !== 'undefined') module.exports = { azarCon, generarSesion, resumirSesion, resistencia, zona, indiceZona, cadenciaBaja, ZONAS, TERRENOS, RETOQUE };
