// Percorre o site inteiro num navegador de verdade, contra os emuladores. Uso: npm run test:fluxo
import { chromium } from 'playwright-core';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';

const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp' };
const srv = createServer(async (q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  try { const f = await readFile('.' + (p === '/' ? '/index.html' : extname(p) ? p : p + '.html')); r.setHeader('content-type', TIPOS[extname(p)] || 'text/html'); r.end(f); } catch { r.statusCode = 404; r.end(); }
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
const criar = async (p, nome, email, idade = '18 anos ou mais') => {
  await p.goto(B + 'entrar.html?novo=1');
  await p.fill('#nome', nome); await p.fill('#email', email); await p.fill('#senha', 'teste-123');
  await p.click('#olho'); assert.equal(await p.getAttribute('#senha', 'type'), 'text'); await foto(p, 'entrar');
  await p.click('#olho'); assert.equal(await p.getAttribute('#senha', 'type'), 'password');
  await p.click('#enviar'); await p.waitForURL(/membros/); await p.waitForSelector('text=Quantos anos você tem?'); await p.screenshot({ path: FOTOS + '/idade.png' }); await p.click(`dialog >> text=${idade}`); await p.waitForSelector('h1');
  assert.equal(await p.evaluate(() => document.documentElement.dataset.tema), idade.startsWith('18') ? 'pro' : 'pixel');
};
const toast = async (p, t) => { await p.waitForFunction(x => document.querySelector('#aviso')?.textContent.includes(x), t); await p.evaluate(() => document.querySelector('#aviso').textContent = ''); };

try {
  // Admin
  const adm = await pessoa();
  await criar(adm, 'Chefe Teste', 'chefe@teste.com');
  // Sem conta, ou com conta comum, o endereço do painel é uma página que não existe
  const fora = await pessoa(), pediu = []; fora.on('request', r => pediu.push(r.url()));
  for (const p of [fora, adm]) { await p.goto(B + 'admin.html'); await p.waitForSelector('text=Página não encontrada'); assert.equal(await p.locator('#abas').count(), 0); assert.equal(await p.title(), 'Página não encontrada'); assert.ok(!/admin|painel da|pedidos|alunos/i.test(await p.evaluate(() => document.title + document.body.innerText))); }
  assert.ok(!pediu.some(x => x.endsWith('js/admin.js'))); await foto(fora, 'nao-encontrada'); await fora.close();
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
  // Envio em lote: troca o módulo 2 e cria o 3, com um jogo que salva progresso
  const ops = JSON.stringify([{ id: 'visual', titulo: 'Visual da planilha', texto: 'Escolha como a planilha aparece.', padrao: 'zerei', itens: [{ v: 'zerei', t: 'Estilo Zerei' }, { v: 'excel', t: 'Parecido com o Excel' }] }]).replaceAll('"', '&quot;');
  const jogo = n => `<!doctype html>${n === 2 ? '<meta name="zerei:teste" content="1">' : ''}<meta name="zerei:titulo" content="Módulo ${n}: Fase ${n}"><meta name="zerei:opcoes" content="${ops}"><h1 id="x"></h1><p id="k"></p><button id="tr" onclick="manda({ tipo: 'configurar', curso: { visual: 'zerei', invalido: 1 } })">trocar</button><button id="b">zerar</button><button id="lib" onclick="manda({ tipo: 'salvar', dados: d, comum: { t: 0 }, resumo: { feitas: 0, total: 4, liberado: true } })">passar</button><script>
    const manda = m => parent.postMessage({ zerei: 1, ...m }, '*'); let d = { n: 0 };
    onmessage = e => { if (e.data.config) k.textContent = JSON.stringify(e.data.config); if (e.data.tipo === 'estado') { d = e.data.dados || d; x.textContent = 'oi ' + e.data.nome + ', vezes ' + d.n + ', comum ' + (e.data.comum?.t || 0); } };
    b.onclick = () => { d.n++; manda({ tipo: 'salvar', dados: d, comum: { t: ${n} }, resumo: { feitas: 4, total: 4, estrelas: 3, concluido: true, nota: 9${n} } }); };
    manda({ tipo: 'pronto' });</script>`;
  for (const n of [2, 3]) await writeFile(`/tmp/modulo-${n}.html`, jogo(n));
  await adm.setInputFiles('#varios', ['/tmp/modulo-3.html', '/tmp/modulo-2.html']); await toast(adm, '2 arquivos prontos');
  assert.equal(await adm.inputValue('.modulo[data-i="2"] [data-c=titulo]'), 'Fase 3');
  await adm.check('[name=cativo]'); await adm.fill('[name=choras]', '40'); await adm.selectOption('#cmod', { label: '3. Fase 3' });
  await foto(adm, 'admin-curso');
  await adm.click('#f button:has-text("Salvar curso")'); await toast(adm, 'Curso salvo');
  // Pacote: atualiza um curso sem mexer no resto e cria outro "Em produção"
  const pacote = (nome, x) => writeFile(nome, gzipSync(JSON.stringify({ zerei: 'pacote', ...x }))), EX = 'excel-do-zero-ao-avancado', dados = id => adm.evaluate(async id => { const b = await import('./js/base.js'), c = await b.ler('cursos', id); return { ...c, htmls: c && await Promise.all(c.modulos.map(async m => (await b.ler('cursos', id, 'conteudo', m.id)).html)) }; }, id);
  const antes = await dados(EX), novos = ['<h1>fase rodando</h1><!-- nova -->', jogo(2), jogo(3)];
  await pacote('/tmp/p1.zerei', { id: EX, curso: { titulo: 'Outro nome' }, modulos: novos }); await pacote('/tmp/p2.zerei', { id: 'curso-novo', curso: { titulo: 'Curso novo', resumo: 'R', descricao: 'D', cor: 'azul', desenho: 'documento' }, modulos: [jogo(1)] }); await pacote('/tmp/p3.zerei', { id: EX, curso: { titulo: 'x' }, modulos: [jogo(1)] }); await writeFile('/tmp/p4.zerei', 'nada');
  await adm.goto(B + 'admin.html#cursos'); await adm.waitForSelector('#pacote', { state: 'attached' });
  await adm.setInputFiles('#pacote', '/tmp/p4.zerei'); await toast(adm, 'não é um pacote'); await adm.setInputFiles('#pacote', '/tmp/p3.zerei'); await toast(adm, 'tem menos módulos');
  await adm.setInputFiles('#pacote', '/tmp/p1.zerei'); await adm.waitForSelector('dialog:has-text("ninguém perde o progresso")'); await adm.click('dialog [value=sim]'); await toast(adm, 'Atualizado: Excel do zero ao avançado, 3 módulos conferidos');
  const depois = await dados(EX); assert.deepEqual(depois.htmls, novos); for (const k of ['titulo', 'preco', 'status', 'cor', 'certificado', 'resumo', 'opcoes']) assert.deepEqual(depois[k], antes[k], k); assert.deepEqual(depois.modulos.map(m => [m.id, m.gratis, m.titulo]), antes.modulos.map(m => [m.id, m.gratis, m.titulo]));
  await adm.setInputFiles('#pacote', '/tmp/p2.zerei'); await adm.waitForSelector('dialog:has-text("Em produção")'); await adm.click('dialog [value=sim]'); await toast(adm, 'No site: Curso novo, 1 módulo conferido'); await foto(adm, 'admin-cursos');
  const nv = await dados('curso-novo'); assert.equal(nv.status, 'em_breve'); assert.equal(nv.preco, null); assert.equal(nv.certificado.ativo, false); assert.equal(nv.desenho, 'documento');
  // Um pacote com dois cursos: atualiza um e cria o outro
  await pacote('/tmp/p5.zerei', { cursos: [{ id: EX, curso: { titulo: 'x' }, modulos: antes.htmls }, { id: 'outro-novo', curso: { titulo: 'Outro novo', desenho: 'slide' }, modulos: [jogo(1), jogo(2)] }] });
  await adm.setInputFiles('#pacote', '/tmp/p5.zerei'); await adm.waitForSelector('dialog:has-text("Instalar 2 cursos")'); await adm.click('dialog [value=sim]'); await toast(adm, 'Pronto: 2 cursos, 5 módulos conferidos');
  assert.deepEqual((await dados(EX)).htmls, antes.htmls); const on = await dados('outro-novo'); assert.equal(on.status, 'em_breve'); assert.equal(on.modulos.length, 2); assert.equal(on.ordem, nv.ordem + 1);
  await adm.click('li:has-text("Outro novo") a'); await adm.click('#apaga'); await adm.click('dialog [value=sim]'); await adm.waitForSelector('#novo');
  await adm.click('li:has-text("Curso novo") a'); await adm.click('#apaga'); await adm.click('dialog [value=sim]'); await adm.waitForSelector('#novo');
  await adm.click('#abas a[href="#site"]'); await adm.waitForSelector('#fs');
  const pl = (id, k) => `[data-id=${id}] [data-k=${k}]`;
  await adm.fill(pl('cursos-2', 'preco'), '39,90'); await adm.check(pl('cursos-2', 'ativo')); await adm.fill(pl('familia', 'preco'), '69,90'); await adm.check(pl('familia', 'ativo'));
  await adm.click('#maisPlano'); await adm.fill('.plano-ed:last-child [data-k=nome]', 'Tudo'); await adm.fill('.plano-ed:last-child [data-k=cursos]', '0'); await adm.fill('.plano-ed:last-child [data-k=preco]', '99'); await adm.check('.plano-ed:last-child [data-k=ativo]');
  await adm.click('#fs .btn:has-text("Salvar")'); await toast(adm, 'Site atualizado'); await foto(adm, 'admin-site');
  // Com as vendas fechadas, o preço aparece com o aviso e sem botão
  const w = await pessoa(); await w.goto(B); await w.waitForSelector('#planos:not([hidden])'); await w.waitForSelector('.curso h3'); assert.equal(await w.locator('text=sem juros').count(), 0); await w.waitForSelector('text=As vendas ainda não abriram'); assert.equal(await w.locator('#listaPlanos .btn').count(), 0); assert.equal(await w.locator('#listaPlanos .plano').count(), 3);
  await w.click('#tema'); await w.waitForSelector('html[data-tema=pro]'); await w.waitForSelector('.curso h3'); await w.waitForTimeout(500); await foto(w, 'vitrine-pro'); await w.setViewportSize({ width: 390, height: 850 }); await w.waitForTimeout(300); await foto(w, 'vitrine-pro-celular'); await semRolagem(w, 'vitrine profissional'); await w.click('#tema'); await w.waitForSelector('html[data-tema=pixel]');
  await adm.reload(); await adm.check('[name=vendas]'); await adm.fill('[name=contato]', 'oi@teste.com'); await adm.fill('[name=vendedor]', ''); await adm.click('#fs .btn:has-text("Salvar")'); await toast(adm, 'Para abrir as vendas');
  await adm.fill('[name=vendedor]', 'Loja Teste'); await adm.fill('[name=documento]', '00.000.000/0000-00'); await adm.fill('[name=endereco]', 'Rua A, 1, Cidade, UF'); await adm.click('#fs .btn:has-text("Salvar")'); await toast(adm, 'Site atualizado'); await foto(adm, 'admin-site');
  await w.goto(B); await w.waitForSelector('#vendedor:has-text("Vendido por Loja Teste, 00.000.000/0000-00, Rua A")'); await w.click('.rodape a:has-text("Termos de compra")'); await w.waitForSelector('#vendedor:has-text("Loja Teste")'); await w.waitForSelector('a[href="mailto:oi@teste.com"]'); await foto(w, 'termos'); await w.setViewportSize({ width: 390, height: 800 }); await semRolagem(w, 'termos'); await w.setViewportSize({ width: 1200, height: 850 });

  // Visitante
  const v = await pessoa();
  await v.goto(B); await v.waitForSelector('.curso h3'); await v.waitForSelector('text=No cartão, em 5x de R$ 239,50 sem juros'); await v.waitForSelector('#planos:not([hidden])');
  assert.match(await v.textContent('.curso .valor'), /1\.197,50/);
  for (const t of ['70', '4']) { await v.click(`.op:text-is("${t}")`); await v.click('text=Próxima pergunta'); } await v.click('text=3 horas'); await v.waitForSelector('text=Ainda não'); await v.click('text=10 segundos'); await v.click('text=Ver o resultado'); await v.waitForSelector('text=Você zerou a fase 0'); await v.waitForSelector('#listaPlanos .btn'); await foto(v, 'vitrine');
  await v.setViewportSize({ width: 980, height: 700 });
  assert.ok(await v.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return r('.curso .capa').right <= r('.curso .corpo').left + 1; }), 'capa por cima do texto');
  await v.locator('.curso').screenshot({ path: FOTOS + '/cartao.png' });
  const cel = await pessoa(390);
  await cel.goto(B); await cel.waitForSelector('.curso h3'); await foto(cel, 'vitrine-celular'); await semRolagem(cel, 'vitrine');

  // Aluno
  const al = await pessoa(390);
  await criar(al, 'Ana Lima', 'ana@teste.com', '12 a 17 anos');
  await al.goto(B + 'entrar.html?depois=membros%23vitrine'); await al.waitForURL(B + 'membros#vitrine'); await al.goto(B + 'index.html#duvidas'); await al.waitForURL(B + '#duvidas'); await al.goto(B + 'membros.html#cursos'); await al.waitForURL(B + 'membros#cursos'); // sem .html, e os links antigos valem
  await al.waitForSelector('text=Sua estante ainda está vazia'); await foto(al, 'aluno-vazio'); await semRolagem(al, 'meus cursos');
  await al.goto(B + 'membros.html#curso/excel-do-zero-ao-avancado'); await al.reload();
  await al.waitForSelector('a.no'); await foto(al, 'aluno-curso'); await semRolagem(al, 'curso');
  await al.waitForSelector('a.btn:has-text("Jogar um módulo grátis")'); assert.equal(await al.locator('a.no').count(), 1); // sem comprar, só o módulo 1 abre
  await al.click('a.no');
  await al.frameLocator('iframe').locator('text=fase rodando').waitFor();
  const m2 = await al.evaluate(async () => { const b = await import('./js/base.js'); const c = await b.ler('cursos', 'excel-do-zero-ao-avancado'); try { await b.ler('cursos', c.id, 'conteudo', c.modulos[1].id); return 'abriu'; } catch (e) { return e.code; } });
  assert.equal(m2, 'permission-denied');
  await al.goto(B + 'membros.html#curso/excel-do-zero-ao-avancado');
  await al.click('#pede'); await al.waitForSelector('dialog a[href="termos"]'); await al.click('dialog [value=sim]'); await toast(al, 'Pedido registrado');
  await al.goto(B + 'membros.html#assinatura');
  const tudo = await al.evaluate(async () => Object.entries((await (await import('./js/base.js')).ler('config', 'planos')).itens).find(([, x]) => x.nome === 'Tudo')[0]); await al.click(`[data-plano=${tudo}]`); await al.click('dialog [value=sim]'); await toast(al, 'Pedido registrado');

  // Admin libera
  await adm.goto(B + 'admin.html#pedidos'); await adm.waitForSelector('[data-sim]'); await foto(adm, 'admin-pedidos');
  for (let i = 2; i; i--) { await adm.click('[data-sim]'); await adm.waitForFunction(n => document.querySelectorAll('[data-sim]').length === n, i - 1); }
  await adm.goto(B + 'admin.html#alunos'); await adm.waitForSelector('text=Assinante'); await foto(adm, 'admin-alunos');
  await adm.click('li:has-text("ana@") [data-u]'); await adm.waitForSelector('#dal[open]'); await adm.screenshot({ path: FOTOS + '/admin-acesso.jpg' });
  await adm.click('#dal .btn:not(.claro)'); await toast(adm, 'Acesso atualizado');

  // Aluno agora tem tudo, cancela e continua com acesso
  await al.goto(B + 'membros.html#cursos'); await al.reload();
  await al.waitForSelector('text=Seu para sempre'); await foto(al, 'aluno-cursos');
  await al.click('text=Ver os módulos'); await al.waitForSelector('.caminho'); assert.equal(await al.locator('a.no:not(.fechado)').count(), 1); assert.equal(await al.locator('a.no.fechado').count(), 1); await al.click('button.no.fechado'); await toast(al, 'para abrir esta fase'); await foto(al, 'caminho'); await semRolagem(al, 'caminho'); await al.click('[data-modo=lista]'); await al.waitForSelector('.lista');
  const q = al.frameLocator('iframe'), voltar = () => al.click('.jogo a');
  // Aluno comum: o 2 está fechado e tem teste; o 3 ainda não tem teste, então nem pelo endereço
  assert.equal(await al.locator('.lista li:nth-child(3) .btn').count(), 0); assert.equal(await al.locator('#rev').count(), 0);
  const ids = await al.evaluate(async () => (await (await import('./js/base.js')).ler('cursos', 'excel-do-zero-ao-avancado')).modulos.map(m => m.id));
  await al.goto(B + 'membros.html#curso/excel-do-zero-ao-avancado/' + ids[2]); await al.waitForSelector('text=Este módulo ainda está fechado');
  await al.goto(B + 'membros.html#curso/excel-do-zero-ao-avancado'); await foto(al, 'lista-travada');
  await al.click('.lista li:nth-child(2) >> text=Já sei: fazer o teste'); await q.locator('#lib').click(); await al.waitForSelector('#salvo:text-is("Salvo")'); await voltar(); await al.waitForSelector('.lista li:nth-child(2) >> text=Jogar'); assert.equal(await al.locator('.lista li:nth-child(3) .btn').count(), 0);
  await al.click('.lista li:nth-child(2) >> text=Jogar');
  await q.locator('text=oi Ana, vezes 0, comum 0').waitFor(); await q.locator('#b').click(); await al.waitForSelector('#salvo:text-is("Salvo")');
  await q.locator('#b').click(); await voltar(); await al.waitForSelector('.lista li:nth-child(2):has-text("Zerado, nota 92")'); await foto(al, 'aluno-progresso'); await semRolagem(al, 'progresso');
  await al.click('.lista li:nth-child(2) .btn'); await q.locator('text=oi Ana, vezes 2, comum 2').waitFor(); await voltar();
  await al.click('.lista li:nth-child(3) .btn');
  const diz = t => q.locator('#k', { hasText: t }).waitFor();
  await diz('{"geral":{"idade":"teen","letra":"normal","animacoes":true},"curso":{"visual":"zerei"}}');
  await al.click('#engrenagem'); await al.click('dialog label:has-text("Parecido com o Excel")'); await diz('"visual":"excel"'); await al.screenshot({ path: FOTOS + '/janela.png' });
  await al.click('dialog >> text=Geral'); await al.click('dialog label:has-text("Desligadas")'); await diz('"animacoes":false'); await al.click('#fecha');
  await q.locator('#tr').click(); await diz('"curso":{"visual":"zerei"}');
  await q.locator('text=vezes 0, comum 2').waitFor(); await q.locator('#b').click(); await voltar();
  await al.waitForSelector('text=Zere todos os módulos');
  // O módulo 1 vira um jogo que conclui: aí o certificado abre
  await writeFile('/tmp/modulo-1.html', jogo(1));
  await adm.goto(B + 'admin.html#curso/excel-do-zero-ao-avancado'); await adm.waitForSelector('#varios');
  await adm.setInputFiles('#varios', '/tmp/modulo-1.html'); await adm.click('#f button:has-text("Salvar curso")'); await toast(adm, 'Curso salvo');
  await al.click('.lista li:nth-child(1) .btn'); await q.locator('#b').click(); await voltar();
  await al.fill('#cnome', 'Ana Lima de Souza'); await al.fill('#ccpf', '111.111.111-11'); await al.click('#cert .btn'); await toast(al, 'CPF não confere'); await al.fill('#ccpf', '529.982.247-25'); await foto(al, 'aluno-zerou'); await al.click('#cert .btn'); await al.waitForSelector('.confere:has-text("***.982.247-**")'); await al.waitForSelector('.confere:has-text("40 horas")'); await al.screenshot({ path: FOTOS + '/revisar.png' }); await al.click('dialog [value=nao]'); assert.equal(await al.inputValue('#cnome'), 'Ana Lima de Souza'); await al.click('#cert .btn'); await al.click('dialog [value=sim]');
  await al.waitForURL(/certificado\?c=/); await al.waitForSelector('text=Certificado válido'); await foto(al, 'certificado-celular'); await semRolagem(al, 'certificado');
  await v.setViewportSize({ width: 1200, height: 850 }); await v.goto(al.url()); await v.waitForSelector('.certificado h1:has-text("Ana Lima de Souza")'); await v.waitForSelector('text=CPF ***.982.247-**'); await v.waitForSelector('.grade:has-text("Fase 3")'); assert.ok(!(await v.content()).includes('529.982')); await foto(v, 'certificado');
  await v.pdf({ path: FOTOS + '/certificado.pdf', preferCSSPageSize: true, printBackground: true });
  await v.goto(B + 'certificado.html?c=AAAABBBBCCCC'); await v.waitForSelector('text=Nenhum certificado com esse código');
  await al.goto(B + 'membros.html#curso/excel-do-zero-ao-avancado'); await al.click('[data-modo=caminho]'); await al.waitForSelector('.chegada:not(.fechado)'); await foto(al, 'caminho-zerado'); await al.click('[data-modo=lista]'); await al.waitForSelector('.lista');
  await al.goto(B + 'membros.html#cursos'); await al.waitForSelector('text=3 de 3 módulos zerados'); await foto(al, 'aluno-cursos-progresso');
  await al.goto(B + 'membros.html#assinatura'); await al.click('#cancela'); await al.click('dialog [value=sim]');
  await al.waitForSelector('text=Cancelamento pedido'); await foto(al, 'aluno-assinatura'); await semRolagem(al, 'assinatura');
  await al.goto(B + 'membros.html#ajustes'); await al.waitForSelector('.opcao'); assert.ok(await al.isChecked('.opcao:nth-child(1) label:nth-child(2) input')); assert.ok(await al.isChecked('.opcao:nth-child(4) label:nth-child(2) input')); await foto(al, 'ajustes'); await al.click('label:has-text("Profissional")'); await al.waitForSelector('html[data-tema=pro]'); await toast(al, 'Configuração salva'); await foto(al, 'ajustes-pro'); await al.click('.opcao:nth-child(2) label:has-text("Automático")'); await al.waitForSelector('html[data-tema=pixel]'); await toast(al, 'Configuração salva'); await al.screenshot({ path: FOTOS + '/topo.png' }); assert.ok(await al.evaluate(() => [...document.querySelectorAll('.topo a, .topo button')].every(e => e.scrollWidth <= e.clientWidth + 1)), 'menu apertado'); await semRolagem(al, 'ajustes');
  await al.click('.guias a:nth-child(2)'); await al.click('label:has-text("Parecido com o Excel")'); await toast(al, 'Configuração salva'); await al.reload(); await al.waitForSelector('.opcao'); assert.ok(await al.isChecked('.opcao label:nth-child(2) input')); await foto(al, 'ajustes-curso');
  // O nome do curso acompanha a versão: visual do site ou estilo escolhido no curso. Quem edita preenche no painel.
  await adm.goto(B + 'admin.html#curso/excel-do-zero-ao-avancado'); await adm.waitForSelector('[name=ptitulo]', { state: 'attached' }); await adm.click('details summary'); await adm.fill('[name=ptitulo]', 'Excel profissional'); await adm.fill('[name=presumo]', 'Frase séria.'); await adm.fill('.modulo[data-i="0"] [data-c=tituloPro]', 'Módulo sério'); await adm.click('#f button:has-text("Salvar curso")'); await toast(adm, 'Curso salvo'); await adm.reload(); await adm.waitForSelector('.modulo'); assert.equal(await adm.inputValue('[name=ptitulo]'), 'Excel profissional'); assert.equal(await adm.inputValue('.modulo[data-i="0"] [data-c=tituloPro]'), 'Módulo sério');
  const nomes = async (t, m) => { await al.goto(B + 'membros.html#cursos'); await al.waitForSelector(`.continua h2:text-is("${t}")`); await al.goto(B + 'membros.html#vitrine'); await al.waitForSelector(`.curso h3:text-is("${t}")`); await al.goto(B + 'membros.html#curso/' + EX); await al.waitForSelector(`h1:text-is("${t}")`); await al.waitForSelector(`text=${m}`); await al.goto(B); await al.waitForSelector(`#lista h3:text-is("${t}")`); };
  const m1 = (await dados(EX)).modulos[0].titulo; await nomes('Excel do zero ao avançado', m1);
  await al.goto(B + 'membros.html#ajustes'); await al.click('.opcao:nth-child(2) label:has-text("Profissional")'); await toast(al, 'Configuração salva'); await al.waitForSelector('.guias a:has-text("Excel profissional")'); await nomes('Excel profissional', 'Módulo sério'); await foto(al, 'nome-pro');
  await al.goto(B + 'membros.html#ajustes'); await al.click('.opcao:nth-child(2) label:has-text("Automático")'); await toast(al, 'Configuração salva'); await al.waitForSelector('.guias a:has-text("Excel do zero ao avançado")'); await nomes('Excel do zero ao avançado', m1);
  await adm.evaluate(async id => { const b = await import('./js/base.js'), c = await b.ler('cursos', id); await b.fb.updateDoc(b.fb.doc(b.db, 'cursos', id), { opcoes: [...c.opcoes, { id: 'estilo', titulo: 'Estilo do curso', texto: 'x', padrao: 'auto', itens: [{ v: 'auto', t: 'Automático, pela idade' }, { v: 'pro', t: 'Sério' }, { v: 'pixel', t: 'Jogo' }] }] }); }, EX);
  await al.goto(B + 'membros.html#ajustes/' + EX); await al.waitForSelector('text=Automático, igual ao site'); await al.click('label:has-text("Sério")'); await toast(al, 'Configuração salva'); await al.waitForSelector('.guias a:has-text("Excel profissional")'); await nomes('Excel profissional', 'Módulo sério');
  await al.goto(B + 'membros.html#curso/' + EX + '/' + ids[0]); await diz('"estilo":"pro"'); await al.click('#engrenagem'); await al.click('dialog label:has-text("Automático, igual")'); await diz('"estilo":"pixel"'); await al.waitForSelector(`.jogo b:text-is("${m1}")`); await al.click('dialog >> text=Geral'); await al.click('dialog label:has-text("Profissional")'); await diz('"estilo":"pro"'); await al.waitForSelector('.jogo b:text-is("Módulo sério")'); await al.click('dialog .opcao:nth-child(2) label:has-text("Automático")'); await diz('"estilo":"pixel"'); await al.click('#fecha');
  await al.goto(B + 'membros.html#conta'); await al.fill('#nome', 'Ana Souza'); await al.click('#perfil .btn'); await toast(al, 'Nome salvo'); await foto(al, 'conta'); await semRolagem(al, 'conta');
  // O admin não aparece no menu de ninguém; o atalho fica em Conta, só para quem é admin
  assert.equal(await al.locator('a[href="admin"]').count(), 0); await adm.goto(B + 'membros.html#conta'); await adm.waitForSelector('#adm'); assert.equal(await adm.locator('.topo a[href="admin"]').count(), 0); await foto(adm, 'conta-admin');
  await al.goto(B + 'membros.html#vitrine'); await al.waitForSelector('.curso'); await foto(al, 'vitrine-membros'); await semRolagem(al, 'vitrine dos membros');
  // Supervisão: o responsável convida, o aluno aceita, o resumo aparece e o aluno encerra
  const pai = await pessoa(1200);
  await criar(pai, 'Paulo Lima', 'pai@teste.com'); await pai.goto(B + 'membros.html#familia'); await pai.waitForSelector('text=Enviar confirmação');
  const pid = await pai.evaluate(async () => (await import('./js/base.js')).auth.currentUser.uid);
  await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-zerei/accounts:update', { method: 'POST', headers: { Authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ localId: pid, emailVerified: true }) }).then(r => assert.ok(r.ok));
  await pai.click('#ja'); await pai.check('#fresp input'); await pai.click('#fresp .btn'); await pai.waitForSelector('#dconv[open]'); await pai.screenshot({ path: FOTOS + '/convite.png' });
  const cod = (await pai.textContent('.codigo')).trim(); await pai.click('#dconv >> text=Fechar');
  await al.goto(B + 'membros.html#familia'); await al.fill('#cod', cod); await al.click('text=Abrir convite'); await al.waitForSelector('text=Paulo Lima quer acompanhar'); await foto(al, 'convite-aluno'); await semRolagem(al, 'convite'); await al.click('text=Aceitar'); await al.waitForSelector('text=Quem acompanha você'); await foto(al, 'familia-aluno');
  await al.goto(B + 'membros.html#cursos'); await al.waitForSelector('text=Paulo Lima acompanha seu desempenho');
  await al.goto(B + 'membros.html#curso/excel-do-zero-ao-avancado/' + await al.evaluate(async () => (await (await import('./js/base.js')).ler('cursos', 'excel-do-zero-ao-avancado')).modulos[1].id));
  await q.locator('#b').click(); await al.waitForSelector('#salvo:text-is("Salvo")'); await voltar(); await al.waitForSelector('.lista');
  await pai.reload(); await pai.waitForSelector('text=3 de 3 módulos zerados'); await foto(pai, 'familia-pai'); await pai.click('text=Ver o desempenho'); await pai.waitForSelector('text=Nota 92'); await foto(pai, 'desempenho');
  // Resumo com texto no lugar de números: aparece limpo e nada roda na conta do responsável
  const X = '<img src=x onerror="window.invadiu=1">', S = stringValue => ({ stringValue }), alu = await al.evaluate(async () => (await import('./js/base.js')).auth.currentUser.uid), hoje = await pai.evaluate(() => new Date().toLocaleDateString('sv'));
  const mal = (modulos, dias) => dono(`usuarios/${alu}/boletim/estranho`, { titulo: S('Curso ' + X), modulos, dias, atualizadoEm: { timestampValue: new Date().toISOString() } });
  const um = { mapValue: { fields: Object.fromEntries(['titulo', 'nota', 'feitas', 'total', 'estrelas', 'concluido'].map(k => [k, S(X)])) } }, dois = { mapValue: { fields: { ...um.mapValue.fields, total: { integerValue: 5 } } } };
  for (const [m, d] of [[{ arrayValue: { values: [um, dois, S(X)] } }, { mapValue: { fields: { [X]: { integerValue: 3 }, ['9' + X]: S(X), [hoje]: S(X) } } }], [S(X), S(X)]]) {
    await mal(m, d);
    for (const h of ['#familia', '#familia/ver/' + alu]) { await pai.goto(B + 'membros.html' + h); await pai.reload(); await pai.waitForSelector('text=Curso <img'); await pai.waitForTimeout(400); assert.equal(await pai.locator('#tela img[src=x]').count(), 0); assert.equal(await pai.evaluate(() => window.invadiu), undefined); }
  }
  await fetch(FS + `usuarios/${alu}/boletim/estranho`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
  await pai.setViewportSize({ width: 390, height: 850 }); await foto(pai, 'desempenho-celular'); await semRolagem(pai, 'desempenho');
  await al.goto(B + 'membros.html#familia'); await al.click('[data-fim]'); await al.click('dialog [value=sim]'); await toast(al, 'acompanhamento parou');
  await pai.goto(B + 'membros.html#familia'); await pai.waitForSelector('text=Acompanhe os estudos em família'); assert.equal(await pai.locator('text=Ver o desempenho').count(), 0);
  // Agora o aluno chama, o responsável aceita e o aluno confirma
  await al.waitForSelector('text=Acompanhe os estudos'); await al.click('#faluno .btn'); await al.waitForSelector('#dconv[open]'); const cod2 = (await al.textContent('.codigo')).trim().replaceAll('-', ''); await al.click('#dconv >> text=Fechar');
  await pai.goto(B + 'membros.html#familia/convite/' + cod2); await pai.check('#fac input'); await pai.click('#fac .btn'); await pai.waitForSelector('text=Falta Ana');
  await al.goto(B + 'membros.html#cursos'); await al.reload(); await al.click('text=Ver quem é'); await al.waitForSelector('text=pai@teste.com'); await foto(al, 'familia-pendente'); await al.click('[data-sim]'); await al.waitForSelector('text=Quem acompanha você');
  await pai.reload(); await pai.waitForSelector('text=Ver o desempenho'); await semRolagem(pai, 'família');
  // Plano família: o pai assina, dá o Excel à Ana e a um adulto, e cada um entra na própria conta
  await pai.setViewportSize({ width: 1200, height: 850 }); await pai.goto(B + 'membros.html#assinatura'); await pai.click('[data-plano=familia]'); await pai.click('dialog [value=sim]'); await toast(pai, 'Pedido registrado');
  await adm.setViewportSize({ width: 1200, height: 850 }); await adm.goto(B + 'admin.html#pedidos'); await adm.click('li:has-text("pai@") [data-sim]'); await toast(adm, 'Acesso liberado');
  const rui = await pessoa(390); await criar(rui, 'Rui Lima', 'rui@teste.com');
  await pai.goto(B + 'membros.html#familia'); await pai.reload(); await pai.click('#fplano .btn'); await pai.waitForSelector('#dconv[open]'); const cod3 = (await pai.textContent('.codigo')).trim().replaceAll('-', ''); await pai.click('#dconv >> text=Fechar');
  await rui.goto(B + 'membros.html#familia/convite/' + cod3); await rui.waitForSelector('text=quer dividir o plano com você'); await foto(rui, 'convite-plano'); await rui.click('text=Aceitar'); await rui.waitForSelector('text=Divide o plano com você'); await semRolagem(rui, 'família adulto');
  await pai.goto(B + 'membros.html#assinatura'); await pai.reload(); await pai.waitForSelector('text=Quem faz cada curso');
  const da = async (n, quem) => { await pai.selectOption(`form[data-n="${n}"] [name=p]`, { label: quem }); await pai.click(`form[data-n="${n}"] .btn`); await pai.click('dialog [value=sim]'); await toast(pai, 'Curso liberado'); await pai.waitForSelector(`.vagas article:nth-child(${n}):has-text("trocar uma vez até")`); };
  await da(1, 'Eu'); await da(2, 'Rui Lima'); await foto(pai, 'vagas'); await pai.setViewportSize({ width: 390, height: 850 }); await foto(pai, 'vagas-celular'); await semRolagem(pai, 'vagas'); await pai.setViewportSize({ width: 1200, height: 850 });
  await rui.goto(B + 'membros.html#cursos'); await rui.reload(); await rui.waitForSelector('text=Plano de Paulo Lima'); await foto(rui, 'membro-pro'); await rui.click('text=Começar'); await rui.frameLocator('iframe').locator('text=oi Rui, vezes 0').waitFor();
  // Troca nos primeiros 7 dias: uma vez só
  await pai.goto(B + 'membros.html#assinatura'); await pai.click('[data-troca="2"]'); await pai.selectOption('form[data-n="2"] [name=p]', { label: 'Ana Souza' }); await pai.click('form[data-n="2"] .btn'); await pai.click('dialog [value=sim]'); await toast(pai, 'Curso liberado'); await pai.waitForSelector('.vagas article:nth-child(2):has-text("a partir de")'); assert.equal(await pai.locator('[data-troca="2"]').count(), 0); assert.equal(await pai.locator('[data-troca="1"]').count(), 1); await foto(pai, 'troca');
  await pai.goto(B + 'membros.html#familia'); await pai.waitForSelector('text=O desempenho não aparece'); await foto(pai, 'familia-plano'); await pai.goto(B + 'membros.html#cursos'); await pai.waitForSelector('text=Pela assinatura'); await foto(pai, 'cursos-pro');
  await pai.click('text=Ver os módulos'); await pai.waitForSelector('.lista'); await foto(pai, 'curso-pro'); await pai.click('[data-modo=caminho]'); await pai.waitForSelector('.caminho'); await foto(pai, 'caminho-pro'); await pai.setViewportSize({ width: 390, height: 850 }); await foto(pai, 'caminho-pro-celular'); await semRolagem(pai, 'caminho profissional');
  // Reembolso do plano: o pai pede, o admin confirma, e o acesso acaba para todos do plano
  await pai.goto(B + 'membros.html#assinatura'); await pai.click('[data-devolve]'); await pai.click('dialog [value=sim]'); await toast(pai, 'reembolso registrado'); await pai.waitForSelector('text=Pedido em análise'); await foto(pai, 'reembolso-celular'); await semRolagem(pai, 'reembolso');
  await adm.goto(B + 'admin.html#pedidos'); await adm.reload(); await adm.waitForSelector('text=quer o dinheiro de volta'); await foto(adm, 'admin-reembolso'); await adm.click('li:has-text("pai@") [data-sim]'); await adm.click('dialog [value=sim]'); await toast(adm, 'Acesso encerrado');
  await pai.reload(); await pai.waitForSelector('[data-plano=familia]'); await pai.goto(B + 'membros.html#cursos'); await pai.waitForSelector('text=Sua estante ainda está vazia');
  // Reembolso de curso avulso: Ana comprou o Excel hoje, e o admin já tinha salvo o acesso dela
  await al.goto(B + 'membros.html#assinatura'); await al.reload(); await al.click('li:has-text("Excel") [data-devolve]'); await al.click('dialog [value=sim]'); await toast(al, 'reembolso registrado');
  await adm.reload(); await adm.click('li:has-text("ana@") [data-sim]:has-text("Já devolvi")'); await adm.click('dialog [value=sim]'); await toast(adm, 'Acesso encerrado');
  assert.deepEqual(await al.evaluate(async () => { const b = await import('./js/base.js'); return Object.keys((await b.ler('acessos', b.auth.currentUser.uid)).cursos); }), []);
  // Checkout da InfinitePay, com respostas simuladas: o aluno paga menos do que o preço, e o admin é avisado; depois paga certo
  // Pacote: o painel cria, a página mostra a economia, uma compra libera os dois e o reembolso tira só o que veio nele
  await adm.evaluate(async EX => { const b = await import('./js/base.js'), c = await b.ler('cursos', EX); delete c.id;
    for (const n of ['a', 'b']) await b.fb.setDoc(b.fb.doc(b.db, 'cursos', 'extra-' + n), { ...c, titulo: 'Extra ' + n.toUpperCase(), pro: null, preco: 100, noPlano: false, ordem: 90 }); }, EX);
  await adm.goto(B + 'admin.html#cursos'); await adm.goto(B + 'admin.html#site'); await adm.click('#maisPacote'); await adm.fill('.pacote-ed [data-k=nome]', 'Dois em um'); await adm.check('.pacote-ed [data-k=ativo]');
  await adm.click('#fs .btn:has-text("Salvar")'); await toast(adm, 'precisa de preço'); await adm.fill('.pacote-ed [data-k=preco]', '150'); for (const n of ['a', 'b']) await adm.check(`.pacote-ed [data-curso=extra-${n}]`);
  await adm.click('#fs .btn:has-text("Salvar")'); await toast(adm, 'Site atualizado'); await adm.locator('.pacote-ed').screenshot({ path: FOTOS + '/admin-pacote.png' });
  await w.setViewportSize({ width: 1200, height: 850 }); await w.goto(B); await w.waitForSelector('.curso:has-text("Dois em um"):has-text("Separados, R$ 200,00. Você economiza R$ 50,00.")'); await foto(w, 'vitrine-pacote'); await w.setViewportSize({ width: 390, height: 850 }); await foto(w, 'vitrine-pacote-celular'); await semRolagem(w, 'vitrine com pacote');
  const cli = await pessoa(390); await criar(cli, 'Carla Dias', 'carla@teste.com');
  const cid = await cli.evaluate(async () => (await import('./js/base.js')).auth.currentUser.uid), acessos = () => adm.evaluate(async id => (await import('./js/base.js')).ler('acessos', id), cid);
  await adm.evaluate(async id => { const b = await import('./js/base.js'); await b.fb.setDoc(b.fb.doc(b.db, 'acessos', id), { cursos: { 'extra-a': { origem: 'compra', desde: b.fb.Timestamp.now() } } }); }, cid);
  await cli.goto(B + 'membros.html#vitrine'); await cli.reload(); await cli.click('.curso:has-text("Dois em um")'); await cli.waitForSelector('text=Você já tem Extra A'); await cli.waitForSelector('text=em 5x de R$ 30,00'); await foto(cli, 'pacote'); await semRolagem(cli, 'pacote');
  await cli.click('#levar'); await cli.click('dialog [value=sim]'); await toast(cli, 'Pedido registrado');
  const libera = async t => { await adm.goto(B + 'admin.html#cursos'); await adm.goto(B + 'admin.html#pedidos'); await adm.click(`li:has-text("carla@"):has-text("${t}") [data-sim]`); if (t.includes('dinheiro')) await adm.click('dialog [value=sim]'); await adm.waitForFunction(() => ![...document.querySelectorAll('li')].some(l => l.textContent.includes('carla@') && l.querySelector('[data-sim]'))); };
  await libera('quer comprar o pacote: Dois em um'); let ac = await acessos(); assert.equal(ac.cursos['extra-a'].origem, 'compra'); assert.equal(ac.cursos['extra-b'].pacote, Object.keys(ac.pacotes)[0]);
  await adm.goto(B + 'admin.html#alunos'); await adm.click('li:has-text("carla@") [data-u]'); await adm.click('#dal .btn:not(.claro)'); await toast(adm, 'Acesso atualizado'); assert.ok((await acessos()).pacotes); // salvar o aluno não esquece o pacote
  await cli.goto(B + 'membros.html#cursos'); await cli.reload(); await cli.waitForSelector('text=Extra B'); await cli.goto(B + 'membros.html#assinatura'); await cli.waitForSelector('text=Compra de pacote'); await foto(cli, 'pacote-assinatura');
  await cli.click('li:has-text("Dois em um") [data-devolve]'); await cli.click('dialog [value=sim]'); await cli.waitForSelector('li:has-text("Dois em um"):has-text("Pedido em análise")');
  await libera('quer o dinheiro de volta: Dois em um'); ac = await acessos(); assert.deepEqual(Object.keys(ac.cursos), ['extra-a']); assert.deepEqual(ac.pacotes, {});
  // Modelo do certificado, sem emitir nada
  await adm.goto(B + 'certificado.html?modelo=' + EX); await adm.waitForSelector('text=Modelo, sem validade'); await foto(adm, 'modelo');
  await adm.evaluate(async () => { const b = await import('./js/base.js'); for (const n of ['a', 'b']) await b.fb.deleteDoc(b.fb.doc(b.db, 'cursos', 'extra-' + n)); await b.fb.deleteDoc(b.fb.doc(b.db, 'config', 'pacotes')); });
  await adm.goto(B + 'admin.html#site'); await adm.fill('[name=infinitetag]', '$zerei-teste'); await adm.click('#fs .btn:has-text("Salvar")'); await toast(adm, 'Site atualizado');
  let pedido, pago = 100;
  for (const p of [rui, adm]) {
    await p.route('https://api.checkout.infinitepay.io/**', async r => {
      const c = r.request().postDataJSON(); assert.equal(c.handle, 'zerei-teste'); assert.ok(!('options' in c));
      if (r.request().url().endsWith('/links')) { pedido = c; return r.fulfill({ json: { url: 'https://checkout.infinitepay.io/x' } }); }
      const ok = c.order_nsu === pedido.order_nsu && c.slug === 'fat1' && c.transaction_nsu === 'tr-1';
      return r.fulfill({ json: ok ? { success: true, paid: true, amount: pago, paid_amount: pago, installments: 1, capture_method: 'pix' } : { success: false } });
    });
    await p.route('https://checkout.infinitepay.io/x', r => r.fulfill({ contentType: 'text/html', body: `<a href="${pedido.redirect_url}?order_nsu=${pedido.order_nsu}&slug=fat1&transaction_nsu=tr-1&capture_method=pix">Continuar</a>` }));
  }
  await rui.goto(B + 'membros.html#curso/excel-do-zero-ao-avancado'); await rui.reload(); await rui.click('#pede'); await rui.waitForSelector('dialog:has-text("InfinitePay")'); await foto(rui, 'pagar'); await rui.click('dialog [value=sim]');
  await rui.click('text=Continuar'); await rui.waitForSelector('text=Pagamento recebido'); await foto(rui, 'pago'); await semRolagem(rui, 'pago');
  assert.equal(pedido.items[0].price, 119750); assert.equal(new URL(rui.url()).search, '');
  await adm.goto(B + 'admin.html#pedidos'); await adm.reload(); await adm.waitForSelector('text=Pagou R$ 1,00, e o preço é R$ 1.197,50'); await foto(adm, 'admin-pago-errado');
  await adm.click('li:has-text("rui@") [data-sim]'); await adm.waitForSelector('dialog:has-text("Liberar sem confirmação")'); await adm.click('dialog [value=nao]');
  pago = 119750; await adm.reload(); await adm.waitForSelector('text=Pagamento confirmado: R$ 1.197,50 no Pix'); await foto(adm, 'admin-pago'); await adm.click('li:has-text("rui@") [data-sim]'); await toast(adm, 'Acesso liberado');
  await adm.goto(B + 'admin.html#site'); pago = 100; await adm.click('#testaPag'); await adm.click('dialog [value=sim]'); await adm.click('text=Continuar'); await adm.waitForSelector('text=O teste funcionou'); await adm.click('dialog [value=sim]'); await foto(adm, 'admin-site-pag');
  // Liberação automática: o servidor de verdade (servidor/worker.js) atrás de um endereço de mentira
  const { default: worker } = await import('../servidor/worker.js'), ip = (await import('node:http')).createServer(async (q, r) => { let t = ''; for await (const c of q) t += c; const c = JSON.parse(t), ok = c.order_nsu === pedido.order_nsu && c.transaction_nsu === 'tr-1'; r.end(JSON.stringify(ok ? { success: true, paid: true, amount: pago, installments: 1, capture_method: 'pix' } : { success: false })); }).listen(0);
  const env = { FIRESTORE_URL: 'http://127.0.0.1:8080', INFINITE_URL: 'http://127.0.0.1:' + ip.address().port, ORIGEM: '*' };
  for (const p of [cli, adm]) await p.route('https://servidor.teste/**', async r => { const q = r.request(), x = await worker.fetch(new Request(q.url(), { method: q.method(), body: q.postData() ?? undefined }), env); await r.fulfill({ status: x.status, headers: Object.fromEntries(x.headers), body: x.status === 204 ? '' : await x.text() }); });
  await adm.goto(B + 'admin.html#cursos'); await adm.goto(B + 'admin.html#site'); await adm.fill('[name=servidor]', 'https://servidor.teste'); await adm.check('[name=automatico]'); await adm.locator('[name=servidor]').scrollIntoViewIfNeeded(); await foto(adm, 'admin-servidor'); await adm.click('#fs .btn:has-text("Salvar")'); await toast(adm, 'Site atualizado');
  await cli.route('https://api.checkout.infinitepay.io/links', r => { pedido = r.request().postDataJSON(); return r.fulfill({ json: { url: 'https://checkout.infinitepay.io/x' } }); });
  await cli.route('https://checkout.infinitepay.io/x', r => r.fulfill({ contentType: 'text/html', body: `<a href="${pedido.redirect_url}?order_nsu=${pedido.order_nsu}&slug=fat1&transaction_nsu=tr-1&capture_method=pix">Continuar</a>` }));
  pago = 119750; await cli.goto(B + 'membros.html#curso/excel-do-zero-ao-avancado'); await cli.reload(); await cli.click('#pede'); await cli.waitForSelector('dialog:has-text("abre assim que o pagamento é confirmado")'); await cli.click('dialog [value=sim]');
  await cli.click('text=Continuar'); await cli.waitForSelector('text=Seu acesso já está liberado'); await foto(cli, 'liberado-sozinho'); assert.equal(pedido.webhook.url, `https://servidor.teste/infinitepay?p=${cid}_curso_excel-do-zero-ao-avancado`);
  assert.equal((await acessos()).cursos['excel-do-zero-ao-avancado'].origem, 'compra');
  await cli.click('li:has-text("Excel") [data-devolve]'); await cli.click('dialog [value=sim]'); await toast(cli, 'Pedido de reembolso registrado');
  await adm.evaluate(async id => { const b = await import('./js/base.js'), d = b.fb.Timestamp.fromMillis(Date.now() + 9e8); await b.fb.setDoc(b.fb.doc(b.db, 'acessos', id), { assinatura: { plano: Object.keys((await b.ler('config', 'planos')).itens)[0], nome: 'Plano', vagas: 2, pessoas: 1, status: 'ativa', ate: d, desde: b.fb.Timestamp.fromMillis(0) } }, { merge: true }); }, cid);
  await cli.reload(); await cli.click('#cancela'); await cli.click('dialog [value=sim]'); await toast(cli, 'Assinatura cancelada'); assert.equal((await acessos()).assinatura.status, 'cancelada');
  await adm.goto(B + 'admin.html#pedidos'); await adm.waitForSelector('text=Automático'); await foto(adm, 'admin-automatico'); ip.close();
  // O admin abre tudo só quando pede
  await adm.goto(B + 'membros.html#curso/excel-do-zero-ao-avancado'); await adm.waitForSelector('#rev'); assert.equal(await adm.locator('.lista .btn').count(), 2); await adm.check('#rev'); await adm.waitForFunction(() => document.querySelectorAll('.lista .btn').length === 3);
  for (const h of ['cursos', 'alunos', 'pedidos', 'site', 'curso/excel-do-zero-ao-avancado']) { await adm.setViewportSize({ width: 390, height: 850 }); await adm.goto(B + 'admin.html#' + h); await adm.waitForTimeout(500); await semRolagem(adm, 'admin ' + h); }
  assert.deepEqual(erros, []);
  console.log('FLUXO OK');
} catch (e) {
  console.error('FALHOU', e, erros);
  for (const [i, c] of nav.contexts().entries()) await c.pages()[0]?.screenshot({ path: `${FOTOS}/falha-${i}.png` });
  process.exitCode = 1;
} finally { await nav.close(); srv.close(); }
