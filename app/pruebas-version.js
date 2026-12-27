// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Comprueba que sw.js lleva la huella de todos los archivos de la app: sin eso, nadie se enteraría de una versión nueva.
//   node pruebas-version.js            lo comprueba
//   node pruebas-version.js --sellar   apunta en sw.js los archivos tal como están
const fs = require('fs'), path = require('path');
const de = f => fs.readFileSync(path.join(__dirname, f));
const huella = d => require('crypto').createHash('sha256').update(d).digest('hex').slice(0, 20);

const nombres = fs.readdirSync(__dirname).filter(f => !/^(pruebas.*|sw\.js|compartir\.png)$/.test(f) && !f.startsWith('.')).sort();
const archivos = Object.fromEntries(nombres.map(f => [f, huella(de(f))]));
const lineas = `const VERSION = '${huella(JSON.stringify(archivos)).slice(0, 10)}';\nconst ARCHIVOS = ${JSON.stringify(archivos)};\n`;
const sw = de('sw.js').toString(), hueco = /const VERSION = .*\nconst ARCHIVOS = .*\n/;
if (!hueco.test(sw)) throw new Error('sw.js no tiene dónde apuntar la versión');

if (process.argv.includes('--sellar')) fs.writeFileSync(path.join(__dirname, 'sw.js'), sw.replace(hueco, () => lineas));
else if (!sw.includes(lineas)) {
    console.log('FALLO: la app ha cambiado y sw.js no lo sabe. Ejecuta «node app/pruebas-version.js --sellar».');
    process.exit(1);
}
// Todo lo que pide la página tiene que estar guardado, o fallaría sin conexión.
const pide = [...de('index.html').toString().matchAll(/(?:src|href)="([^":#?]+)"/g)].map(m => m[1]).concat(JSON.parse(de('manifest.json')).icons.map(i => i.src));
const faltan = pide.filter(f => !archivos[f]);
if (faltan.length) { console.log('FALLO: no se guardan ' + faltan.join(', ')); process.exit(1); }
console.log(`Versión ${lineas.match(/'(.*?)'/)[1]}, con ${nombres.length} archivos`);
