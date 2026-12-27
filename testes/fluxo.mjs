// Percorre o site inteiro num navegador de verdade, contra os emuladores. Uso: npm run test:fluxo
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import assert from 'node:assert/strict';

const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = createServer(async (q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  try { const f = await readFile('.' + (p === '/' ? '/index.html' : p)); r.setHeader('content-type', TIPOS[extname(p)] || 'text/html'); r.end(f); } catch { r.statusCode = 404; r.end(); }
}).listen(5599);
const B = 'http://localhost:5599/', FOTOS = process.env.FOTOS || '/tmp/fotos';
await mkdir(FOTOS, { recursive: true });
const FS = 'http://127.0.0.1:8080/v1/projects/demo-zerei/databases/(default)/documents/';
const dono = (p, fields) => fetch(FS + p, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ fields }) }).then(r => assert.ok(r.ok, p));

const nav = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const erros = [];
const pessoa = async (largura = 1200) => {
  const p = await (await nav.newContext({ viewport: { width: largura, height: 850 }, locale: 'pt-BR' })).newPage();
  p.setDefaultTimeout(9000);
  p.on('pageerror', e => erros.push(e.message));
  p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load resource/.test(m.text()) && erros.push(m.text()));
  return p;
};
const foto = (p, n) => p.screenshot({ path: `${FOTOS}/${n}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
const semRolagem = async (p, n) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'rolagem lateral em ' + n);
const criar = async (p, nome, email) => {
  await p.goto(B + 'entrar.html?novo=1');
  await p.fill('#nome', nome); await p.fill('#email', email); await p.fill('#senha', 'teste-123');
  await p.click('#olho'); assert.equal(await p.getAttribute('#senha', 'type'), 'text'); await foto(p, 'entrar');
  await p.click('#olho'); assert.equal(await p.getAttribute('#senha', 'type'), 'password');
  await p.click('#enviar'); await p.waitForURL(/membros/); await p.waitForSelector('h1');
};
const toast = async (p, t) => { await p.waitForFunction(x => document.querySelector('#aviso')?.textContent.includes(x), t); await p.evaluate(() => document.querySelector('#aviso').textContent = ''); };

try {
  // Admin
  const adm = await pessoa();
  await criar(adm, 'Chefe Teste', 'chefe@teste.com');
  await adm.goto(B + 'admin.html');
  await adm.waitForSelector('text=Só para admin');
  const uid = await adm.evaluate(async () => (await import('./js/base.js')).auth.currentUser.uid);
  await dono('admins/' + uid, {});
  await adm.reload();
  await adm.click('#novo'); await adm.fill('#nt', 'Excel do zero ao avançado'); await adm.click('#dnovo .btn:not(.claro)');
  await adm.waitForSelector('#f');
  await adm.fill('[name=resumo]', 'Seu primeiro emprego é numa loja de festas. Aprenda Excel salvando o dia dela.');
  await adm.fill('[name=preco]', '1.197,50'); await adm.selectOption('[name=status]', 'publicado');
  for (const t of ['Primeiro dia', 'Fórmulas que trabalham']) { await adm.click('#mais'); await adm.fill('#mods .modulo:last-child [data-c=titulo]', t); }
  await writeFile('/tmp/fase.html', '<h1 id="x">fase</h1><script>document.getElementById("x").textContent="fase rodando"</script>');
  await adm.setInputFiles('.modulo[data-i="0"] input[type=file]', '/tmp/fase.html');
  await adm.setInputFiles('.modulo[data-i="1"] input[type=file]', '/tmp/fase.html');
  await adm.check('.modulo[data-i="0"] [data-c=gratis]');
  await foto(adm, 'admin-curso');
  await adm.click('#f button:has-text("Salvar curso")'); await toast(adm, 'Curso salvo');
  await adm.click('#abas a[href="#site"]'); await adm.waitForSelector('#fs');
  await adm.fill('[name=mensal_preco]', '39,90'); await adm.check('[name=mensal_ativo]');
  await adm.fill('[name=anual_preco]', '297'); await adm.check('[name=anual_ativo]');
  await adm.click('#fs .btn'); await toast(adm, 'Site atualizado');

  // Visitante
  const v = await pessoa();
  await v.goto(B); await v.waitForSelector('.curso h3'); await v.waitForSelector('#planos:not([hidden])');
  assert.match(await v.textContent('.curso .valor'), /1\.197,50/);
  await foto(v, 'vitrine');
  await v.setViewportSize({ width: 980, height: 700 });
  assert.ok(await v.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return r('.curso .capa').right <= r('.curso .corpo').left + 1; }), 'capa por cima do texto');
  await v.locator('.curso').screenshot({ path: FOTOS + '/cartao.png' });
  const cel = await pessoa(390);
  await cel.goto(B); await cel.waitForSelector('.curso h3'); await foto(cel, 'vitrine-celular'); await semRolagem(cel, 'vitrine');

  // Aluno
  const al = await pessoa(390);
  await criar(al, 'Ana Lima', 'ana@teste.com');
  await al.waitForSelector('text=Sua estante ainda está vazia'); await foto(al, 'aluno-vazio'); await semRolagem(al, 'meus cursos');
  await al.goto(B + 'membros.html#curso/excel-do-zero-ao-avancado'); await al.reload();
  await al.waitForSelector('text=Jogar grátis'); await foto(al, 'aluno-curso'); await semRolagem(al, 'curso');
  await al.click('text=Jogar grátis');
  await al.frameLocator('iframe').locator('text=fase rodando').waitFor();
  const m2 = await al.evaluate(async () => { const b = await import('./js/base.js'); const c = await b.ler('cursos', 'excel-do-zero-ao-avancado'); try { await b.ler('cursos', c.id, 'conteudo', c.modulos[1].id); return 'abriu'; } catch (e) { return e.code; } });
  assert.equal(m2, 'permission-denied');
  await al.goto(B + 'membros.html#curso/excel-do-zero-ao-avancado');
  await al.click('#pede'); await al.click('dialog [value=sim]'); await toast(al, 'Pedido registrado');
  await al.goto(B + 'membros.html#assinatura');
  await al.click('[data-plano=mensal]'); await al.click('dialog [value=sim]'); await toast(al, 'Pedido registrado');

  // Admin libera
  await adm.goto(B + 'admin.html#pedidos'); await adm.waitForSelector('[data-sim]'); await foto(adm, 'admin-pedidos');
  for (let i = 2; i; i--) { await adm.click('[data-sim]'); await adm.waitForFunction(n => document.querySelectorAll('[data-sim]').length === n, i - 1); }
  await adm.goto(B + 'admin.html#alunos'); await adm.waitForSelector('text=Assinante'); await foto(adm, 'admin-alunos');
  await adm.click('li:has-text("ana@") [data-u]'); await adm.waitForSelector('#dal[open]'); await adm.screenshot({ path: FOTOS + '/admin-acesso.jpg' });
  await adm.click('#dal .btn:not(.claro)'); await toast(adm, 'Acesso atualizado');

  // Aluno agora tem tudo, cancela e continua com acesso
  await al.goto(B + 'membros.html#cursos'); await al.reload();
  await al.waitForSelector('text=Seu para sempre'); await foto(al, 'aluno-cursos');
  await al.click('.curso'); await al.click('li:nth-child(2) >> text=Jogar'); await al.frameLocator('iframe').locator('text=fase rodando').waitFor();
  await al.goto(B + 'membros.html#assinatura'); await al.click('#cancela'); await al.click('dialog [value=sim]');
  await al.waitForSelector('text=Cancelamento pedido'); await foto(al, 'aluno-assinatura'); await semRolagem(al, 'assinatura');
  await al.goto(B + 'membros.html#conta'); await al.fill('#nome', 'Ana Souza'); await al.click('#perfil .btn'); await toast(al, 'Nome salvo');
  for (const h of ['cursos', 'alunos', 'pedidos', 'site', 'curso/excel-do-zero-ao-avancado']) { await adm.setViewportSize({ width: 390, height: 850 }); await adm.goto(B + 'admin.html#' + h); await adm.waitForTimeout(500); await semRolagem(adm, 'admin ' + h); }
  assert.deepEqual(erros, []);
  console.log('FLUXO OK');
} catch (e) {
  console.error('FALHOU', e, erros);
  for (const [i, c] of nav.contexts().entries()) await c.pages()[0]?.screenshot({ path: `${FOTOS}/falha-${i}.png` });
  process.exitCode = 1;
} finally { await nav.close(); srv.close(); }
