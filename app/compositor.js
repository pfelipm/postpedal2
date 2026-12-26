// Compositor: escribe y sintetiza música para un guion de entrenamiento ya decidido.
// Trabaja por bloques pequeños, así que no necesita tener toda la pieza en memoria como audio
// sin comprimir por instrumentos. Una sola función sin dependencias, para usarla en un Worker.

function crearCompositor() {
    const SR = 44100, BLOQUE = 512, TAU = 2 * Math.PI;

    let semilla = 1;
    const azar = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return (semilla >>> 0) / 4294967296; };
    const ruido = () => azar() * 2 - 1;
    const hz = m => 440 * 2 ** ((m - 69) / 12);
    const entre = (v, a, b) => v < a ? a : v > b ? b : v;
    const mezcla = (a, b, x) => a + (b - a) * entre(x, 0, 1);

    // --- Piezas básicas ---

    class Filtro {
        constructor(fc = 1000, q = 0.7) { this.a = this.b = 0; this.set(fc, q); }
        set(fc, q = this.q) {
            const g = Math.tan(Math.PI * entre(fc, 20, SR * 0.45) / SR);
            this.q = q; this.k = 1 / q;
            this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
        }
        paso(x) {
            const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3;
            this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
            this.banda = v1; this.alto = x - this.k * v1 - v2;
            return v2;
        }
        pa(x) { this.paso(x); return this.alto; }
        pb(x) { this.paso(x); return this.banda * this.k; }
    }

    // Diente de sierra sin el siseo digital de los agudos (PolyBLEP).
    const sierra = (p, d) => {
        let s = 2 * p - 1;
        if (p < d) { const t = p / d; s -= t + t - t * t - 1; }
        else if (p > 1 - d) { const t = (p - 1) / d; s -= t * t + t + t + 1; }
        return s;
    };

    // --- Instrumentos: cada uno devuelve f(k, i, B), la muestra k de la nota escrita en la posición i ---

    function bombo(vol, blando) {
        let f = 0;
        const n = SR * 0.34 | 0, lp = new Filtro(blando ? 240 : 9000, 0.6);
        return [n, (k, i, B) => {
            const t = k / SR;
            f += (47 + 105 * Math.exp(-t * 36) + (blando ? 0 : 900 * Math.exp(-t * 320))) / SR;
            const x = Math.tanh(1.9 * Math.sin(TAU * f) * Math.exp(-t * 6.5)) * Math.min(1, (n - k) / 900);
            B.bombo[i] += vol * lp.paso(x);
        }];
    }

    function caja(vol, grande) {
        const n = SR * (grande ? 0.42 : 0.26) | 0, bpL = new Filtro(2100, 0.6), bpR = new Filtro(2500, 0.6), cae = grande ? 9 : 15;
        return [n, (k, i, B) => {
            const t = k / SR, c = (Math.sin(TAU * 188 * t) + 0.6 * Math.sin(TAU * 331 * t)) * Math.exp(-t * 24) * 0.55;
            const e = Math.exp(-t * cae) * Math.min(1, (n - k) / 500);
            const l = Math.tanh(1.5 * (c + bpL.pb(ruido()) * e * 1.5)) * vol, r = Math.tanh(1.5 * (c + bpR.pb(ruido()) * e * 1.5)) * vol;
            B.percL[i] += l; B.percR[i] += r;
            const s = grande ? 0.3 : 0.14;
            B.revL[i] += l * s; B.revR[i] += r * s;
        }];
    }

    function palmas(vol) {
        const n = SR * 0.24 | 0, a = new Filtro(1350, 1.1), b = new Filtro(1550, 1.1);
        return [n, (k, i, B) => {
            const t = k / SR, e = t < 0.024 ? Math.exp(-(t % 0.012) * 190) : Math.exp(-(t - 0.024) * 19);
            const l = a.pb(ruido()) * e * vol, r = b.pb(ruido()) * e * vol;
            B.percL[i] += l; B.percR[i] += r; B.revL[i] += l * 0.25; B.revR[i] += r * 0.25;
        }];
    }

    function plato(vol, cae, fc, pan = 0, rev = 0.05) {
        const n = Math.min(SR * 4, SR * 6 / cae) | 0, a = new Filtro(fc, 0.8), b = new Filtro(fc * 1.07, 0.8);
        const gl = vol * Math.cos((pan + 1) * Math.PI / 4), gr = vol * Math.sin((pan + 1) * Math.PI / 4);
        return [n, (k, i, B) => {
            const t = k / SR, e = Math.exp(-t * cae) * Math.min(1, (n - k) / 400);
            const m = 0.22 * (Math.sin(TAU * 5231 * t + 2 * Math.sin(TAU * 3517 * t)) + Math.sin(TAU * 7919 * t));
            const l = (a.pa(ruido()) * 1.3 + m) * e * gl, r = (b.pa(ruido()) * 1.3 + m) * e * gr;
            B.percL[i] += l; B.percR[i] += r; B.revL[i] += l * rev; B.revR[i] += r * rev;
        }];
    }

    function timbal(vol, f0, pan) {
        let f = 0;
        const n = SR * 0.5 | 0;
        return [n, (k, i, B) => {
            const t = k / SR;
            f += f0 * (1 + 0.7 * Math.exp(-t * 28)) / SR;
            const x = Math.tanh(1.6 * Math.sin(TAU * f)) * Math.exp(-t * 7.5) * Math.min(1, (n - k) / 500) * vol;
            const l = x * (1 - pan) * 0.7, r = x * (1 + pan) * 0.7;
            B.percL[i] += l; B.percR[i] += r; B.revL[i] += l * 0.22; B.revR[i] += r * 0.22;
        }];
    }

    // Ruido que sube barriendo el espectro, para anunciar los cambios.
    function subida(n, vol) {
        const a = new Filtro(400, 1.6), b = new Filtro(400, 1.6);
        return [n, (k, i, B) => {
            const x = k / n;
            if (k % 64 === 0) { const f = 350 * 24 ** x; a.set(f); b.set(f * 1.08); }
            const e = x ** 2.4 * vol * Math.min(1, (n - k) / 300), l = a.pb(ruido()) * e, r = b.pb(ruido()) * e;
            B.fxL[i] += l; B.fxR[i] += r; B.revL[i] += l * 0.2; B.revR[i] += r * 0.2;
        }];
    }

    function impacto(vol) {
        let f = 0;
        const n = SR * 2.2 | 0;
        return [n, (k, i, B) => {
            const t = k / SR;
            f += (34 + 60 * Math.exp(-t * 3.2)) / SR;
            const x = Math.sin(TAU * f) * Math.exp(-t * 1.9) * Math.min(1, k / 200, (n - k) / 2000) * vol;
            B.fxL[i] += x; B.fxR[i] += x;
        }];
    }

    function bajo(nota, n, vol, brillo) {
        const d = hz(nota) / SR, lp = new Filtro(300, 1.3), largo = n + 900;
        let p = azar(), q = azar(), s = 0;
        return [largo, (k, i, B) => {
            p += d * 1.003; p -= p | 0; q += d * 0.997; q -= q | 0; s += d;
            if (k % 32 === 0) lp.set(140 + brillo * (0.25 + 0.75 * Math.exp(-k / SR * 11)));
            const e = Math.min(1, k / 90, (largo - k) / 900);
            B.bajo[i] += (Math.tanh(1.7 * lp.paso(sierra(p, d) + sierra(q, d))) * 0.55 + 0.6 * Math.sin(TAU * s)) * e * vol;
        }];
    }

    function colchon(nota, n, vol) {
        const V = [-0.11, -0.065, -0.02, 0.025, 0.07, 0.115].map(c => ({ d: hz(nota + c) / SR, p: azar() }));
        const at = SR * 0.35, largo = n + SR * 0.9 | 0;
        return [largo, (k, i, B) => {
            let l = 0, r = 0;
            for (let j = 0; j < 6; j++) {
                const v = V[j];
                v.p += v.d; if (v.p >= 1) v.p -= 1;
                const s = sierra(v.p, v.d);
                if (j & 1) { l += s; r += s * 0.3; } else { r += s; l += s * 0.3; }
            }
            const e = Math.min(1, k / at, (largo - k) / (SR * 0.9)) * vol;
            B.padL[i] += l * e; B.padR[i] += r * e;
        }];
    }

    function punteo(nota, vol, brillo, pan) {
        const d = hz(nota) / SR, n = SR * 0.3 | 0, lp = new Filtro(800, 1.8), gl = vol * (1 - pan) * 0.7, gr = vol * (1 + pan) * 0.7;
        let p = azar(), q = azar();
        return [n, (k, i, B) => {
            p += d; if (p >= 1) p -= 1;
            q += d * 2.004; if (q >= 1) q -= 1;
            if (k % 32 === 0) lp.set(200 + brillo * Math.exp(-k / SR * 16));
            const x = lp.paso(sierra(p, d) + 0.4 * sierra(q, d * 2)) * Math.exp(-k / SR * 9) * Math.min(1, k / 40, (n - k) / 400);
            B.musL[i] += x * gl; B.musR[i] += x * gr; B.delL[i] += x * gl * 0.42; B.delR[i] += x * gr * 0.42; B.revL[i] += x * gl * 0.2; B.revR[i] += x * gr * 0.2;
        }];
    }

    function solista(nota, desde, n, vol) {
        const V = [-0.09, 0, 0.09].map(() => azar()), largo = n + 5000 | 0, lp = new Filtro(4600, 0.9), lp2 = new Filtro(4800, 0.9);
        return [largo, (k, i, B) => {
            const t = k / SR, m = nota + (desde - nota) * Math.exp(-t * 42) + 0.11 * Math.sin(TAU * 5.4 * t) * Math.min(1, t * 1.6);
            const d = hz(m) / SR;
            let l = 0, r = 0;
            for (let j = 0; j < 3; j++) {
                const dd = d * (1 + (j - 1) * 0.0052);
                V[j] += dd; if (V[j] >= 1) V[j] -= 1;
                const s = sierra(V[j], dd);
                l += s * (j === 2 ? 0.45 : 1); r += s * (j === 0 ? 0.45 : 1);
            }
            const e = Math.min(1, k / 260, (largo - k) / 5000) * vol;
            l = lp.paso(l) * e; r = lp2.paso(r) * e;
            B.musL[i] += l; B.musR[i] += r; B.delL[i] += l * 0.3; B.delR[i] += r * 0.3; B.revL[i] += l * 0.32; B.revR[i] += r * 0.32;
        }];
    }

    // Cuerda pulsada (Karplus-Strong). Con púa repetida y distorsión da el trémolo del postrock.
    function cuerda({ nota, n, pua = 0, vol, pan = 0, dist = 0, brillo = 0.5, crece = 1, rev = 0.3, eco = 0.2 }) {
        const N = SR / hz(nota) - 0.5, tam = Math.ceil(N) + 2, lin = new Float32Array(tam);
        const largo = n + SR * (dist ? 0.12 : 1.2) | 0, cola = largo - n;
        const hp = new Filtro(dist ? 150 : 90, 0.7), c1 = new Filtro(6500, 0.7), c2 = new Filtro(4900, 0.8), cuerpo = new Filtro(900, 0.8);
        const gl = vol * Math.cos((pan + 1) * Math.PI / 4), gr = vol * Math.sin((pan + 1) * Math.PI / 4);
        const mantiene = dist ? 0.996 : 0.9975;
        let w = 0, ant = 0, exc = 0, fexc = 0, fuerza = 1, prox = 0;
        return [largo, (k, i, B) => {
            if (k === prox && k < n) { exc = tam; fuerza = 0.8 + 0.2 * azar(); prox = pua ? prox + Math.round(pua * (1 + 0.012 * ruido())) : -1; }
            let x = 0;
            if (exc > 0) { exc--; fexc += brillo * (ruido() - fexc); x = fexc * fuerza * (dist ? 0.5 : 0.9); }
            let r = w - N; if (r < 0) r += tam;
            const a = r | 0, y = lin[a] + (lin[a + 1 === tam ? 0 : a + 1] - lin[a]) * (r - a);
            const s = (y + ant) * 0.5 * mantiene; ant = y;
            lin[w] = s + x; if (++w === tam) w = 0;
            let z = hp.pa(s);
            if (dist) z = c2.paso(Math.tanh(1.8 * c1.paso(Math.tanh(dist * (z + 0.8 * cuerpo.pb(z)))))) * 0.6;
            z *= Math.min(1, (largo - k) / cola) * (crece === 1 ? 1 : mezcla(crece, 1, k / n));
            const l = z * gl, q = z * gr;
            B.gtrL[i] += l; B.gtrR[i] += q; B.revL[i] += l * rev; B.revR[i] += q * rev; B.delL[i] += l * eco; B.delR[i] += q * eco;
        }];
    }

    // --- Efectos comunes ---

    function reverberacion(seg) {
        const L = [1687, 1931, 2251, 2503, 2843, 3163, 3511, 3823].map(n => new Float32Array(n)), P = new Int32Array(8), D = new Float32Array(8), v = new Float32Array(8);
        const G = L.map(b => 10 ** (-3 * b.length / SR / seg)), pre = new Float32Array(1100 * 2), hl = new Filtro(230, 0.7), hr = new Filtro(230, 0.7);
        let q = 0;
        return (il, ir, o) => {
            const a = pre[q], b = pre[q + 1];
            pre[q] = hl.pa(il); pre[q + 1] = hr.pa(ir); q = (q + 2) % pre.length;
            let s = 0;
            for (let j = 0; j < 8; j++) { const y = L[j][P[j]]; D[j] += 0.42 * (y - D[j]); v[j] = D[j] * G[j]; s += v[j]; }
            s *= 0.25;
            for (let j = 0; j < 8; j++) { L[j][P[j]] = (j & 1 ? b : a) + v[j] - s; if (++P[j] === L[j].length) P[j] = 0; }
            o[0] = (v[0] + v[2] - v[4] + v[6]) * 0.6; o[1] = (v[1] + v[3] - v[5] + v[7]) * 0.6;
        };
    }

    // --- La pieza ---

    // Guion: tramos con compases, pulso (BPM al empezar y al acabar) y esfuerzo.
    const GUION = [
        { nombre: 'Arranque', c: 24, bpm: [126, 126], esfuerzo: 58 },
        { nombre: 'Subida', c: 40, bpm: [126, 130], esfuerzo: 72 },
        { nombre: 'Ataque', c: 32, bpm: [130, 130], esfuerzo: 86 },
        { nombre: 'Respiro', c: 24, bpm: [126, 126], esfuerzo: 60 },
        { nombre: 'Remonte', c: 16, bpm: [126, 134], esfuerzo: 76 },
        { nombre: 'Ataque final', c: 32, bpm: [134, 134], esfuerzo: 93 },
        { nombre: 'Salida', c: 8, bpm: [134, 126], esfuerzo: 60 }
    ];

    const ACORDES = {
        Em: { v: [52, 59, 62, 67], b: 28 }, C: { v: [48, 55, 59, 64], b: 36 }, G: { v: [50, 55, 59, 62], b: 31 }, D: { v: [50, 57, 62, 66], b: 38 }
    };
    const VUELTA = ['Em', 'C', 'G', 'D'], ALZADA = ['C', 'D', 'Em', 'G'];
    // Melodía de ocho compases: [pulso, duración, nota].
    const MELODIA = [
        [0, 3, 71], [3, 1, 74], [4, 3, 76], [7, 1, 74], [8, 3, 76], [11, 1, 74], [12, 2, 72], [14, 2, 71],
        [16, 3, 74], [19, 1, 76], [20, 3, 79], [23, 1, 78], [24, 3, 81], [27, 1, 79], [28, 2, 78], [30, 2, 74]
    ];
    const TERCERA = { 71: 74, 72: 76, 74: 78, 76: 79, 78: 81, 79: 83, 81: 84 };

    function componer({ guion = GUION, semilla: sem = 7 } = {}) {
        semilla = sem * 2654435761 | 0 || 1;
        for (let i = 0; i < 8; i++) azar();

        // Del pulso a la muestra: el tempo puede deslizarse dentro de un tramo.
        const T = [0], ini = [];
        let c0 = 0;
        for (const g of guion) {
            ini.push(c0);
            for (let p = 0; p < g.c * 4; p++) T.push(T[T.length - 1] + 60 / mezcla(g.bpm[0], g.bpm[1], (p + 0.5) / (g.c * 4)));
            c0 += g.c;
        }
        const pulsos = c0 * 4;
        const seg = p => { const a = Math.min(p | 0, pulsos - 1); return T[a] + (p - a) * (T[a + 1] - T[a]); };
        const mu = p => Math.round(seg(p) * SR), largo = (p, d) => mu(p + d) - mu(p);
        const total = mu(pulsos) + SR * 4;

        const notas = [], golpesBombo = [];
        const poner = (p, [n, f]) => notas.push({ s: mu(p), n: Math.round(n), f });
        const [A, S, X, R, M, F, Z] = ini.map(c => c * 4);
        const bombea = (p, vol, blando) => { poner(p, bombo(vol, blando)); golpesBombo.push([mu(p), blando ? 0.25 : 1]); };

        const acorde = c => {
            const f = F / 4;
            if (c >= f + 16 && c < f + 32) return ACORDES[ALZADA[(c - f) % 8 >> 1]];
            return ACORDES[c >= f + 32 ? 'Em' : VUELTA[c % 8 >> 1]];
        };

        // Armonía continua: colchón de dos en dos compases.
        for (let c = 0; c < pulsos / 4; c += 2) {
            const p = c * 4, fuerte = (p >= X && p < R) || (p >= F && p < Z);
            const v = p < S ? mezcla(0.35, 0.8, p / S) : fuerte ? 1 : p >= R && p < M ? 0.9 : 0.8;
            for (const m of acorde(c).v) poner(p, colchon(m, largo(p, Math.min(8, pulsos - p)), v * 0.05));
            if (fuerte) poner(p, colchon(acorde(c).v[3] + 12, largo(p, 8), 0.03));
        }

        // Arpegio de semicorcheas agrupadas de tres en tres: gira contra el compás y empuja.
        const arpegiar = (desde, hasta, vol, brillo) => {
            for (let k = 0, n = (hasta - desde) * 4; k < n; k++) {
                const p = desde + k / 4, x = k / n, v = acorde(p >> 2).v, m = [0, 2, 3, 1, 3, 2][k % 6];
                const b = typeof brillo === 'function' ? brillo(x) : brillo, y = typeof vol === 'function' ? vol(x) : vol;
                poner(p, punteo(v[m] + 12 + (k % 12 > 8 ? 12 : 0), y * (k % 3 ? 0.62 : 1) * (0.92 + 0.16 * azar()), b, k & 1 ? 0.45 : -0.45));
            }
        };
        arpegiar(A + 32, S, x => mezcla(0.02, 0.1, x), x => mezcla(500, 1300, x));
        arpegiar(S, X - 4, x => mezcla(0.1, 0.17, x), x => mezcla(1300, 5200, x ** 1.6));
        arpegiar(X, R, 0.13, 4200);
        arpegiar(R + 48, M, x => mezcla(0.02, 0.07, x), 900);
        arpegiar(M, F - 4, x => mezcla(0.08, 0.16, x), x => mezcla(1000, 6000, x));
        arpegiar(F, Z, 0.12, 5200);

        // Guitarra limpia: la melodía aparece ya en el arranque y vuelve sola en el respiro.
        const cantar = (desde, f, notasM = MELODIA) => notasM.forEach(([p, d, m], i) => f(desde + p, d, m, i));
        for (const [desde, v] of [[A + 32, 0.5], [A + 64, 0.65], [R, 0.75], [R + 32, 0.85], [R + 64, 0.9], [S + 96, 0.5]])
            cantar(desde, (p, d, m, i) => poner(p, cuerda({ nota: m, n: largo(p, d), vol: v * 0.55, pan: i & 1 ? 0.35 : -0.35, brillo: 0.42, rev: 0.55, eco: 0.5 })));
        for (let c = 0; c < 24; c++) for (const [desde, v] of [[A, 0.22], [R, 0.3]])
            [0, 1.5, 3].forEach((q, j) => poner(desde + c * 4 + q, cuerda({ nota: acorde(desde / 4 + c).v[j], n: largo(desde + c * 4 + q, 1.5), vol: v, pan: [-0.5, 0.5, 0][j], brillo: 0.3, rev: 0.5, eco: 0.35 })));

        // Latido suave cada pedalada (dos pulsos) para no perder la cadencia sin batería.
        for (let p = A + 16; p < S; p += 2) bombea(p, mezcla(0.3, 0.6, (p - A) / (S - A)), true);
        for (let p = R; p < M; p += 2) bombea(p, 0.5, true);

        // Bajo en corcheas.
        const bajear = (desde, hasta, vol, brillo, corto = 0.42) => {
            for (let p = desde; p < hasta; p += 0.5) {
                const x = (p - desde) / (hasta - desde), a = acorde(p >> 2).b, oct = p % 4 === 3.5 || p % 4 === 1.5 ? 12 : 0;
                poner(p, bajo(a + oct, largo(p, corto), (typeof vol === 'function' ? vol(x) : vol) * (p % 1 ? 1 : 0.8), typeof brillo === 'function' ? brillo(x) : brillo));
            }
        };
        bajear(S, X - 4, x => mezcla(0.24, 0.42, x), x => mezcla(180, 1500, x ** 1.5));
        bajear(X, R, 0.46, 1700);
        bajear(M, F - 4, x => mezcla(0.2, 0.42, x), x => mezcla(200, 1500, x));
        bajear(F, Z, 0.46, 2100);
        for (let c = R / 4; c < M / 4; c += 2) poner(c * 4, bajo(acorde(c).b, largo(c * 4, 7.5), 0.2, 90));

        // Batería de la subida: cada ocho compases entra algo nuevo.
        for (let p = S; p < X - 8; p++) {
            const c = (p - S) >> 2;
            bombea(p, mezcla(0.5, 0.95, c / 28), c < 8);
            if (c >= 8) poner(p + 0.5, plato(c < 24 ? 0.16 : 0.22, 26, 7800, 0.2));
            if (c >= 16 && p % 2 === 1) poner(p, palmas(mezcla(0.5, 0.85, (c - 16) / 16)));
            if (c >= 20) for (const q of [0.25, 0.75]) poner(p + q, plato(0.09, 60, 9000, -0.3));
        }
        const redoble = (desde, hasta, v0, v1) => {
            const n = hasta - desde;
            for (let p = desde; p < hasta;) {
                const x = (p - desde) / n;
                poner(p, caja(mezcla(v0, v1, x ** 1.4) * (p % 1 ? 0.75 : 1), false));
                p += x < 0.5 ? 0.5 : 0.25;
            }
        };
        redoble(X - 32, X - 2, 0.1, 0.62);
        poner(X - 32, subida(largo(X - 32, 31), 0.55));
        for (let j = 0; j < 4; j++) poner(X - 2 + j / 2, timbal(0.9, [150, 128, 108, 88][j], [-0.5, -0.15, 0.2, 0.5][j]));

        // Ataque.
        const ritmo = (desde, hasta, final) => {
            poner(desde, impacto(0.75));
            for (let p = desde; p < hasta; p++) {
                const c = (p - desde) >> 2, b = p % 4, relleno = c % 8 === 7 && b >= 2;
                bombea(p, 1);
                if (final && b === 2) bombea(p + 0.75, 0.7);
                if (b % 2 === 1 && !relleno) { poner(p, caja(final ? 0.8 : 0.6, final)); if (!final) poner(p, palmas(0.55)); }
                poner(p + 0.5, plato(final ? 0.21 : 0.27, 13, 7200, 0.2));
                for (const q of [0, 0.25, 0.75]) poner(p + q, plato(0.1 + 0.03 * azar(), 58, 9200, -0.3));
                if (final) poner(p, plato(0.07, 5, 5200, 0.55));
                if (relleno) for (let j = 0; j < 4; j++) poner(p + j / 4, j & 1 ? caja(0.45, false) : timbal(0.8, b === 2 ? 150 - j * 8 : 112 - j * 8, b === 2 ? -0.4 : 0.4));
                const cada = !final ? 32 : p >= desde + 64 ? 8 : 16;
                if ((p - desde) % cada === 0) poner(p, plato(final ? 0.38 : 0.4, 1.5, 3300, final && c & 2 ? -0.35 : 0.35, 0.2));
            }
        };
        ritmo(X, R, false);
        ritmo(F, Z, true);

        // Melodía del primer ataque: sintetizador, y en la última vuelta también la octava.
        let previa = 71;
        for (const [desde, oct] of [[X + 32, 0], [X + 64, 0], [X + 96, 12]]) cantar(desde, (p, d, m) => {
            poner(p, solista(m, previa, largo(p, d * 0.94), 0.12));
            if (oct) poner(p, solista(m + oct, previa + oct, largo(p, d * 0.94), 0.06));
            previa = m;
        });

        // Respiro: golpe de platos y nada más.
        poner(R, plato(0.5, 1.1, 2800, 0, 0.4));
        poner(R, impacto(0.55));

        // Remonte: el trémolo nace casi inaudible y lo va llenando todo.
        const tremolo = (desde, v0, v1, op = {}) => cantar(desde, (p, d, m) => {
            const v = mezcla(v0, v1, (p - desde) / 32), pua = largo(p, 0.25);
            for (const pan of op.panes || [-0.8, 0.8]) poner(p, cuerda({ nota: (op.nota ? op.nota(m) : m) + pan * 0.05, n: largo(p, d), pua, vol: v, pan, dist: op.dist || 9, brillo: 0.6, crece: op.crece || 1, rev: 0.26, eco: 0.16 }));
        });
        tremolo(M, 0.05, 0.17, { dist: 5 });
        tremolo(M + 32, 0.17, 0.4, { dist: 8 });
        for (let p = M; p < F - 4; p++) {
            const x = (p - M) / (F - M);
            if (p % 2 === 0 || x > 0.5) bombea(p, mezcla(0.5, 0.95, x), x < 0.25);
            if (x > 0.25) poner(p + 0.5, timbal(mezcla(0.2, 0.6, x), p & 1 ? 104 : 132, p & 1 ? 0.45 : -0.45));
        }
        redoble(M + 32, F - 2, 0.08, 0.75);
        poner(M + 16, subida(largo(M + 16, F - M - 17), 0.75));
        for (let j = 0; j < 8; j++) poner(F - 2 + j / 4, timbal(0.95, 165 - j * 11, -0.6 + j * 0.17));

        // Ataque final: muro de guitarras, melodía en trémolo y, en la segunda mitad, segunda voz y octava.
        for (let v = 0; v < 4; v++) {
            const d = F + v * 32;
            tremolo(d, 0.36, 0.36);
            if (v >= 1) tremolo(d, 0.17, 0.17, { nota: m => m + 12, panes: [-0.35, 0.35], dist: 7 });
            if (v >= 2) tremolo(d, 0.22, 0.22, { nota: m => TERCERA[m], panes: [-0.95, 0.95] });
            cantar(d, (p, n, m) => { poner(p, solista(m, m, largo(p, n * 0.94), v < 2 ? 0.05 : 0.08)); });
        }
        for (let c = F / 4; c < Z / 4; c++) {
            const r = acorde(c).b + 12, p = c * 4;
            for (const [m, pan] of [[r, -0.9], [r + 7, 0.9], [r + 12, -0.6], [r + 7, 0.6]])
                poner(p, cuerda({ nota: m + pan * 0.04, n: largo(p, 4), pua: largo(p, 0.5), vol: 0.2, pan, dist: 11, brillo: 0.5, rev: 0.12, eco: 0 }));
        }

        // Salida: último acorde que se apaga y la guitarra limpia recordando la melodía.
        poner(Z, plato(0.6, 0.9, 2600, 0, 0.4)); poner(Z, impacto(0.8)); bombea(Z, 1);
        for (const [m, pan] of [[40, -0.8], [47, 0.8], [52, -0.4], [59, 0.4], [64, 0]]) poner(Z, cuerda({ nota: m, n: largo(Z, 14), vol: 0.3, pan, dist: 6, brillo: 0.5, rev: 0.4 }));
        cantar(Z, (p, d, m) => { if (p < Z + 28) poner(p, cuerda({ nota: m, n: largo(p, d), vol: 0.4, brillo: 0.4, rev: 0.6, eco: 0.5 })); });
        for (let p = Z + 2; p < Z + 28; p += 2) bombea(p, mezcla(0.5, 0.15, (p - Z) / 28), true);

        // --- Síntesis y mezcla ---

        notas.sort((a, b) => a.s - b.s);
        golpesBombo.sort((a, b) => a[0] - b[0]);
        const BUSES = ['bombo', 'bajo', 'percL', 'percR', 'padL', 'padR', 'musL', 'musR', 'gtrL', 'gtrR', 'fxL', 'fxR', 'revL', 'revR', 'delL', 'delR'];
        const B = Object.fromEntries(BUSES.map(b => [b, new Float32Array(BLOQUE)]));
        const izq = new Float32Array(total), der = new Float32Array(total);
        const pfL = new Filtro(400, 0.9), pfR = new Filtro(400, 0.9), ph = [new Filtro(130, 0.7), new Filtro(130, 0.7)], hpM = [new Filtro(27, 0.7), new Filtro(27, 0.7)];
        const rv = reverberacion(3.4), o = [0, 0];
        const ecoL = new Float32Array(SR), ecoR = new Float32Array(SR), el = new Filtro(2600, 0.6), er = new Filtro(2600, 0.6);
        const niveles = { bombo: 0, bajo: 0, perc: 0, pad: 0, mus: 0, gtr: 0, fx: 0, rev: 0 };
        // Equilibrio entre instrumentos y recorrido de volumen: el final tiene que ser el techo.
        const N = { bombo: 0.42, bajo: 0.44, perc: 0.8, pad: 0.85, mus: 1.25, gtr: 0.62, fx: 0.5, rev: 0.62 };
        const CURVA = [[1.05, 0.95], [0.66, 0.86], [0.84, 0.88], [0.85, 0.75], [0.6, 0.86], [0.84, 0.94], [0.85, 0.7]];
        let vivas = [], sig = 0, gb = 0, ultimo = -SR, hondo = 0, w = 0, tramo = 0, pu = 0;

        for (let s0 = 0; s0 < total; s0 += BLOQUE) {
            const fin = Math.min(BLOQUE, total - s0), t = s0 / SR;
            for (const b of BUSES) B[b].fill(0);
            while (sig < notas.length && notas[sig].s < s0 + BLOQUE) vivas.push(notas[sig++]);
            let k = 0;
            for (const v of vivas) {
                const a = Math.max(0, v.s - s0), b = Math.min(fin, v.s + v.n - s0), f = v.f;
                for (let i = a; i < b; i++) f(s0 + i - v.s, i, B);
                if (v.s + v.n > s0 + BLOQUE) vivas[k++] = v;
            }
            vivas.length = k;

            // El filtro del colchón sigue el guion: se abre en las subidas y se cierra en los respiros.
            while (pu < pulsos && T[pu + 1] <= t) pu++;
            while (tramo < ini.length - 1 && pu >= ini[tramo + 1] * 4) tramo++;
            const x = (pu - ini[tramo] * 4) / (guion[tramo].c * 4);
            const corte = [mezcla(480, 1300, x), 800 * 6 ** x, 5200, mezcla(1300, 700, x), 600 * 9 ** x, 6500, mezcla(3500, 300, x)][tramo];
            pfL.set(corte); pfR.set(corte);
            const vol = mezcla(CURVA[tramo][0], CURVA[tramo][1], x);
            const bombeo = [0.15, 0.55, 0.62, 0.12, 0.4, 0.5, 0.1][tramo];
            const eco = Math.min(SR - 1, Math.round((T[Math.min(pu + 1, pulsos)] - T[Math.min(pu, pulsos - 1)]) * 0.75 * SR));

            for (let i = 0; i < fin; i++) {
                const n = s0 + i;
                while (gb < golpesBombo.length && golpesBombo[gb][0] <= n) { ultimo = golpesBombo[gb][0]; hondo = golpesBombo[gb++][1]; }
                // Cada bombo aparta un instante al resto para que se note el golpe.
                const g = 1 - bombeo * hondo * Math.exp(-(n - ultimo) / SR * 9) * Math.min(1, (n - ultimo) / 120);
                const r = w - eco < 0 ? w - eco + SR : w - eco;
                const a = el.paso(ecoL[r]), b = er.paso(ecoR[r]);
                ecoL[w] = B.delL[i] + b * 0.46; ecoR[w] = B.delR[i] * 0.4 + a * 0.46; if (++w === SR) w = 0;
                rv(B.revL[i] + a * 0.2 + B.padL[i] * 0.14, B.revR[i] + b * 0.2 + B.padR[i] * 0.14, o);
                const pl = ph[0].pa(pfL.paso(B.padL[i])), pr = ph[1].pa(pfR.paso(B.padR[i])), gg = 0.45 + 0.55 * g;
                const c = B.bombo[i] * N.bombo + B.bajo[i] * g * N.bajo;
                izq[n] = vol * hpM[0].pa(c + B.percL[i] * N.perc + (pl * N.pad + B.musL[i] * N.mus + a * 0.45 + o[0] * N.rev) * g + B.gtrL[i] * gg * N.gtr + B.fxL[i] * N.fx);
                der[n] = vol * hpM[1].pa(c + B.percR[i] * N.perc + (pr * N.pad + B.musR[i] * N.mus + b * 0.45 + o[1] * N.rev) * g + B.gtrR[i] * gg * N.gtr + B.fxR[i] * N.fx);
                if (tramo === 5) {
                    niveles.bombo += (B.bombo[i] * N.bombo) ** 2; niveles.bajo += (B.bajo[i] * g * N.bajo) ** 2; niveles.perc += (B.percL[i] * N.perc) ** 2; niveles.pad += (pl * N.pad * g) ** 2;
                    niveles.mus += (B.musL[i] * N.mus * g) ** 2; niveles.gtr += (B.gtrL[i] * gg * N.gtr) ** 2; niveles.rev += (o[0] * N.rev * g) ** 2;
                }
            }
        }
        masterizar(izq, der);
        const golpes = Array.from({ length: pulsos }, (_, p) => T[p]);
        const tramos = guion.map((g, i) => ({ nombre: g.nombre, a: T[ini[i] * 4], b: T[(ini[i] + g.c) * 4], esfuerzo: g.esfuerzo, rpm: [g.bpm[0] / 2, g.bpm[1] / 2] }));
        const nf = largo(F, Z - F);
        for (const k in niveles) niveles[k] = +(10 * Math.log10(niveles[k] / nf + 1e-12)).toFixed(1);
        return { izq, der, sr: SR, dur: total / SR, golpes, tramos, niveles };
    }

    // Pegamento y limitador con anticipación: sube el conjunto sin recortar los golpes.
    function masterizar(l, r, empuje = 1.25, techo = 0.82) {
        const n = l.length, V = 220, cae = Math.exp(-1 / (SR * 0.09));
        for (let i = 0; i < n; i++) {
            l[i] = Math.tanh(l[i] * empuje * 0.8) / 0.8; r[i] = Math.tanh(r[i] * empuje * 0.8) / 0.8;
        }
        // Reducción necesaria, adelantada V muestras con un mínimo móvil y suavizada.
        const idx = new Int32Array(V + 2);
        let a = 0, b = 0, g = 1, suave = 1;
        const pide = i => { const m = Math.max(Math.abs(l[i]), Math.abs(r[i])); return m > techo ? techo / m : 1; };
        const cola = new Float32Array(V + 2);
        for (let i = 0, j = 0; i < n; i++) {
            for (; j < n && j <= i + V; j++) {
                const q = pide(j);
                while (b !== a && cola[(b + V + 1) % (V + 2)] >= q) b = (b + V + 1) % (V + 2);
                cola[b] = q; idx[b] = j; b = (b + 1) % (V + 2);
            }
            while (idx[a] < i) a = (a + 1) % (V + 2);
            const meta = cola[a];
            g = meta < g ? meta : meta + (g - meta) * cae;
            suave += (g - suave) * 0.03;
            const f = Math.min(suave, pide(i));
            l[i] *= f; r[i] *= f;
        }
    }

    return { componer, GUION };
}

if (typeof module !== 'undefined') module.exports = { crearCompositor };
