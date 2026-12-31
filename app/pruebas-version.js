// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba que todo lo que pide la página se puede guardar para usarla sin conexión:
//   node pruebas-version.js
// y que las notas de «novedades.json», las que se leen antes de actualizar, están completas y en orden.
// Con «--publicada <web>» exige además una nota nueva si la app ha cambiado respecto a la que hay publicada.
// Con «--sellar» apunta además en sw.js los archivos y la versión. Lo hace GitHub antes de publicar;
// a mano solo hace falta para publicar la app en otro sitio.
const fs = require('fs'), path = require('path');
const de = f => fs.readFileSync(path.join(__dirname, f));
const huella = d => require('crypto').createHash('sha256').update(d).digest('hex').slice(0, 20);

const sw = de('sw.js').toString(), hueco = /const VERSION = .*\nconst ARCHIVOS = .*\n/;
if (!hueco.test(sw)) throw new Error('sw.js no tiene dónde apuntar la versión');
const nombres = fs.readdirSync(__dirname).filter(f => !/^(pruebas.*|sw\.js|compartir\.png|voz-.*\.mp3)$/.test(f) && !f.startsWith('.')).sort();
const archivos = Object.fromEntries(nombres.map(f => [f, huella(de(f))]));
const version = huella(JSON.stringify(archivos) + sw.replace(hueco, '')).slice(0, 10);

const pide = [...de('index.html').toString().matchAll(/(?:src|href)="([^":#?]+)"/g)].map(m => m[1]).concat(JSON.parse(de('manifest.json')).icons.map(i => i.src));
const faltan = pide.filter(f => !archivos[f]);
if (faltan.length) { console.log('FALLO: no se guardan ' + faltan.join(', ')); process.exit(1); }

// Las voces no se guardan de entrada: cada una se baja al elegirla. Tienen que estar y ser las que dice voces.js.
for (const { archivo, huella: suya } of Object.values(require('./voces.js').VOCES)) if (!fs.existsSync(path.join(__dirname, archivo)) || !huella(de(archivo)).startsWith(suya)) { console.log(`FALLO: ${archivo} no es el que dice voces.js`); process.exit(1); }

const notas = JSON.parse(de('novedades.json')), fallos = [];
notas.forEach((n, i) => {
    const [a, b] = String(n.version).split('.').map(Number), sig = notas[i + 1];
    if (!/^\d+\.\d+$/.test(n.version) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(n.fecha) || isNaN(new Date(n.fecha))) fallos.push(`la versión ${n.version} no tiene bien el número o la fecha`);
    if (!n.titulo || !n.cambios?.length || n.cambios.some(([tipo, texto]) => !['nuevo', 'mejora', 'arreglo'].includes(tipo) || !texto)) fallos.push(`la nota de la ${n.version} está incompleta`);
    if (sig) { const [c, d] = sig.version.split('.').map(Number); if (a < c || a === c && b <= d || n.fecha < sig.fecha) fallos.push(`la ${n.version} no va después de la ${sig.version}`); }
});
if (fallos.length) { console.log('FALLO en novedades.json: ' + fallos.join('; ')); process.exit(1); }

const sellar = process.argv.includes('--sellar');
if (sellar) fs.writeFileSync(path.join(__dirname, 'sw.js'), sw.replace(hueco, () => `const VERSION = '${version}';\nconst ARCHIVOS = ${JSON.stringify(archivos)};\n`));
console.log(`Versión ${notas[0].version} (${version}), con ${nombres.length} archivos${sellar ? ', apuntada en sw.js' : ''}`);

const web = process.argv[process.argv.indexOf('--publicada') + 1];
if (process.argv.includes('--publicada')) (async () => {
    const leer = f => fetch(`${web.replace(/\/$/, '')}/${f}?v=${Date.now()}`).then(r => r.ok ? r.text() : Promise.reject(new Error(`${f}: ${r.status}`)));
    let sw, suyas;
    try { sw = await leer('sw.js'); suyas = JSON.parse(await leer('novedades.json')); }
    catch (e) { console.log(`Sin comparar con la web publicada (${e.message})`); return; }     // primera publicación o sin conexión
    if (!sw.includes(`'${version}'`) && suyas[0].version === notas[0].version) {
        console.log(`FALLO: la app ha cambiado, pero la web ya tiene la versión ${notas[0].version}. Añade una nota a app/novedades.json con el número siguiente.`);
        process.exit(1);
    }
    console.log(`Publicada: ${suyas[0].version}`);
})();
