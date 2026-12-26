// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Sesiones de música generada: aquí manda el entrenamiento. A partir de los ajustes se decide
// qué piezas hacen falta y qué esfuerzo pide cada parte; el compositor las escribe después.

if (typeof module !== 'undefined') Object.assign(globalThis, require('./mezclador.js'), require('./sesion.js'), require('./compositor.js'));

// Títulos escritos a mano, según el momento de la sesión: empezar, trabajar, el gran final y volver a la calma.
const TITULOS = {
    calentar: [
        'Kilómetro cero, otra vez', 'Todas las farolas apagadas a la vez', 'Mapa de una ciudad sin cuestas', 'Pequeña historia del vértigo',
        'Carta a los que siguen pedaleando', 'Café solo en una estación vacía', 'Primeras luces sobre el polígono', 'Alguien dejó el motor en marcha',
        'Estiramientos para un gigante dormido', 'El despertador sonó en otro planeta', 'Nadie madruga en la Luna', 'Manual de arranque en frío',
        'La carretera todavía bosteza', 'Antes de que el día se dé cuenta', 'Cordones atados a la tercera', 'Un semáforo en ámbar para siempre',
        'Las persianas suben despacio', 'Prólogo para dos pedales', 'Buenos días, meseta', 'Pan recién hecho a diez kilómetros', 'Salimos cuando aún era ayer',
        'El gato no quiso venir', 'Escarcha en el manillar', 'Todo empieza con un zumbido'
    ],
    trabajo: [
        'Aprendimos a respirar bajo la lluvia', 'Una antena apuntando a ninguna parte', 'El invierno que no quiso irse', 'Donde termina la cobertura',
        'Ruido blanco sobre la meseta', 'Las grúas soñaban con el mar', 'Un cometa en la plaza del pueblo', 'Desmontando el silencio', 'Nos quedamos sin asfalto',
        'El eco llegó antes que la voz', 'Todo lo que cabe en una cuesta', 'Señales de humo para Marte', 'La batería murió cantando', 'Las nubes venían de frente',
        'Geometría de una tormenta', 'Los ascensores no llegan tan alto', 'Plano inclinado con fantasmas', 'Teoría general del barro', 'Una ballena cruza la autovía',
        'El viento pidió la revancha', 'Catedrales de hormigón y luz', 'Radio pirata desde el fondo del mar', 'Hay osos en la planta de arriba',
        'Cartografía de un calambre', 'Los relojes corren cuesta abajo', 'Perseguir trenes a la hora azul', 'Un oasis con vistas a la fábrica',
        'La sombra llegó primero a meta', 'Estática en el canal de los sueños', 'Todos los perros del camino', 'Electricidad para un bosque', 'Nadie riega los desiertos',
        'Los túneles también tienen ventanas', 'Cuaderno de bitácora sin barco', 'La vida secreta de los radios', 'Turbulencias en tierra firme',
        'El gimnasio que aprendió a volar', 'Las señales mentían un poco', 'Pulso firme, manos de nieve', 'El día que callaron los altavoces',
        'Villancicos para una etapa de potencia', 'Arqueología de un amplificador', 'Faros largos contra la niebla', 'El puente se acuerda de todos',
        'Vendo paraguas en Saturno', 'Cien maneras de cruzar un río', 'Donde duermen los autobuses', 'La cuesta no era tan amable', 'Meteorología del corazón',
        'Una grieta en el mediodía', 'Motores que hablan en sueños', 'Los pájaros conocen un atajo', 'Habitaciones con el techo de tormenta', 'Cables bajo la nieve',
        'Inventario de cosas que brillan', 'El norte se ha movido', 'Quinta planta, sin barandilla', 'Cronómetro contra luna llena', 'Volcanes en hora punta',
        'Las olas no piden permiso', 'Un piano cuesta abajo', 'Sudor, sal y satélites', 'La ciudad respira por las rejillas', 'Prohibido mirar atrás en los puertos',
        'Dinosaurios en el arcén', 'Carretera secundaria a Júpiter', 'Se busca horizonte en buen estado', 'Los molinos ganaron aquella vez',
        'Tres planetas y un plato pequeño', 'Manual de vuelo para piernas cansadas', 'Un gato duerme sobre el sintetizador', 'Partida guardada antes del jefe final',
        'Niebla en el último nivel', 'Hemos perdido el mando de la Luna', 'Rascacielos hechos de lluvia', 'Tu sombra pedalea mejor que tú',
        'El mapa terminaba en una mancha de café', 'Eclipse en la fila de atrás', 'Las farolas nos cuentan en voz baja', 'Ningún invierno es plano',
        'La cordillera cabe en un bolsillo', 'Paisaje con antenas y caballos', 'Cadena suelta, cielo abierto', 'Los truenos llegan tarde a todo',
        'Una brújula que señala hacia arriba', 'Aquel verano sin marchas', 'Submarinos en la piscina municipal', '¿Quién dejó encendida la tormenta?'
    ],
    epica: [
        'Siete segundos antes del trueno', 'Instrucciones para no rendirse', 'Nadie ha visto el final del túnel', 'Órbita baja, corazón alto',
        'La montaña no sabe tu nombre', 'Gravedad, vieja amiga', 'Y entonces se encendieron los Alpes', 'Las montañas también tiemblan', 'Un ejército de luciérnagas',
        'Supernova en el garaje', 'Cantamos aunque no hubiera música', 'El puerto que no salía en los mapas', 'Nosotros contra el horizonte',
        'Mil ventanas abiertas de golpe', 'Derribamos el invierno a pedaladas', 'La cima estaba más arriba', 'Trescientos vatios de esperanza',
        'El cielo se partió en do menor', 'Gritarle al viento hasta que gire', 'Hasta que ardan los mapas', 'Todo el mar en una sola ola', 'La última curva era mentira',
        'El día que rugió la meseta', 'Ni un paso atrás, ni un piñón menos'
    ],
    calma: [
        'Volveremos cuando amanezca', 'El faro sigue encendido', 'Cenizas de un verano eléctrico', 'Los satélites también se cansan', 'Después del último repecho',
        'La luz tardó años en llegar', 'El último tren no paraba aquí', 'Las toallas saben nuestro secreto', 'Dejar la bici contra el cielo',
        'Nieve cayendo sobre un aparcamiento', 'Ya no queda nadie en la pista', 'Aquí se oye crecer la hierba', 'La marea devolvió las llaves',
        'Un banco frente al mar en febrero', 'Despacio, que la noche es larga', 'Luces de un pueblo a lo lejos', 'El silencio después de los aplausos',
        'Agua fría y buenas noticias', 'Siesta en la cara oculta de la Luna', 'Quedó una luz en la cocina', 'Bajar sin tocar los frenos',
        'Todo lo que no dijimos en la cumbre', 'Ropa tendida en otra galaxia', 'Volver a casa por el camino largo'
    ]
};
const PAPELES = { calentar: 'Calentamiento', rodar: 'Ritmo sostenido', series: 'Ataques con respiro', epica: 'Crescendo y ataque final', calma: 'Vuelta a la calma' };

// Partes de cada papel: [tipo, compases, nivel de esfuerzo al empezar y al acabar (0-1)].
function plantilla(papel, respiro) {
    return {
        calentar: [['arranque', 16, 0, 0.1], ['subida', 32, 0.2, 0.5], ['rodar', 24, 0.5, 0.5], ['salida', 8, 0.25, 0.25]],
        rodar: [['arranque', 8, 0.3, 0.3], ['subida', 24, 0.45, 0.65], ['rodar', 48, 0.68, 0.68], ['ataque', 24, 0.84, 0.84], ['salida', 8, 0.3, 0.3]],
        series: [['arranque', 8, 0.25, 0.25], ['subida', 24, 0.45, 0.7], ['ataque', 24, 0.88, 0.88], ['respiro', respiro, 0.18, 0.18], ['remonte', 8, 0.65, 0.65],
            ['ataque', 24, 0.92, 0.92], ['respiro', respiro, 0.18, 0.18], ['remonte', 16, 0.6, 0.8], ['final', 24, 1, 1], ['salida', 8, 0.25, 0.25]],
        epica: [['arranque', 16, 0.2, 0.3], ['subida', 40, 0.4, 0.7], ['ataque', 32, 0.86, 0.86], ['respiro', respiro + 8, 0.2, 0.2], ['remonte', 16, 0.55, 0.8], ['final', 32, 1, 1], ['salida', 8, 0.25, 0.25]],
        calma: [['flotar', 32, 0.25, 0.1], ['salida', 16, 0.05, 0.05]]
    }[papel];
}
// Cuánto puede encoger o crecer cada tipo de parte para clavar la duración.
const MARGEN = { arranque: [8, 24], subida: [16, 48], rodar: [16, 72], ataque: [16, 40], respiro: [8, 32], final: [16, 40], flotar: [16, 56] };

function recetaPieza(papel, pedal, op, azar) {
    const cerca = (a, b) => a + azar() * (b - a);
    // En subida, dos pulsos por pedalada (62-67 RPM); en llano, uno (84-94 RPM).
    const b0 = Math.round(pedal === 2 ? cerca(124, 129) : cerca(84, 88)), b1 = b0 + (pedal === 2 ? 4 : 3), b2 = b0 + (pedal === 2 ? 8 : 6);
    const techo = 72 + op.intensidad * 5, suelo = 47 + op.intensidad * 2 - op.recuperacion * 3;
    let bpm = b0;
    const partes = plantilla(papel, [8, 16, 24][op.recuperacion]).map(([tipo, c, n0, n1]) => {
        const fin = { subida: b1, ataque: b1, rodar: bpm, final: b2, remonte: b2, respiro: b0, flotar: b0, salida: b0, arranque: b0 }[tipo];
        const ini = tipo === 'respiro' || tipo === 'arranque' || tipo === 'final' || tipo === 'ataque' ? fin : bpm;
        bpm = fin;
        const e = n => { const v = suelo + n * (techo - suelo); return Math.round(papel === 'calma' ? Math.min(v, 55) : papel === 'calentar' ? Math.min(v, 70) : v); };
        return { tipo, c: pedal === 1 ? Math.max(8, Math.round(c / 12) * 8) : c, bpm: [ini, fin], esfuerzo: [e(n0), e(n1)] };
    });
    // El último ajuste de tempo de un remonte tiene que llegar al del ataque que viene detrás.
    partes.forEach((p, i) => { if (p.tipo === 'remonte' && partes[i + 1]) p.bpm[1] = partes[i + 1].bpm[0]; });
    const uno = n => Math.floor(azar() * n);
    return { papel, pedal, partes, arpegio: uno(4), bajo: uno(4), bateria: uno(2), solista: uno(2), intro: uno(2), semilla: 1 + uno(1e9) };
}

// Baraja los títulos de un tipo y da a cada semilla su propio puñado: al pedir otra mezcla
// tras otra, ninguno se repite hasta haber pasado por casi todos.
function repartirTitulos(tipo, cuantos, semilla) {
    const v = [...TITULOS[tipo]], mano = tipo === 'trabajo' ? 11 : 1, vueltas = Math.floor(v.length / mano);
    const azar = azarCon((Math.floor(semilla / vueltas) + 1) * 15485863 + v[0].length);
    for (let i = 0; i < 8; i++) azar();
    for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; }
    return v.slice(semilla % vueltas * mano).slice(0, cuantos);
}

function generarSesionMusical(op, C) {
    const azar = azarCon(op.semilla * 104729 + op.minutos * 31 + 7);
    for (let i = 0; i < 8; i++) azar();
    const barajar = v => { const r = [...v]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(azar() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

    // Papeles: calentar, trabajo, un gran final y volver a la calma.
    const medias = Math.max(1, Math.round((op.minutos - 9) / 4.6)), papeles = ['calentar'];
    for (let i = 0; i < medias; i++) {
        const peso = { rodar: 2.4 - op.intensidad * 0.3, series: 0.3 + op.intensidad * 0.4, epica: 1 };
        peso[papeles[papeles.length - 1]] = 0;
        if (i === medias - 1) peso.epica = 0;      // la siguiente ya lo es
        let x = azar() * Object.values(peso).reduce((a, b) => a + b, 0);
        papeles.push(Object.keys(peso).find(k => (x -= peso[k]) < 0) || 'rodar');
    }
    papeles.push('epica', 'calma');

    const titulos = [...repartirTitulos('calentar', 1, op.semilla), ...repartirTitulos('trabajo', medias, op.semilla), ...repartirTitulos('epica', 1, op.semilla), ...repartirTitulos('calma', 1, op.semilla)];
    for (let i = 0; i < 31; i++) azar();      // los títulos gastaban este azar: así cada semilla conserva su música
    const motivos = [];
    while (motivos.length < papeles.length) { const m = barajar(C.MOTIVOS.map((_, i) => i)); if (m[0] === motivos[motivos.length - 1]) m.reverse(); motivos.push(...m); }
    let tono = Math.floor(azar() * 7) - 3, llano = azar() < 0.5;
    const recetas = papeles.map((papel, i) => {
        // Terreno mixto: se alternan llano y subida, y el gran final siempre es cuesta arriba.
        let pedal = op.terreno === 'escalada' ? 2 : 1;
        if (op.terreno === 'mixto') { pedal = papel === 'calentar' || papel === 'calma' ? 1 : i === papeles.length - 2 ? 2 : llano ? 1 : 2; llano = !llano; }
        // Cambios de tonalidad entre vecinas, para que los fundidos no choquen.
        const saltos = [5, -5, 2, -2].filter(s => tono + s >= -3 && tono + s <= 4);
        if (i) tono += saltos[Math.floor(azar() * saltos.length)];
        return { ...recetaPieza(papel, pedal, op, azar), nombre: titulos[i], motivo: motivos[i], tono };
    });
    // Cada pieza se despide al tempo con el que entra la siguiente, si comparten terreno.
    recetas.forEach((r, i) => { const s = recetas[i + 1]; if (s && s.pedal === r.pedal) r.partes[r.partes.length - 1].bpm[1] = s.partes[0].bpm[0]; });

    const duracion = () => recetas.reduce((s, r, i) => { const l = limitesPieza(op, recetas, i, C); return s + l.salida - l.entrada; }, 0);
    // Se alargan o acortan partes, de ocho en ocho compases, hasta acercarse a lo pedido.
    let falta = op.minutos * 60 - duracion();
    for (let v = 0; v < 400 && Math.abs(falta) > 6; v++) {
        const r = recetas[Math.floor(azar() * recetas.length)], g = r.partes[Math.floor(azar() * r.partes.length)], m = MARGEN[g.tipo];
        const paso = g.tipo === 'flotar' ? 4 : 8, c = g.c + Math.sign(falta) * paso, seg = Math.sign(falta) * paso * 240 / (g.bpm[0] + g.bpm[1]) * 2;
        if (!m || c < m[0] || c > m[1] || Math.abs(falta - seg) >= Math.abs(falta)) continue;
        g.c = c;
        falta = op.minutos * 60 - duracion();
    }
    return montarSesionMusical(op, recetas, C);
}

// Una pieza sale antes de su final si detrás viene otra, para dejar sitio al fundido.
function limitesPieza(op, recetas, i, C) {
    const p = C.planear(recetas[i]), n = p.pulsos - (i < recetas.length - 1 ? op.pedaladas * recetas[i].pedal : 0);
    return { p, entrada: p.T[0], salida: p.T[n] };
}

// Sesión a partir de sus recetas, recién hechas o leídas de un archivo.
function montarSesionMusical(op, recetas, C) {
    let t = 0;
    const canciones = recetas.map((receta, i) => {
        const { p, entrada, salida } = limitesPieza(op, recetas, i, C), tramos = [];
        for (const x of p.tramos) {
            if (x.a >= salida - 1) continue;
            const b = Math.min(x.b, salida), ant = tramos[tramos.length - 1];
            if (ant && Math.abs(ant.esfuerzo - x.esfuerzo) < 3 && Math.abs(ant.rpm[1] - x.rpm[0]) < 1) { ant.b = b; ant.rpm = [ant.rpm[0], x.rpm[1]]; }
            else tramos.push({ a: x.a, b, esfuerzo: x.esfuerzo, rpm: [...x.rpm] });
        }
        const partes = receta.partes, c = {
            generada: true, receta, nombre: receta.nombre, papel: PAPELES[receta.papel], dur: p.dur, golpes: p.T.slice(0, -1), estable: 1, tempo: 1, ganancia: 1,
            bpm: (p.pulsos - 1) * 60 / (p.T[p.pulsos - 1] - p.T[0]), bpmInicio: partes[0].bpm[0], bpmFin: partes[partes.length - 1].bpm[1],
            energia: { inicio: entrada, fin: salida, curva: [] }, entrada, salida, tramos, t0: t
        };
        t += salida - entrada;
        return c;
    });
    const plano = canciones.flatMap((c, i) => c.tramos.map(x => ({ cancion: i, esfuerzo: x.esfuerzo, rpm: Math.round((x.rpm[0] + x.rpm[1]) / 2), t: c.t0 + x.a - c.entrada, dur: x.b - x.a })));
    return {
        op: { ...op }, generada: true, canciones, tramos: plano, dur: t, falta: 0,
        zonas: ZONAS.map((_, z) => plano.filter(p => indiceZona(p.esfuerzo) === z).reduce((s, p) => s + p.dur, 0)),
        media: Math.round(plano.reduce((s, p) => s + p.esfuerzo * p.dur, 0) / t)
    };
}

if (typeof module !== 'undefined') module.exports = { generarSesionMusical, montarSesionMusical, recetaPieza, TITULOS, PAPELES };
