// Servidor da liberação automática (Cloudflare Workers, plano grátis). Um arquivo só, sem dependências.
//
// Recebe:
//  - POST /infinitepay?p={pedido}: aviso da InfinitePay, ou o próprio site na volta do comprador. O aviso não tem assinatura,
//    então ele nunca vale sozinho: o pagamento é sempre perguntado em payment_check, e o preço vem do banco.
//  - POST /pedido?p={pedido}: o site avisa que há um cancelamento ou reembolso novo. O conteúdo é lido do banco.
//  - GET /ligar: guarda a conversa do Telegram que mandou o código de início.
//  - POST /telegram: toque nos botões do aviso de reembolso. Só vale com a senha do Telegram e vindo da conversa ligada.
//  - a cada 15 minutos (cron), procura o que ficou para trás.
//
// Segredos, só no painel da Cloudflare: FIREBASE_CHAVE (conta de serviço com o papel Cloud Datastore User) e TELEGRAM_TOKEN.
// Variável: INICIO (código do link t.me/{bot}?start={código}). Nunca escreva nenhum deles neste repositório, que é público.
//
// config/site.automatico desligado = confere e avisa, mas não muda o acesso de ninguém.
// A regra de liberar é a mesma de js/admin.js (pedidos): mudou lá, mude aqui.

const COMPRA = ['curso', 'plano', 'pacote'];
const TIPOS = [...COMPRA, 'cancelar', 'reembolso'];
const reais = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dia = ms => new Date(ms).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const diaHora = ms => new Date(ms).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
const agora = () => new Date().toISOString();
const ms = t => t ? Date.parse(t) : 0;

/* ---------- Firestore (REST) ---------- */
const b64 = x => btoa(typeof x === 'string' ? x : String.fromCharCode(...new Uint8Array(x))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
let senha = null;
async function entrada(env) {
  if (env.FIRESTORE_URL) return 'owner'; // emulador
  if (senha && senha.ate > Date.now()) return senha.v;
  const k = JSON.parse(env.FIREBASE_CHAVE), t = Math.floor(Date.now() / 1000);
  const corpo = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64(JSON.stringify({ iss: k.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: t, exp: t + 3600 }));
  const der = Uint8Array.from(atob(k.private_key.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt());
  const chave = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const jwt = corpo + '.' + b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, new TextEncoder().encode(corpo)));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }) });
  if (!r.ok) throw Error('Google recusou a chave: ' + r.status);
  const d = await r.json();
  senha = { v: d.access_token, ate: Date.now() + (d.expires_in - 120) * 1000 };
  return senha.v;
}
// Data e hora ficam como texto ISO dentro de Hora, para não perder os microssegundos ao regravar.
class Hora { constructor(v) { this.v = v; } }
const hora = v => new Hora(v);
const le = v => 'mapValue' in v ? leMapa(v.mapValue.fields) : 'arrayValue' in v ? (v.arrayValue.values || []).map(le) : 'integerValue' in v ? +v.integerValue : 'nullValue' in v ? null : Object.values(v)[0];
const leMapa = f => Object.fromEntries(Object.entries(f || {}).map(([k, v]) => [k, le(v)]));
const poe = v => v === null ? { nullValue: null } : v instanceof Hora ? { timestampValue: v.v } : Array.isArray(v) ? { arrayValue: { values: v.map(poe) } }
  : typeof v === 'object' ? { mapValue: { fields: poeMapa(v) } } : typeof v === 'boolean' ? { booleanValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : { stringValue: String(v) };
const poeMapa = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, poe(v)]));

function banco(env) {
  const projeto = env.FIRESTORE_URL ? 'demo-zerei' : JSON.parse(env.FIREBASE_CHAVE).project_id;
  const raiz = `projects/${projeto}/databases/(default)/documents`, base = `${env.FIRESTORE_URL || 'https://firestore.googleapis.com'}/v1/`;
  const chamar = async (rota, corpo) => fetch(base + rota, { method: corpo ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + await entrada(env), 'content-type': 'application/json' }, body: corpo && JSON.stringify(corpo) });
  const doc = d => ({ id: d.name.split('/').pop(), versao: d.updateTime, ...leMapa(d.fields) });
  const nome = (...p) => raiz + '/' + p.join('/');
  return {
    async ler(...p) {
      const r = await chamar(raiz + '/' + p.map(encodeURIComponent).join('/'));
      if (r.status === 404) return null;
      if (!r.ok) throw Error(`Firestore ${r.status} ao ler ${p[0]}`);
      return doc(await r.json());
    },
    async buscar(colecao, filtros, limite = 100) {
      const filters = filtros.map(([k, op, v]) => ({ fieldFilter: { field: { fieldPath: k }, op, value: poe(v) } }));
      const r = await chamar(raiz + ':runQuery', { structuredQuery: { from: [{ collectionId: colecao }], where: { compositeFilter: { op: 'AND', filters } }, limit: limite } });
      if (!r.ok) throw Error(`Firestore ${r.status} ao buscar ${colecao}`);
      return (await r.json()).filter(x => x.document).map(x => doc(x.document));
    },
    // Troca só os campos de "campos" (lista de caminhos); caminho sem valor é apagado. versao: undefined = tanto faz, null = não pode existir.
    muda(p, campos, versao) {
      const fora = {};
      for (const [cam, v] of campos) {
        if (v === undefined) continue;
        let o = fora;
        cam.slice(0, -1).forEach(k => { o = o[k] ||= {}; });
        o[cam.at(-1)] = v;
      }
      return { update: { name: nome(...p), fields: poeMapa(fora) }, updateMask: { fieldPaths: campos.map(([c]) => c.map(k => /^[A-Za-z_]\w*$/.test(k) ? k : '`' + k.replace(/[\\`]/g, '\\$&') + '`').join('.')) },
        ...(versao === undefined ? {} : { currentDocument: versao === null ? { exists: false } : { updateTime: versao } }) };
    },
    apaga: (...p) => ({ delete: nome(...p) }),
    // Tudo ou nada. false = alguém mudou um dos documentos no meio do caminho.
    async gravar(writes) {
      const r = await chamar(raiz + ':commit', { writes });
      if (r.ok) return true;
      const e = (await r.json().catch(() => ({}))).error?.status;
      if (['FAILED_PRECONDITION', 'ABORTED', 'ALREADY_EXISTS', 'NOT_FOUND'].includes(e)) return false;
      throw Error(`Firestore ${r.status} ${e} ao gravar`);
    }
  };
}

/* ---------- InfinitePay e Telegram ---------- */
async function conferir(env, tag, v) {
  const r = await fetch((env.INFINITE_URL || 'https://api.checkout.infinitepay.io') + '/payment_check', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ handle: tag, order_nsu: v.codigo, transaction_nsu: v.transacao, slug: v.slug }) });
  if (!r.ok) throw Error('InfinitePay ' + r.status);
  const d = await r.json();
  return { pago: d.success === true && d.paid === true, valor: d.amount || 0, meio: d.capture_method === 'pix' ? 'no Pix' : `no cartão, em ${d.installments || 1}x` };
}
const telegram = (env, metodo, corpo) => fetch(`${env.TELEGRAM_URL || 'https://api.telegram.org'}/bot${env.TELEGRAM_TOKEN}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
// Um aviso que falha não pode desfazer nem repetir a liberação, então o erro só vai para o registro.
async function avisar(env, db, texto, botoes) {
  try {
    const c = env.TELEGRAM_TOKEN && await db.ler('servidor', 'telegram');
    if (!c) return false;
    const r = await telegram(env, 'sendMessage', { chat_id: c.chat, text: texto, link_preview_options: { is_disabled: true }, ...(botoes ? { reply_markup: { inline_keyboard: botoes } } : {}) });
    if (!r.ok) console.error('Telegram', r.status);
    return r.ok;
  } catch (e) { console.error('Telegram', e.message); return false; }
}
// O primeiro que manda o código fica ligado; depois disso, só apagando servidor/telegram no Firebase.
const senhaDoBot = async env => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('zerei|' + env.TELEGRAM_TOKEN)));
async function ligarTelegram(env, db, origem) {
  if (!env.TELEGRAM_TOKEN || !env.INICIO) return 'Falta configurar o Telegram.';
  // Os botões chegam por aqui. Enquanto isto está ligado, getUpdates não funciona, então só vem depois da conversa.
  const botoes = async () => { const r = await telegram(env, 'setWebhook', { url: origem + '/telegram', secret_token: await senhaDoBot(env), allowed_updates: ['callback_query'] }); if (!r.ok) throw Error('setWebhook ' + r.status); };
  if (await db.ler('servidor', 'telegram')) { await botoes(); return 'O Telegram já está ligado.'; }
  const d = await (await telegram(env, 'getUpdates', { allowed_updates: ['message'] })).json();
  const m = (d.result || []).map(x => x.message).find(m => m?.chat?.type === 'private' && m.text === '/start ' + env.INICIO);
  if (!m) return 'Ainda não achei sua mensagem. Toque em Iniciar na conversa e abra esta página de novo.';
  if (!await db.gravar([db.muda(['servidor', 'telegram'], [[['chat'], m.chat.id]], null)])) return 'O Telegram já está ligado.';
  await botoes();
  await avisar(env, db, 'Tudo certo! Os avisos de venda e de reembolso da Zerei chegam aqui.');
  return 'Telegram ligado.';
}

/* ---------- pedidos ---------- */
async function codigoDoPedido(p) {
  // Igual ao toMillis() do site, que mantém as frações de milissegundo.
  const [, seg, fr = ''] = /^(.*?)(?:\.(\d+))?Z$/.exec(p.criadoEm) || [], t = Date.parse(seg + 'Z') + +fr.padEnd(9, '0') / 1e6;
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${p.id}|${t}`));
  return [...new Uint8Array(h)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}
const esconder = e => String(e || '').replace(/^(.{2}).*@/, '$1***@');
// Nome que a pessoa usa no site. Quem pagou pode ser outra pessoa, e a InfinitePay não informa o nome.
const quem = async (db, p) => { const n = String((await db.ler('usuarios', p.uid))?.nome || '').replace(/\s+/g, ' ').trim(); return (n || 'sem nome no site') + `, ${esconder(p.email)}`; };
// O endereço do comprovante vem no aviso, que não é assinado: só entra se for mesmo da InfinitePay.
const comprovante = t => { try { const u = new URL(t); return u.protocol === 'https:' && !u.username && /(^|\.)infinitepay\.(io|com\.br)$/.test(u.hostname) && u.href.length <= 300 ? u.href : null; } catch { return null; } };
async function itemDoPedido(db, tipo, item) {
  if (tipo === 'curso') { const c = await db.ler('cursos', item); return c && { nome: c.pro?.titulo || c.titulo, preco: c.preco }; }
  return (await db.ler('config', tipo === 'pacote' ? 'pacotes' : 'planos'))?.itens?.[item];
}
// No horário de Brasília, como no painel: 31 de janeiro + 1 mês = último dia de fevereiro.
export function somar(periodo, ate, hoje = Date.now()) {
  const FUSO = 3 * 36e5, d = new Date(Math.max(hoje, ate) - FUSO), n = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + (periodo === 'anual' ? 12 : 1));
  if (d.getUTCDate() !== n) d.setUTCDate(0);
  return new Date(d.getTime() + FUSO).toISOString();
}
async function vagas(db, uid, a) {
  return (await db.buscar('vagas', [['pagador', 'EQUAL', uid]])).map(v => a && v.n <= a.vagas ? db.muda(['vagas', v.id], [[['ate'], a.ate]]) : db.apaga('vagas', v.id));
}
// O que muda em acessos/{uid} quando a compra é paga.
async function liberacao(db, p, x, a) {
  const desde = hora(agora()), t = p.item;
  if (p.tipo === 'curso') return { campos: [[['cursos', t], { origem: 'compra', desde }]] };
  if (p.tipo === 'pacote') return { campos: [...x.cursos.filter(id => !a?.cursos?.[id]).map(id => [['cursos', id], { origem: 'pacote', pacote: t, desde }]), [['pacotes', t], { nome: x.nome, desde }]] };
  const s = a?.assinatura, ate = hora(somar(x.periodo, ms(s?.ate)));
  // O prazo de reembolso conta da primeira assinatura, não de cada renovação.
  const nova = { plano: t, nome: x.nome || t, vagas: x.cursos ?? 0, pessoas: x.pessoas ?? 1, status: 'ativa', ate, desde: s?.plano === t && s.desde && ms(s.ate) > Date.now() ? hora(s.desde) : desde };
  return { campos: [[['assinatura'], nova]], outros: await vagas(db, p.uid, nova) };
}
async function retirada(db, p, a) {
  if (a?.assinatura?.plano === p.item) return { campos: [[['assinatura']]], outros: await vagas(db, p.uid, null) };
  if (a?.pacotes?.[p.item]) return { campos: [[['pacotes', p.item]], ...Object.entries(a.cursos || {}).filter(([, c]) => c.pacote === p.item).map(([id]) => [['cursos', id]])] };
  if (a?.cursos?.[p.item]) return { campos: [[['cursos', p.item]]] };
  return null;
}
// Repete a leitura e a conta quando alguém mexeu nos mesmos documentos ao mesmo tempo.
async function tentar(fn) {
  for (let i = 0; i < 4; i++) { const r = await fn(); if (r !== false) return r; }
  throw Error('Documentos mudando demais');
}

// Compra: v = { codigo, slug, transacao }. Quem chama já perguntou à InfinitePay e recebeu r.pago.
async function comprar(env, db, id, v, r, site) {
  let recado;
  const res = await tentar(async () => {
    recado = null;
    const p = await db.ler('pedidos', id);
    if (!p || !COMPRA.includes(p.tipo) || await codigoDoPedido(p) !== v.codigo) return 'desconhecido';
    if (p.status === 'feito' && (!p.pagamento || p.pagamento.transacao === v.transacao)) return 'liberado';
    const x = await itemDoPedido(db, p.tipo, p.item), valor = `${reais(r.valor)} ${r.meio}`, oque = `${x?.nome || p.item} (${await quem(db, p)})`;
    if (p.status !== 'novo') {
      recado = `Atenção: chegou um pagamento de ${valor} para um pedido já ${p.status === 'feito' ? 'liberado, pode ser pagamento em dobro' : 'recusado'}: ${oque}. Veja em Vendas, na InfinitePay.`;
      return 'analise';
    }
    const certo = typeof x?.preco === 'number' && x.preco > 0 && r.valor >= Math.round(x.preco * 100) && (p.tipo !== 'pacote' || x.cursos?.length > 0);
    const pagamento = [[['pagamento'], { slug: v.slug, transacao: v.transacao }], [['pago'], { valor: r.valor, meio: r.meio, quando: hora(agora()), ...(v.recibo ? { recibo: v.recibo } : {}) }]];
    if (!certo || !site.automatico) {
      if (p.avisado) return 'analise';
      if (!await db.gravar([db.muda(['pedidos', id], [...pagamento, [['avisado'], true]], p.versao)])) return false;
      recado = certo ? `Venda paga: ${oque}, ${valor}. A liberação automática está desligada: libere no painel, em Pedidos.`
        : `Atenção: ${oque} pagou ${valor}, e o preço no site é ${x?.preco ? reais(Math.round(x.preco * 100)) : 'indefinido'}. Não liberei. Confira no painel, em Pedidos.`;
      return 'analise';
    }
    const a = await db.ler('acessos', p.uid), m = await liberacao(db, p, x, a);
    if (!await db.gravar([db.muda(['pedidos', id], [[['status'], 'feito'], [['por'], 'servidor'], ...pagamento], p.versao), db.muda(['acessos', p.uid], m.campos, a ? a.versao : null), ...(m.outros || [])])) return false;
    recado = `Nova venda! ${oque}, ${valor}. O acesso já foi liberado.`;
    return 'liberado';
  });
  if (recado) await avisar(env, db, recado);
  return res;
}

// Dinheiro devolvido na InfinitePay: tira o acesso. Só vale para o mesmo pagamento que liberou o pedido.
async function devolver(env, db, id, v, pago, site) {
  let recado;
  const res = await tentar(async () => {
    recado = null;
    const p = await db.ler('pedidos', id);
    if (!p || p.status !== 'feito' || p.devolvido || p.pagamento?.transacao !== v.transacao || p.pagamento.slug !== v.slug || await codigoDoPedido(p) !== v.codigo) return 'desconhecido';
    const rid = `${p.uid}_reembolso_${p.item}`, r = await db.ler('pedidos', rid), aberto = r?.status === 'novo', oque = `${(await itemDoPedido(db, p.tipo, p.item))?.nome || p.item} (${await quem(db, p)})`;
    // O aviso não tem assinatura. Sem pedido de reembolso e com a InfinitePay ainda dizendo "pago", quem decide é o Chefe.
    if (!site.automatico || (pago && !aberto)) {
      if (p.avisadoDevolucao) return 'analise';
      if (!await db.gravar([db.muda(['pedidos', id], [[['avisadoDevolucao'], true]], p.versao)])) return false;
      recado = `A InfinitePay avisou uma devolução de ${oque}. Não mexi no acesso: confira em Vendas e, se for o caso, encerre no painel.`;
      return 'analise';
    }
    const a = await db.ler('acessos', p.uid), m = await retirada(db, p, a);
    if (!await db.gravar([db.muda(['pedidos', id], [[['devolvido'], hora(agora())]], p.versao), ...(aberto ? [db.muda(['pedidos', rid], [[['status'], 'feito'], [['por'], 'servidor']], r.versao)] : []), ...(m ? [db.muda(['acessos', p.uid], m.campos, a.versao), ...(m.outros || [])] : [])])) return false;
    recado = `Devolução confirmada: ${oque}. O acesso já foi encerrado.`;
    return 'devolvido';
  });
  if (recado) await avisar(env, db, recado);
  return res;
}

const compraDe = async (db, p) => (await Promise.all(COMPRA.map(t => db.ler('pedidos', `${p.uid}_${t}_${p.item}`)))).find(c => c?.status === 'feito' && !c.devolvido);
// Cancelamento e reembolso pedidos pelo aluno. As regras do banco já conferiram o prazo e de quem é.
async function pedido(env, db, id, site) {
  let recado, botao;
  const res = await tentar(async () => {
    recado = botao = null;
    const p = await db.ler('pedidos', id);
    if (!p || p.status !== 'novo' || !['cancelar', 'reembolso'].includes(p.tipo)) return 'nada';
    const a = await db.ler('acessos', p.uid);
    if (p.tipo === 'cancelar' && site.automatico) {
      const s = a?.assinatura, vale = s?.plano === p.item;
      if (!await db.gravar([db.muda(['pedidos', id], [[['status'], 'feito'], [['por'], 'servidor']], p.versao), ...(vale ? [db.muda(['acessos', p.uid], [[['assinatura', 'status'], 'cancelada']], a.versao)] : [])])) return false;
      if (vale) recado = `Assinatura cancelada: ${s.nome || p.item} (${await quem(db, p)}). O acesso segue até ${dia(ms(s.ate))}. Você não precisa fazer nada.`;
      return 'feito';
    }
    if (p.avisado) return 'analise';
    const c = await compraDe(db, p), codigo = await codigoDoPedido(p);
    if (!await db.gravar([db.muda(['pedidos', id], [[['avisado'], codigo]], p.versao)])) return false;
    if (p.tipo === 'reembolso') botao = [[{ text: 'Reembolso enviado', callback_data: 'd:' + codigo }]];
    const nome = c ? (await itemDoPedido(db, c.tipo, c.item))?.nome : a?.assinatura?.plano === p.item ? a.assinatura.nome : null;
    const pessoa = await quem(db, p);
    recado = p.tipo === 'cancelar' ? `Pedido de cancelamento: ${nome || p.item} (${pessoa}). Confirme no painel, em Pedidos.`
      : `Pedido de reembolso\n\nPessoa: ${pessoa}\nCompra: ${nome || p.item}${c?.pago ? `\nValor: ${reais(c.pago.valor)} ${c.pago.meio}\nPago em: ${diaHora(ms(c.pago.quando))}${c.pago.recibo ? `\nComprovante: ${c.pago.recibo}` : ''}` : ''}\n\nO nome é o do site. Se outra pessoa pagou, ache a venda pelo valor e pela hora.\n\nNo app da InfinitePay, abra Vendas, toque nessa venda e devolva o valor. Depois, toque no botão abaixo: eu encerro o acesso e fecho o pedido.`;
    return 'analise';
  });
  // Aviso que não saiu volta na próxima ronda.
  if (recado && !await avisar(env, db, recado, botao) && res === 'analise') await db.gravar([db.muda(['pedidos', id], [[['avisado']]])]);
  return res;
}

// "Reembolso enviado", no Telegram: pergunta uma vez e, no sim, faz o mesmo que "Já devolvi, tirar acesso" no painel.
async function botao(env, db, q) {
  const c = await db.ler('servidor', 'telegram'), m = q.message, [, acao, codigo] = /^([dsv]):([0-9a-f]{32})$/.exec(q.data || '') || [];
  if (!c || q.from?.id !== c.chat || m?.chat?.id !== c.chat || !codigo) return;
  const responde = texto => telegram(env, 'answerCallbackQuery', { callback_query_id: q.id, text: texto });
  const teclas = inline_keyboard => telegram(env, 'editMessageReplyMarkup', { chat_id: c.chat, message_id: m.message_id, reply_markup: { inline_keyboard } });
  const fim = async (texto, curto) => { await telegram(env, 'editMessageText', { chat_id: c.chat, message_id: m.message_id, text: `${m.text}\n\n${texto}`, link_preview_options: { is_disabled: true } }); await responde(curto); };
  // O código muda a cada pedido, então um botão antigo não encerra um pedido novo.
  const achar = async () => { const p = (await db.buscar('pedidos', [['avisado', 'EQUAL', codigo]], 1))[0]; return p?.tipo === 'reembolso' ? p : null; };
  const resolvido = p => fim(!p ? 'Este pedido não existe mais.' : p.status === 'feito' ? 'Este pedido já estava concluído.' : 'Este pedido foi recusado no painel. Não mexi no acesso.', 'Nada mudou.');
  let p = await achar();
  if (p?.status !== 'novo') return resolvido(p);
  if (acao === 'v') { await teclas([[{ text: 'Reembolso enviado', callback_data: 'd:' + codigo }]]); return responde('Tudo bem, nada mudou.'); }
  if (acao === 'd') {
    const compra = await compraDe(db, p), nome = String((await db.ler('usuarios', p.uid))?.nome || esconder(p.email)).slice(0, 40);
    await teclas([[{ text: `Sim, devolvi${compra?.pago ? ' ' + reais(compra.pago.valor) : ''} a ${nome}`, callback_data: 's:' + codigo }], [{ text: 'Ainda não', callback_data: 'v:' + codigo }]]);
    return responde('Confirme para encerrar o acesso.');
  }
  const ok = await tentar(async () => {
    p = await achar();
    if (p?.status !== 'novo') return 'antes';
    const a = await db.ler('acessos', p.uid), sai = await retirada(db, p, a), compra = await compraDe(db, p);
    return await db.gravar([db.muda(['pedidos', p.id], [[['status'], 'feito'], [['por'], 'telegram']], p.versao), ...(compra ? [db.muda(['pedidos', compra.id], [[['devolvido'], hora(agora())]], compra.versao)] : []), ...(sai ? [db.muda(['acessos', p.uid], sai.campos, a.versao), ...(sai.outros || [])] : [])]) && 'agora';
  });
  return ok === 'antes' ? resolvido(p) : fim('Concluído: acesso encerrado e pedido fechado.', 'Pronto!');
}

// "Testar com R$ 1,00", do painel. Não libera nada: mostra se os avisos de pagamento e de devolução chegam, e com quais campos.
async function teste(env, db, v, r, corpo) {
  const t = await db.ler('servidor', 'teste'), conhecido = t?.transacao === v.transacao;
  if (!r.pago && !conhecido) return 'desconhecido';
  if (!conhecido) await db.gravar([db.muda(['servidor', 'teste'], [[['transacao'], v.transacao], [['quando'], hora(agora())]])]);
  const nome = corpo.event ?? corpo.type ?? corpo.status;
  await avisar(env, db, `Teste da Zerei: chegou um aviso da InfinitePay${nome ? ` (${String(nome).slice(0, 40)})` : ''}. Ela diz que o pagamento está ${r.pago ? `confirmado: ${reais(r.valor)} ${r.meio}` : 'não pago ou devolvido'}.`);
  return 'teste';
}

const texto = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max ? v : null;
async function aviso(env, db, id, corpo) {
  const v = { codigo: texto(corpo.order_nsu, 60), slug: texto(corpo.invoice_slug ?? corpo.slug, 100), transacao: texto(corpo.transaction_nsu, 100), recibo: comprovante(corpo.receipt_url) };
  if (!v.codigo || !v.slug || !v.transacao) return 'desconhecido';
  const site = await db.ler('config', 'site');
  if (!site?.infinitetag) throw Error('Falta a InfiniteTag em config/site');
  const r = await conferir(env, site.infinitetag, v);
  // Só os nomes dos campos vão para o registro, nunca dados de quem comprou.
  const estorno = /refund|cancel|estorn|chargeback/i.test([corpo.event, corpo.type, corpo.status].filter(x => typeof x === 'string').join(' '));
  console.log(JSON.stringify({ campos: Object.keys(corpo).slice(0, 40), estorno, pago: r.pago }));
  if (v.codigo.startsWith('teste-')) return teste(env, db, v, r, corpo);
  if (estorno || !r.pago) return devolver(env, db, id, v, r.pago, site);
  return comprar(env, db, id, v, r, site);
}

async function ronda(env, db) {
  const site = await db.ler('config', 'site');
  for (const p of await db.buscar('pedidos', [['status', 'EQUAL', 'novo'], ['tipo', 'IN', TIPOS]], 40)) try {
    if (!COMPRA.includes(p.tipo)) { if (!p.avisado || (p.tipo === 'cancelar' && site?.automatico)) await pedido(env, db, p.id, site || {}); continue; }
    if (!p.pagamento || !site?.infinitetag || (p.avisado && !site.automatico) || ms(p.criadoEm) < Date.now() - 3 * 864e5) continue;
    const v = { codigo: await codigoDoPedido(p), ...p.pagamento }, r = await conferir(env, site.infinitetag, v);
    if (r.pago) await comprar(env, db, p.id, v, r, site);
  } catch (e) { console.error('ronda', e.message); }
}

const ID = /^[A-Za-z0-9]{1,128}_(curso|plano|pacote|cancelar|reembolso)_[A-Za-z0-9_-]{1,120}$/;
export default {
  async fetch(req, env) {
    const u = new URL(req.url), cors = { 'access-control-allow-origin': env.ORIGEM || 'https://zereicursos.com.br', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST', vary: 'origin' };
    const diz = (d, status = 200) => Response.json(d, { status, headers: cors });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      const db = banco(env), id = u.searchParams.get('p') || '';
      if (req.method === 'GET' && u.pathname === '/ligar') return new Response(await ligarTelegram(env, db, u.origin), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
      if (req.method !== 'POST') return diz({ erro: 'nada aqui' }, 404);
      if (u.pathname === '/telegram') {
        if (!env.TELEGRAM_TOKEN || req.headers.get('x-telegram-bot-api-secret-token') !== await senhaDoBot(env)) return diz({ erro: 'nada aqui' }, 404);
        const q = (await req.json()).callback_query;
        if (q) await botao(env, db, q);
        return diz({});
      }
      if (u.pathname === '/pedido') return ID.test(id) ? diz({ resultado: await pedido(env, db, id, await db.ler('config', 'site') || {}) }) : diz({ erro: 'pedido' }, 404);
      if (u.pathname !== '/infinitepay' || (id !== 'teste' && !ID.test(id))) return diz({ erro: 'nada aqui' }, 404);
      const t = await req.text();
      let corpo;
      try { corpo = t.length <= 20000 && JSON.parse(t); } catch { /* cai no 200 abaixo: repetir não conserta */ }
      return diz({ resultado: corpo && typeof corpo === 'object' ? await aviso(env, db, id, corpo) : 'desconhecido' });
    } catch (e) {
      console.error(e.message);
      return diz({ erro: 'tente de novo' }, 400); // a InfinitePay repete o aviso quando a resposta não é 200
    }
  },
  scheduled: (ev, env) => ronda(env, banco(env))
};
