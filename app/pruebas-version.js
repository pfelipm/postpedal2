// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba que todo lo que pide la página se puede guardar para usarla sin conexión:
//   node pruebas-version.js
// Con «--sellar» apunta además en sw.js los archivos y la versión. Lo hace GitHub antes de publicar;
// a mano solo hace falta para publicar la app en otro sitio.
const fs = require('fs'), path = require('path');
const de = f => fs.readFileSync(path.join(__dirname, f));
const huella = d => require('crypto').createHash('sha256').update(d).digest('hex').slice(0, 20);

const sw = de('sw.js').toString(), hueco = /const VERSION = .*\nconst ARCHIVOS = .*\n/;
if (!hueco.test(sw)) throw new Error('sw.js no tiene dónde apuntar la versión');
const nombres = fs.readdirSync(__dirname).filter(f => !/^(pruebas.*|sw\.js|compartir\.png)$/.test(f) && !f.startsWith('.')).sort();
const archivos = Object.fromEntries(nombres.map(f => [f, huella(de(f))]));
const version = huella(JSON.stringify(archivos) + sw.replace(hueco, '')).slice(0, 10);

const pide = [...de('index.html').toString().matchAll(/(?:src|href)="([^":#?]+)"/g)].map(m => m[1]).concat(JSON.parse(de('manifest.json')).icons.map(i => i.src));
const faltan = pide.filter(f => !archivos[f]);
if (faltan.length) { console.log('FALLO: no se guardan ' + faltan.join(', ')); process.exit(1); }

const sellar = process.argv.includes('--sellar');
if (sellar) fs.writeFileSync(path.join(__dirname, 'sw.js'), sw.replace(hueco, () => `const VERSION = '${version}';\nconst ARCHIVOS = ${JSON.stringify(archivos)};\n`));
console.log(`Versión ${version}, con ${nombres.length} archivos${sellar ? ', apuntada en sw.js' : ''}`);
