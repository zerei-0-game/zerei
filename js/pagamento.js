// Checkout da InfinitePay sem chave: o site cria o link com a InfiniteTag, que é pública, e o admin confere antes de liberar.
// O comprador pode mexer no próprio navegador, então a resposta que ele vê nunca libera nada: quem decide é a conferência no admin.
const API = 'https://api.checkout.infinitepay.io/';
const chamar = async (rota, corpo) => {
  const r = await fetch(API + rota, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(`InfinitePay ${r.status}: ${d.error || ''}`);
  return d;
};
export const limparTag = t => String(t || '').trim().replace(/^\$/, '');
export const centavos = v => Math.round(v * 100);

// Código do pedido na InfinitePay. Muda a cada compra (usa a hora do servidor), então um pagamento antigo não serve para um pedido novo.
export async function codigoDoPedido(p) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${p.id}|${p.criadoEm.toMillis()}`));
  return [...new Uint8Array(h)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}
// Servidor da liberação automática (servidor/worker.js), em config/site.servidor. Vazio = o admin libera em Pedidos.
const rotaDoServidor = (servidor, rota, pedido) => { try { const u = new URL(rota, servidor); u.searchParams.set('p', pedido); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
// O servidor confere tudo de novo, então daqui só vão códigos. Se ele não responder, o aviso da InfinitePay ou a ronda de 15 minutos resolve.
export async function chamarServidor(servidor, rota, pedido, corpo = {}) {
  const u = rotaDoServidor(servidor, rota, pedido);
  if (!u) return null;
  try { return (await (await fetch(u, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(15000) })).json()).resultado || null; }
  catch (e) { console.warn('servidor', e.message); return null; }
}
export async function criarPagamento(tag, codigo, descricao, valor, pagina, servidor, pedido) {
  const aviso = rotaDoServidor(servidor, 'infinitepay', pedido);
  const d = await chamar('links', { handle: tag, order_nsu: codigo, redirect_url: new URL(pagina, location.href).href, items: [{ quantity: 1, price: centavos(valor), description: descricao }], ...(aviso ? { webhook: { url: aviso, events: ['paid', 'refunded', 'canceled'] } } : {}) });
  const u = new URL(d.url || d.link);
  if (u.protocol !== 'https:' || !/(^|\.)infinitepay\.(io|com\.br)$/.test(u.hostname)) throw Error('Endereço de pagamento estranho: ' + u.hostname);
  return u.href;
}
// Quem paga volta com os dados do pagamento no endereço.
export function voltaDoPagamento() {
  const q = new URLSearchParams(location.search), v = { codigo: q.get('order_nsu'), slug: q.get('slug'), transacao: q.get('transaction_nsu'), recibo: q.get('receipt_url') };
  return v.codigo && v.slug && v.transacao ? v : null;
}
export async function conferir(tag, v) {
  const d = await chamar('payment_check', { handle: tag, order_nsu: v.codigo, transaction_nsu: v.transacao, slug: v.slug });
  return { pago: d.success === true && d.paid === true, valor: d.amount || 0, meio: d.capture_method === 'pix' ? 'no Pix' : `no cartão, em ${d.installments || 1}x` };
}
