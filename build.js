// Tek dosyalık paket: node build.js → dist/arena-tek.js
const fs = require('fs');
const P = {}; for (const f of ['index.html', 'manifest.json', 'icon.svg', 'sw.js']) P['/' + f] = fs.readFileSync('public/' + f, 'utf8');
const mod = n => fs.readFileSync(n + '.js', 'utf8');
let out = `'use strict';\n// Arena — tek dosya. Çalıştır: node arena-tek.js (PORT ortam değişkeni desteklenir)\nglobal.__PUBLIC = ${JSON.stringify(P)};\nconst __M = {};\nconst __req = n => (n === './engine' ? __M.engine : n === './game' ? __M.game : require(n));\n`;
for (const n of ['engine', 'game']) out += `__M.${n} = (function () { const module = { exports: {} }; const exports = module.exports; const require = __req;\n${mod(n)}\nreturn module.exports; })();\n`;
out += `(function () { const require = __req;\n${mod('server')}\n})();\n`;
fs.mkdirSync('dist', { recursive: true }); fs.writeFileSync('dist/arena-tek.js', out);
console.log('dist/arena-tek.js', (out.length / 1024).toFixed(0) + ' KB');
