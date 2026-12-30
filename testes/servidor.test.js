// Servidor da liberação automática contra o emulador do Firestore, com InfinitePay e Telegram de mentira.
import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, updateDoc, Timestamp } from 'firebase/firestore';
import worker, { somar } from '../servidor/worker.js';

const DIA = 864e5, U = 'aluno1', EX = 'excel-do-zero', CHAT = 777;
let amb, srv, env, pagos, avisos, chamadas, telegramCai;
before(async () => {
  amb = await initializeTestEnvironment({ projectId: 'demo-zerei' });
  srv = http.createServer(async (q, r) => {
    let t = ''; for await (const c of q) t += c;
    const c = t ? JSON.parse(t) : {}, rota = q.url.split('/').pop(); let d = { ok: true, result: true }, st = 200;
    if (rota === 'payment_check') { assert.equal(c.handle, 'zerei-teste'); const x = pagos[c.transaction_nsu]; d = x && x.codigo === c.order_nsu && c.slug === 'fat' ? { success: true, paid: !x.devolvido, amount: x.valor, installments: 1, capture_method: 'pix' } : { success: false, paid: false }; }
    else if (rota === 'getUpdates') d = { result: [{ message: { text: '/start errado', chat: { id: 1, type: 'private' } } }, { message: { text: '/start abc', chat: { id: CHAT, type: 'private' } } }] };
    else { chamadas.push([rota, c]); if (telegramCai) st = 500; else if (rota === 'sendMessage') avisos.push(c); }
    r.writeHead(st, { 'content-type': 'application/json' }); r.end(JSON.stringify(d));
  }).listen(0);
  const u = `http://127.0.0.1:${srv.address().port}`;
  env = { FIRESTORE_URL: 'http://127.0.0.1:8080', INFINITE_URL: u, TELEGRAM_URL: u, TELEGRAM_TOKEN: 'x', INICIO: 'abc' };
});
after(async () => { srv.close(); await amb.cleanup(); });
const db = fn => { let r; return amb.withSecurityRulesDisabled(async c => { r = await fn(c.firestore()); }).then(() => r); };
const poe = (p, d) => db(b => setDoc(doc(b, p), d)), le = p => db(async b => (await getDoc(doc(b, p))).data());
beforeEach(async () => {
  await amb.clearFirestore(); pagos = {}; avisos = []; chamadas = []; telegramCai = false;
  await poe('config/site', { infinitetag: 'zerei-teste', automatico: true });
  await poe('config/planos', { itens: { dois: { nome: '2 cursos', cursos: 2, pessoas: 1, preco: 39.9, periodo: 'mensal' } } });
  await poe('config/pacotes', { itens: { office: { nome: 'Escritório', preco: 394, cursos: [EX, 'word'] } } });
  await poe('cursos/' + EX, { titulo: 'Excel', preco: 197 });
  await poe('usuarios/' + U, { nome: 'Ana Lima', email: 'ana@x.com' });
  await poe('servidor/telegram', { chat: CHAT });
});
const chama = async (rota, corpo, cab = {}) => { const r = await worker.fetch(new Request('https://s.dev/' + rota, { method: 'POST', body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo || {}), headers: cab }), env); return { st: r.status, ...(await r.json()) }; };
// Mesmo código do site: SHA-256 de id|hora do pedido
const codigo = async (id, t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${id}|${t.toMillis()}`)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
async function pede(tipo, item, extra = {}) {
  const id = `${U}_${tipo}_${item}`, t = new Timestamp(Math.floor(Date.now() / 1000) - 60, 123456000);
  await poe('pedidos/' + id, { uid: U, email: 'ana@x.com', tipo, item, status: 'novo', criadoEm: t, ...extra });
  return { id, codigo: await codigo(id, t) };
}
const paga = (p, valor, transacao = 'tr1', mais = {}) => { pagos[transacao] = { codigo: p.codigo, valor }; return chama('infinitepay?p=' + p.id, { order_nsu: p.codigo, invoice_slug: 'fat', transaction_nsu: transacao, ...mais }); };

test('curso pago é liberado uma vez só, com nome, valor e hora no aviso', async () => {
  await poe('acessos/' + U, { cursos: { outro: { origem: 'admin', desde: Timestamp.now() } } });
  const p = await pede('curso', EX), rs = await Promise.all([paga(p, 19700), paga(p, 19700), paga(p, 19700)]);
  assert.deepEqual(rs.map(r => r.resultado), ['liberado', 'liberado', 'liberado']);
  const a = await le('acessos/' + U); assert.deepEqual(Object.keys(a.cursos).sort(), [EX, 'outro']); assert.equal(a.cursos[EX].origem, 'compra'); assert.ok(a.cursos[EX].desde instanceof Timestamp);
  assert.equal((await le('pedidos/' + p.id)).status, 'feito'); assert.equal(avisos.length, 1); assert.match(avisos[0].text, /Nova venda! Excel \(Ana Lima, an\*\*\*@x\.com\), R\$\s197,00 no Pix/);
});
test('compra avulsa de curso que veio em pacote deixa de ser do pacote', async () => {
  await poe('acessos/' + U, { cursos: { [EX]: { origem: 'pacote', pacote: 'office', desde: Timestamp.now() } } });
  await paga(await pede('curso', EX), 19700); assert.equal((await le('acessos/' + U)).cursos[EX].pacote, undefined);
});
test('sem pagamento, com valor menor, com código de outro pedido ou lixo, nada é liberado', async () => {
  const p = await pede('curso', EX), v = { order_nsu: p.codigo, invoice_slug: 'fat', transaction_nsu: 'nao' };
  assert.equal((await chama('infinitepay?p=' + p.id, v)).resultado, 'desconhecido');
  const w = await pede('curso', 'word'); await poe('cursos/word', { titulo: 'Word', preco: 10 });
  pagos.tr9 = { codigo: w.codigo, valor: 1000 }; assert.equal((await chama('infinitepay?p=' + p.id, { ...v, order_nsu: w.codigo, transaction_nsu: 'tr9' })).resultado, 'desconhecido');
  assert.equal(avisos.length, 0);
  await paga(p, 100); await paga(p, 100); assert.equal(await le('acessos/' + U), undefined); assert.equal(avisos.length, 1); assert.match(avisos[0].text, /Não liberei/);
  assert.equal((await le('pedidos/' + p.id)).pagamento.transacao, 'tr1');
  for (const x of ['oi', '[]', 'null', '{}', '{"order_nsu":{"a":1}}']) assert.equal((await chama('infinitepay?p=' + p.id, x)).resultado, 'desconhecido');
  for (const r of ['infinitepay?p=../config/site', 'infinitepay', 'pedido?p=x', 'nada']) assert.equal((await chama(r, {})).st, 404);
});
test('desligado, só confere e avisa', async () => {
  await poe('config/site', { infinitetag: 'zerei-teste', automatico: false });
  const p = await pede('curso', EX); assert.equal((await paga(p, 19700)).resultado, 'analise');
  assert.equal(await le('acessos/' + U), undefined); assert.equal((await le('pedidos/' + p.id)).status, 'novo'); assert.match(avisos[0].text, /desligada/);
});
test('pacote guarda o que a pessoa já tinha, e a devolução tira só o que veio nele', async () => {
  await poe('acessos/' + U, { cursos: { [EX]: { origem: 'compra', desde: Timestamp.now() } } });
  const p = await pede('pacote', 'office'); await paga(p, 39400);
  let a = await le('acessos/' + U); assert.equal(a.cursos[EX].origem, 'compra'); assert.equal(a.cursos.word.pacote, 'office'); assert.equal(a.pacotes.office.nome, 'Escritório');
  await pede('reembolso', 'office'); pagos.tr1.devolvido = true;
  assert.equal((await chama('infinitepay?p=' + p.id, { order_nsu: p.codigo, invoice_slug: 'fat', transaction_nsu: 'tr1', event: 'refunded' })).resultado, 'devolvido');
  a = await le('acessos/' + U); assert.deepEqual(Object.keys(a.cursos), [EX]); assert.deepEqual(a.pacotes, {}); assert.equal((await le(`pedidos/${U}_reembolso_office`)).status, 'feito');
  // Quem já tem tudo não perde nada
  await poe('acessos/' + U, { cursos: { [EX]: { origem: 'compra', desde: Timestamp.now() }, word: { origem: 'compra', desde: Timestamp.now() } } });
  await paga(await pede('pacote', 'office'), 39400, 'tr2'); assert.equal(Object.keys((await le('acessos/' + U)).cursos).length, 2);
});
test('plano: renovação soma, guarda o começo e acerta as vagas', async () => {
  const desde = Timestamp.fromMillis(Date.now() - 20 * DIA), ate = Timestamp.fromMillis(Date.now() + 5 * DIA);
  await poe('acessos/' + U, { assinatura: { plano: 'dois', nome: '2 cursos', vagas: 3, pessoas: 1, status: 'cancelada', ate, desde } });
  for (const n of [1, 3]) await poe(`vagas/${U}_${n}`, { pagador: U, n, aluno: U, curso: EX, ate, desde });
  await paga(await pede('plano', 'dois'), 3990);
  const s = (await le('acessos/' + U)).assinatura; assert.equal(s.status, 'ativa'); assert.equal(s.vagas, 2); assert.equal(s.desde.toMillis(), desde.toMillis()); assert.ok(s.ate.toMillis() > ate.toMillis() + 27 * DIA);
  assert.equal((await le(`vagas/${U}_1`)).ate.toMillis(), s.ate.toMillis()); assert.equal(await le(`vagas/${U}_3`), undefined);
  assert.equal(somar('mensal', Date.parse('2027-01-31T15:00:00Z'), 0), '2027-02-28T15:00:00.000Z'); assert.equal(somar('mensal', Date.parse('2027-02-01T01:00:00Z'), 0), '2027-03-01T01:00:00.000Z');
});
test('cancelamento automático mantém o acesso até o fim', async () => {
  const ate = Timestamp.fromMillis(Date.now() + 5 * DIA);
  await poe('acessos/' + U, { assinatura: { plano: 'dois', nome: '2 cursos', vagas: 2, status: 'ativa', ate, desde: ate } });
  const p = await pede('cancelar', 'dois'); assert.equal((await chama('pedido?p=' + p.id)).resultado, 'feito');
  const s = (await le('acessos/' + U)).assinatura; assert.equal(s.status, 'cancelada'); assert.equal(s.ate.toMillis(), ate.toMillis());
});
test('devolução sem pedido de reembolso e ainda paga: avisa, não tira', async () => {
  const p = await pede('curso', EX); await paga(p, 19700);
  assert.equal((await paga(p, 19700, 'tr1', { event: 'refunded' })).resultado, 'analise'); assert.ok((await le('acessos/' + U)).cursos[EX]);
  pagos.tr7 = { codigo: 'x', valor: 1 }; assert.equal((await chama('infinitepay?p=' + p.id, { order_nsu: p.codigo, invoice_slug: 'fat', transaction_nsu: 'tr7', event: 'refunded' })).resultado, 'desconhecido');
});
test('botão do Telegram: só o Chefe, com confirmação, e toque repetido não estraga', async () => {
  const p = await pede('curso', EX); await paga(p, 19700, 'tr1', { receipt_url: 'https://mau.com/x' }); const rb = await pede('reembolso', EX);
  await chama('pedido?p=' + rb.id); await chama('pedido?p=' + rb.id);
  const m = avisos.at(-1); assert.equal(avisos.length, 2); assert.match(m.text, /Pessoa: Ana Lima, an\*\*\*@x\.com\nCompra: Excel\nValor: R\$\s197,00 no Pix\nPago em: \d\d\/\d\d\/\d{2,4}/); assert.doesNotMatch(m.text, /mau\.com/);
  const dado = m.reply_markup.inline_keyboard[0][0].callback_data; assert.ok(dado.length <= 64);
  await worker.fetch(new Request('https://s.dev/ligar'), env); const senha = chamadas.find(c => c[0] === 'setWebhook')[1].secret_token; chamadas = [];
  const toque = (data, de = CHAT, s = senha) => chama('telegram', { callback_query: { id: 'q', from: { id: de }, message: { message_id: 5, text: m.text, chat: { id: CHAT } }, data } }, { 'x-telegram-bot-api-secret-token': s });
  assert.equal((await toque(dado, CHAT, 'errada')).st, 404); await toque(dado.replace('d:', 's:'), 1); assert.equal(chamadas.length, 0); assert.ok((await le('acessos/' + U)).cursos[EX]);
  await toque(dado); const teclas = chamadas[0][1].reply_markup.inline_keyboard; assert.match(teclas[0][0].text, /Sim, devolvi R\$\s197,00 a Ana Lima/); assert.ok((await le('acessos/' + U)).cursos[EX]);
  await Promise.all([toque(teclas[0][0].callback_data), toque(teclas[0][0].callback_data)]);
  assert.deepEqual((await le('acessos/' + U)).cursos, {}); assert.equal((await le('pedidos/' + rb.id)).por, 'telegram'); assert.ok((await le('pedidos/' + p.id)).devolvido);
  await toque(dado); assert.match(chamadas.filter(c => c[0] === 'editMessageText').at(-1)[1].text, /já estava concluído/);
  // Comprou de novo: o botão velho não mexe na compra nova
  const n = await pede('curso', EX); await db(b => updateDoc(doc(b, 'pedidos/' + n.id), { criadoEm: Timestamp.now() })); n.codigo = await codigo(n.id, (await le('pedidos/' + n.id)).criadoEm);
  await paga(n, 19700, 'tr5'); await toque(teclas[0][0].callback_data); assert.ok((await le('acessos/' + U)).cursos[EX]);
});
test('ronda resolve o que ficou para trás e repete o aviso que não saiu', async () => {
  const p = await pede('curso', EX, { pagamento: { slug: 'fat', transacao: 'tr1' } }); pagos.tr1 = { codigo: p.codigo, valor: 19700 };
  await worker.scheduled({}, env); assert.ok((await le('acessos/' + U)).cursos[EX]);
  const rb = await pede('reembolso', EX); telegramCai = true; await chama('pedido?p=' + rb.id); assert.equal((await le('pedidos/' + rb.id)).avisado, undefined);
  telegramCai = false; avisos = []; await worker.scheduled({}, env); await worker.scheduled({}, env); assert.equal(avisos.length, 1);
});
test('teste de R$ 1 avisa na ida e na volta e não libera nada; Telegram liga só com o código', async () => {
  const v = { order_nsu: 'teste-1', invoice_slug: 'fat', transaction_nsu: 'trT' };
  assert.equal((await chama('infinitepay?p=teste', v)).resultado, 'desconhecido');
  pagos.trT = { codigo: 'teste-1', valor: 100 }; await chama('infinitepay?p=teste', v); pagos.trT.devolvido = true; await chama('infinitepay?p=teste', v);
  assert.equal(avisos.length, 2); assert.match(avisos[1].text, /não pago ou devolvido/);
  await db(async b => { const { deleteDoc } = await import('firebase/firestore'); await deleteDoc(doc(b, 'servidor/telegram')); });
  assert.equal(await (await worker.fetch(new Request('https://s.dev/ligar'), env)).text(), 'Telegram ligado.'); assert.equal((await le('servidor/telegram')).chat, CHAT);
});
