// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Viaje 3D: la sesión convertida en un camino que se recorre a golpe de pedal. Cada aro cruza la
// cámara con una pedalada, el color es la zona de esfuerzo que viene y las paredes son el espectro
// de la música. Con esfuerzo el camino es un túnel; al recuperar, se abre a cielo descubierto.
// WebGL2 sin bibliotecas.

if (typeof module !== 'undefined') Object.assign(globalThis, require('./mezclador.js'), require('./sesion.js'));

const CUARTOS = 4;          // cortes del camino por pedalada
const CORTES = 128;         // cortes visibles: 32 pedaladas por delante
const SECTORES = 24, BANDAS = 12;

// Esfuerzo de cada pedalada de la sesión y pedalada en la que empieza cada canción.
function trazarViaje(sesion) {
    const esfuerzo = [], inicio = [];
    for (const c of sesion.canciones) {
        const f = factorCadencia(c.bpm), g = c.golpes, f0 = fase(g, c.entrada);
        const n = Math.max(1, Math.round((fase(g, c.salida) - f0) * f));
        inicio.push(esfuerzo.length);
        for (let j = 0, k = 0; j < n; j++) {
            const q = limitar(f0 + (j + 0.5) / f, 0, g.length - 1.001), i = Math.floor(q), t = g[i] + (q - i) * (g[i + 1] - g[i]);
            while (k < c.tramos.length - 1 && t >= c.tramos[k].b) k++;
            esfuerzo.push(c.tramos[k].esfuerzo);
        }
    }
    const total = esfuerzo.length;
    for (let i = 0; i < 40; i++) esfuerzo.push(45);     // más allá de la meta, camino abierto
    // Versión suave, para que el camino se abra y se cierre poco a poco.
    const suave = esfuerzo.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - 3); k <= Math.min(esfuerzo.length - 1, i + 3); k++) { s += esfuerzo[k]; n++; } return s / n; });
    return { esfuerzo, suave, inicio, total };
}

// Pedaladas recorridas en el instante t de una canción de la sesión.
function pedalada(traza, c, indice, t) {
    return Math.max(0, traza.inicio[indice] + (fase(c.golpes, t) - fase(c.golpes, c.entrada)) * factorCadencia(c.bpm));
}

function crearViaje(lienzo) {
    const gl = lienzo.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return null;

    const COMUN = `#version 300 es
    precision highp float;
    uniform highp sampler2D datos;      // fila 0: centro y apertura; fila 1: color y esfuerzo
    uniform float banda[${BANDAS}];
    uniform vec2 escala;                // proyección horizontal y vertical
    uniform vec4 cam;                   // desplazamiento x, y; giro; golpe de pedal
    uniform float primero, energia, tiempo;
    const float PI = 3.14159265;
    float azar(vec2 p) { p = fract(p * vec2(.1031, .11369)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    float nota(float ang) { float x = (.5 - .5 * cos(ang)) * ${BANDAS - 1}.; int i = int(x); return mix(banda[i], banda[min(i + 1, ${BANDAS - 1})], fract(x)); }
    // Punto de la pared: corte k, ángulo (0 = suelo, ±PI = techo). dentro acerca el punto al centro.
    vec3 pared(int k, float ang, float dentro) {
        vec4 c = texelFetch(datos, ivec2(k, 0), 0);
        float n = primero + float(k);
        vec2 tubo = vec2(sin(ang), -cos(ang)) * (1. - dentro) * (1. - .1 * nota(ang) * energia);
        float lado = abs(ang) / PI, s = sign(ang);
        // A cielo abierto, la misma pared se desenrolla: calzada llana y montañas a los lados.
        float monte = pow(max(0., lado - .16) / .84, 1.35) * (.45 + 1.25 * azar(vec2(floor(n / 2.) , floor(ang * 5.) + 40.)));
        monte *= 1.15 + .5 * nota(ang) * energia;
        vec2 campo = vec2(s * (lado * 1.1 + lado * lado * 4.6), -1. + monte + dentro);
        return vec3(c.xy + mix(tubo, campo, c.w), c.z);
    }
    vec4 proyectar(vec3 p) {
        p.xy -= cam.xy;
        float a = cam.z; p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy;
        return vec4(p.xy * escala, 0., p.z);
    }
    float niebla(float z) { return exp(-max(z, 0.) * .062) * smoothstep(.0, 1.3, z) * smoothstep(${(CORTES * 0.6 - 1).toFixed(1)}, ${(CORTES * 0.42).toFixed(1)}, z); }
    `;
    const PINTAR = `#version 300 es
    precision mediump float;
    in vec4 tinta; in vec2 uv; out vec4 color;
    void main() {`;

    const PROGRAMAS = {
        // Aros: uno brillante por pedalada y tres tenues entre medias.
        aros: [`out vec4 tinta; out vec2 uv;
        void main() {
            int k = gl_InstanceID; float n = primero + float(k), mayor = mod(n, ${CUARTOS}.) < .5 ? 1. : 0.;
            float ang = (float(gl_VertexID / 2) / 72. * 2. - 1.) * PI, v = float(gl_VertexID % 2) * 2. - 1.;
            vec4 c = texelFetch(datos, ivec2(k, 0), 0), t = texelFetch(datos, ivec2(k, 1), 0);
            float ancho = mix(.022, .06, mayor);
            vec3 p = pared(k, ang, (v + 1.) * ancho);
            gl_Position = proyectar(p);
            float borde = mix(1., smoothstep(1., .72, abs(ang) / PI), c.w);
            float luz = mix(.1, .85 + .35 * cam.w, mayor) * niebla(p.z) * borde * mix(1., .6, c.w);
            tinta = vec4(mix(t.rgb, vec3(1), mayor * .12), luz); uv = vec2(0, v);
        }`, `float d = abs(uv.y); color = vec4((tinta.rgb * exp(-d * d * 5.) + vec3(.7) * smoothstep(.22, .0, d)) * tinta.a, 1); }`],
        // Losetas: el ecualizador, repartido por las paredes.
        losetas: [`out vec4 tinta; out vec2 uv;
        void main() {
            int k = gl_InstanceID / ${SECTORES}, s = gl_InstanceID % ${SECTORES};
            vec2 e = vec2(gl_VertexID % 2, gl_VertexID / 2); float n = primero + float(k);
            float paso = 2. * PI / ${SECTORES}., ang = -PI + (float(s) + mix(.09, .91, e.x)) * paso, medio = -PI + (float(s) + .5) * paso;
            vec3 a = pared(k, ang, .0), b = pared(min(k + 1, ${CORTES - 1}), ang, .0);
            vec3 p = mix(a, b, mix(.1, .9, e.y));
            vec4 c = texelFetch(datos, ivec2(k, 0), 0), t = texelFetch(datos, ivec2(k, 1), 0);
            float r = azar(vec2(n, float(s))), nivel = nota(medio);
            float luz = smoothstep(1. - nivel * .95, 1.15 - nivel * .95, r) * (.18 + .6 * nivel) + .025;
            luz *= mix(1., .55 * smoothstep(1., .75, abs(medio) / PI), c.w);
            gl_Position = proyectar(p);
            vec3 violeta = vec3(.42, .33, .95);
            tinta = vec4(mix(t.rgb * (.7 + .6 * azar(vec2(n * .7, float(s)))), violeta, step(.88, azar(vec2(float(s), n * 1.7)))), luz * niebla(p.z) * energia); uv = e * 2. - 1.;
        }`, `vec2 d = smoothstep(vec2(1.), vec2(.6), abs(uv)); color = vec4(tinta.rgb * tinta.a * (.55 + .45 * d.x * d.y), 1); }`],
        // Raíles: líneas a lo largo del camino.
        railes: [`out vec4 tinta; out vec2 uv;
        void main() {
            int k = gl_VertexID / 2; float v = float(gl_VertexID % 2) * 2. - 1.;
            float paso = 2. * PI / ${SECTORES}., a0 = -PI + float(gl_InstanceID) * paso;
            bool calzada = gl_InstanceID == ${SECTORES / 2 - 2} || gl_InstanceID == ${SECTORES / 2 + 2};
            vec4 c = texelFetch(datos, ivec2(k, 0), 0), t = texelFetch(datos, ivec2(k, 1), 0);
            vec3 p = pared(k, a0 + v * (calzada ? .02 : .009), .0);
            gl_Position = proyectar(p);
            float luz = (calzada ? .75 : .17) * niebla(p.z) * mix(1., smoothstep(1.02, .7, abs(a0) / PI), c.w);
            tinta = vec4(mix(t.rgb, vec3(1), calzada ? .35 : .1), luz); uv = vec2(0, v);
        }`, `color = vec4(tinta.rgb * tinta.a * exp(-uv.y * uv.y * 2.), 1); }`],
        // Estrellas fijas en el cielo y polvo que pasa.
        puntos: [`uniform float recorrido, giro, punto; out vec4 tinta; out vec2 uv;
        void main() {
            float i = float(gl_VertexID), a = azar(vec2(i, 3.)), b = azar(vec2(i, 7.)), d = azar(vec2(i, 11.));
            vec4 aqui = texelFetch(datos, ivec2(6, 0), 0);
            uv = vec2(0);
            if (gl_VertexID < 260) {
                vec3 p = vec3((fract(a + giro) - .5) * 34., b * b * 15. - 1., 9.);
                gl_Position = proyectar(p);
                gl_PointSize = punto * (1. + 1.8 * d * d);
                tinta = vec4(.8, .86, 1., (.25 + .6 * d) * (.75 + .25 * sin(tiempo * (1. + 2. * a) + i)) * mix(.12, 1., aqui.w));
            } else {
                float largo = 26., z = largo * (1. - fract(a + recorrido / largo));
                int k = clamp(int(z / .6 + 2.3), 0, ${CORTES - 1});
                vec4 c = texelFetch(datos, ivec2(k, 0), 0), t = texelFetch(datos, ivec2(k, 1), 0);
                float g = b * 6.2832, r = .35 + .55 * d;
                gl_Position = proyectar(vec3(c.xy + vec2(cos(g), sin(g)) * r * mix(1., 1.8, c.w), z));
                gl_PointSize = punto * clamp(5. / z, .8, 5.);
                tinta = vec4(mix(t.rgb, vec3(1), .5), .5 * niebla(z));
            }
        }`, `vec2 q = gl_PointCoord * 2. - 1.; color = vec4(tinta.rgb * tinta.a * smoothstep(1., .1, dot(q, q)), 1); }`],
        // Luz al fondo: del color de lo que viene.
        fondo: [`out vec4 tinta; out vec2 uv;
        void main() {
            uv = vec2(gl_VertexID % 2, gl_VertexID / 2) * 2. - 1.;
            vec4 c = texelFetch(datos, ivec2(48, 0), 0), t = texelFetch(datos, ivec2(44, 1), 0);
            gl_Position = proyectar(vec3(c.xy + vec2(0, .9 * c.w) + uv * mix(15., 24., c.w), c.z));
            tinta = vec4(mix(t.rgb, vec3(.39, .4, .95), .45), .5 + .22 * energia);
        }`, `float r = length(uv); if (r > 1.) discard;
            float aro = smoothstep(.93, 1., cos(r * 44.)) * .09 * (1. - r);
            color = vec4(tinta.rgb * tinta.a * (pow(1. - r, 3.2) + .3 * smoothstep(.09, .05, r) + aro), 1); }`]
    };

    const compilar = (tipo, texto) => {
        const s = gl.createShader(tipo);
        gl.shaderSource(s, texto); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
        return s;
    };
    let prog, textura;
    function montar() {
        prog = {};
        for (const [n, [v, f]] of Object.entries(PROGRAMAS)) {
            const p = gl.createProgram(), u = {};
            gl.attachShader(p, compilar(gl.VERTEX_SHADER, COMUN + v));
            gl.attachShader(p, compilar(gl.FRAGMENT_SHADER, PINTAR + f));
            gl.linkProgram(p);
            if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
            for (const x of ['datos', 'banda', 'escala', 'cam', 'primero', 'energia', 'tiempo', 'recorrido', 'giro', 'punto']) u[x] = gl.getUniformLocation(p, x);
            prog[n] = { p, u };
        }
        textura = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, textura);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, CORTES, 2);
        for (const x of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, x, gl.NEAREST);
        gl.bindVertexArray(gl.createVertexArray());
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
    }
    try { montar(); } catch (e) { console.warn('Viaje 3D no disponible:', e.message); return null; }
    lienzo.addEventListener('webglcontextlost', e => e.preventDefault());
    lienzo.addEventListener('webglcontextrestored', () => { try { montar(); } catch { /* se queda en negro */ } });

    const COLOR = ZONAS.map(z => [1, 3, 5].map(i => parseInt(z.color.slice(i, i + 2), 16) / 255));
    const datos = new Float32Array(CORTES * 8), banda = new Float32Array(BANDAS), techo = new Float32Array(BANDAS).fill(120);
    let P = null, tiempo = 0, bytes = null, energia = 0.4, calidad = 1, lentos = 0, cuadros = 0, giro = 0, ladeo = 0;

    // Niveles de 0 a 1 por banda, relativos a lo más alto reciente: da igual el volumen de la canción.
    function escuchar(esp, dt) {
        if (!esp) return;
        bytes ??= new Uint8Array(esp.frequencyBinCount);
        esp.getByteFrequencyData(bytes);
        const hz = esp.context.sampleRate / esp.fftSize;
        let suma = 0;
        for (let b = 0; b < BANDAS; b++) {
            const a = Math.floor(45 * 2 ** (b * 0.68) / hz), z = Math.max(a + 1, Math.floor(45 * 2 ** ((b + 1) * 0.68) / hz));
            let m = 0;
            for (let i = a; i < z; i++) m = Math.max(m, bytes[i]);
            techo[b] = Math.max(90, m, techo[b] - dt * 1.2);
            const v = limitar((m / techo[b] - 0.55) / 0.45, 0, 1) ** 1.6;
            banda[b] += (v - banda[b]) * Math.min(1, dt * (v > banda[b] ? 30 : 7));
            suma += m;
        }
        energia += (limitar(suma / BANDAS / 185, 0.25, 1.1) - energia) * Math.min(1, dt * 2.5);
    }

    function medir() {
        const d = Math.min(devicePixelRatio || 1, 1.75) * calidad, w = Math.max(1, Math.round(lienzo.clientWidth * d)), h = Math.max(1, Math.round(lienzo.clientHeight * d));
        if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
        return d;
    }

    // traza: camino de la sesión; meta: pedaladas recorridas; ritmo: pedaladas por segundo.
    function pintar(traza, meta, ritmo, dt, espectro) {
        if (gl.isContextLost()) return;
        // Si el dispositivo no llega, se baja la resolución antes que la fluidez.
        if (dt > 0.026) lentos++;
        if (++cuadros === 90) { if (lentos > 45 && calidad > 0.45) calidad *= 0.75; cuadros = lentos = 0; }
        const densidad = medir();
        dt = Math.min(dt, 0.1);
        tiempo += dt;
        escuchar(espectro, dt);
        // Se avanza al ritmo del pedal y se corrige el resto; un salto de canción se recorre a toda velocidad.
        if (P === null || Math.abs(meta - P) > 600) P = meta;
        P += ritmo * dt;
        const falta = meta - P;
        P += limitar(falta * Math.min(1, dt * 6), -dt * 0.5, dt * 90);

        const q = P * CUARTOS, primero = Math.floor(q) - 4, L = 0.6, max = traza.esfuerzo.length - 1;
        const suave = a => { const x = limitar(a / CUARTOS, 0, max), i = Math.floor(x); return traza.suave[i] + (traza.suave[Math.min(max, i + 1)] - traza.suave[i]) * (x - i); };
        const curvaX = a => 0.011 * Math.sin(a * 0.021) + 0.009 * Math.sin(a * 0.0093 + 1.7);
        // Con esfuerzo el camino se empina; al recuperar, baja.
        const curvaY = a => limitar((suave(a) - 66) / 30, -0.7, 1) * 0.0095;
        let hx = 0, hy = 0, x = 0, y = 0, antes = q;
        for (let k = 0; k < CORTES; k++) {
            const a = primero + k, d = a - antes, o = k * 4, c = (CORTES + k) * 4;
            if (a > q) { hx += curvaX(a) * d; hy += curvaY(a) * d; x += hx * d * L; y += hy * d * L; antes = a; }
            const s = suave(a), e = traza.esfuerzo[limitar(Math.floor(a / CUARTOS), 0, max)], rgb = COLOR[indiceZona(e)];
            const ab = 1 - limitar((s - 55) / 9, 0, 1);
            datos[o] = x; datos[o + 1] = y; datos[o + 2] = (a - q) * L + 1;     // +1: el aro sale de cuadro justo con el golpe
            datos[o + 3] = ab * ab * (3 - 2 * ab);
            datos[c] = rgb[0]; datos[c + 1] = rgb[1]; datos[c + 2] = rgb[2]; datos[c + 3] = e / 100;
        }
        // La mirada se adelanta en las curvas, más cuanto más estrecha es la pantalla.
        const w = lienzo.width, h = lienzo.height, m = 34 * 4, mira = limitar(1.15 - 0.45 * w / h, 0.5, 0.9);
        const mx = datos[m] / datos[m + 2] * mira, my = datos[m + 1] / datos[m + 2] * 0.45;
        for (let k = 0; k < CORTES; k++) { const o = k * 4; datos[o] -= mx * datos[o + 2]; datos[o + 1] -= my * datos[o + 2]; }
        giro += curvaX(q) * ritmo * CUARTOS * dt * 0.1;
        ladeo += (-curvaX(q + 10) * 7 - ladeo) * Math.min(1, dt * 2);
        const golpe = (1 - (P - Math.floor(P))) ** 4;
        const zoom = 0.62 * Math.max(w, h * 0.92);

        gl.viewport(0, 0, w, h);
        gl.clearColor(0.008, 0.024, 0.09, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindTexture(gl.TEXTURE_2D, textura);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, CORTES, 2, gl.RGBA, gl.FLOAT, datos);
        const usar = n => {
            const { p, u } = prog[n];
            gl.useProgram(p);
            gl.uniform1i(u.datos, 0);
            gl.uniform1fv(u.banda, banda);
            gl.uniform2f(u.escala, zoom * 2 / w, zoom * 2 / h);
            // El vaivén de quien pedalea: un lado por pierna.
            gl.uniform4f(u.cam, 0.035 * Math.sin(P * Math.PI * 2), -0.3 + 0.012 * Math.cos(P * Math.PI * 4), ladeo, golpe);
            gl.uniform1f(u.primero, primero); gl.uniform1f(u.energia, energia); gl.uniform1f(u.tiempo, tiempo);
            return u;
        };
        usar('fondo'); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        const u = usar('puntos');
        gl.uniform1f(u.recorrido, q * L % 26); gl.uniform1f(u.giro, giro); gl.uniform1f(u.punto, 1.6 * densidad);
        gl.drawArrays(gl.POINTS, 0, 380);
        usar('losetas'); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, (CORTES - 1) * SECTORES);
        usar('railes'); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, CORTES * 2, SECTORES);
        usar('aros'); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 146, CORTES);
    }

    return { pintar, olvidar() { P = null; }, get calidad() { return calidad; }, get posicion() { return P; }, gl };
}

if (typeof module !== 'undefined') module.exports = { trazarViaje, pedalada };
