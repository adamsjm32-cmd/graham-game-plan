import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['game.js'], bundle: true, minify: true, format: 'iife', target: ['safari15'], write: false, legalComments: 'none' });
const f = w => fs.readFileSync(`node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-${w}-italic.woff2`).toString('base64');
const font = [600, 700, 800].map(w => `@font-face{font-family:Ride;font-style:italic;font-weight:${w};src:url(data:font/woff2;base64,${f(w)}) format("woff2")}`).join('');
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = fs.readFileSync('page.html', 'utf8').replace('/*CSS*/', () => font + fs.readFileSync('style.css', 'utf8')).replace('/*JS*/', () => js);
fs.writeFileSync('../index.html', html); console.log((html.length / 1024 | 0) + ' KB');
