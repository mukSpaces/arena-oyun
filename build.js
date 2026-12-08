// Tek dosyalık paket: node build.js → dist/adana-poly-tek.js
const fs = require('fs');
const P = {}; for (const f of ['index.html', 'manifest.json', 'icon.svg', 'sw.js', 'style.css', 'sfx.js', 'app.js', 'sheets.js']) P['/' + f] = fs.readFileSync('public/' + f, 'utf8');
for (const f of ['icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) P['/' + f] = { b64: fs.readFileSync('public/' + f).toString('base64') };
const mod = n => fs.readFileSync(n + '.js', 'utf8');
let out = `'use strict';\n// Adana-Poly — tek dosya. Çalıştır: node adana-poly-tek.js (PORT ortam değişkeni desteklenir)\nglobal.__PUBLIC = ${JSON.stringify(P)};\nconst __M = {};\nconst __req = n => (n === './engine' ? __M.engine : n === './game' ? __M.game : require(n));\n`;
for (const n of ['engine', 'game']) out += `__M.${n} = (function () { const module = { exports: {} }; const exports = module.exports; const require = __req;\n${mod(n)}\nreturn module.exports; })();\n`;
out += `(function () { const require = __req;\n${mod('server')}\n})();\n`;
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/adana-poly-tek.js', out);
console.log('dist/adana-poly-tek.js', (out.length / 1024).toFixed(0) + ' KB');
