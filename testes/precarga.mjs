// Lista os módulos de cada página no HTML, para o navegador baixar todos de uma vez em vez de descobrir um por um.
// Uso: node testes/precarga.mjs (só confere) ou node testes/precarga.mjs --grava
import { readFileSync, writeFileSync } from 'node:fs';
const fecho = f => { const vistos = new Set(), anda = m => { if (vistos.has(m)) return; vistos.add(m); if (m === 'firebase.js') return;
  for (const [, x] of readFileSync('js/' + m, 'utf8').matchAll(/^import [^\n]*?from '\.\/([\w-]+\.js)'/gm)) anda(x); }; anda(f); return [...vistos]; };
let errado = false;
for (const pag of ['index', 'comecar', 'entrar', 'membros', 'certificado']) {
  const arq = pag + '.html', html = readFileSync(arq, 'utf8'), dono = html.match(/type="module" src="js\/([\w-]+\.js)"/)[1];
  const certo = html.replace(/<link rel="modulepreload"[^\n]*\n/g, '').replace('<link rel="stylesheet" href="estilo.css">', fecho(dono).map(m => `<link rel="modulepreload" href="js/${m}">\n`).join('') + '<link rel="stylesheet" href="estilo.css">');
  if (certo === html) continue;
  if (process.argv.includes('--grava')) writeFileSync(arq, certo); else { errado = true; console.error(`${arq}: a lista de módulos mudou. Rode node testes/precarga.mjs --grava`); }
}
process.exit(errado ? 1 : 0);
