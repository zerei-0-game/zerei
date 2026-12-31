import { $, $$, esc, reais, data, fb, auth, db, ler, lista, lerCurso, lerEstilos, cursosDaVitrine, usuario, ehAdmin, aviso, acao, perguntar, pedir, capa, preco, parcelas, temPreco, linkSeguro } from './base.js';
import { abrirProgresso, ligarJogo, resumoDoCurso, emitirCertificado, abertos, proxima } from './progresso.js';
import { planosAbertos, cartaoPlano, VENDAS, REEMBOLSO, reembolsaveis, lerVagas, guardarPasses, quadroVagas } from './plano.js';
import { cena } from './pixel.js';
import { pacotesAbertos, cursosDoPacote, cartaoPacote, capasDoPacote, ditoEconomia } from './pacotes.js';
import { mascararCpf, cpfValido } from './cpf.js';
import { usaCaminho, caminho } from './caminho.js';
import { lerVinculos, supervisionado, gravarBoletim, cronometro, telaFamilia } from './familia.js';
import { limparTag, codigoDoPedido, criarPagamento, voltaDoPagamento, conferir, chamarServidor } from './pagamento.js';
import { medir } from './medicao.js';
import { GERAIS, completar, lerAjustes, salvarAjustes, aplicarTema, desenhar, janela, perguntarIdade } from './ajustes.js';

const tela = $('#tela');
const u = await usuario;
if (!u) location.replace('entrar?depois=' + encodeURIComponent('membros' + location.search + location.hash));
else iniciar().catch(e => { console.error(e); tela.innerHTML = '<div class="painel"><h1>Não deu para abrir</h1><p>Confira sua internet e atualize a página.</p></div>'; });

let acesso, admin, planos, site, pacotes, fam = { filhos: [], resps: [] }, vagas = { dou: [], tenho: [] };
const agora = () => Date.now();
const assinante = () => (acesso.assinatura?.ate?.toMillis() || 0) > agora();
const meu = c => c.id in (acesso.cursos || {});
const daVaga = c => vagas.tenho.find(v => v.curso === c.id);
const pelaAssinatura = c => assinante() && !acesso.assinatura.vagas && c.noPlano && c.status === 'publicado';
const pode = c => admin || meu(c) || !!daVaga(c) || pelaAssinatura(c);
// O admin vê os mesmos cadeados do aluno, e pode abrir tudo enquanto a aba estiver aberta.
const revisando = () => admin && sessionStorage.getItem('zerei:revisar') === '1';
async function carregarVagas() { vagas = await lerVagas(u); await guardarPasses(u, vagas); }

async function iniciar() {
  const ref = fb.doc(db, 'usuarios', u.uid);
  const [perfil, a, adm, p, s, cfg, pac, vinculos] = await Promise.all([ler('usuarios', u.uid), ler('acessos', u.uid), ehAdmin(u), ler('config', 'planos'), ler('config', 'site'), lerAjustes(u), ler('config', 'pacotes').catch(() => null),
    // Se estes não carregarem, o resto do site continua.
    lerVinculos(u).catch(e => { console.error(e); return fam; }), carregarVagas().catch(console.error), lerEstilos(u).catch(console.error)]);
  fam = vinculos;
  if (!perfil) await fb.setDoc(ref, { nome: (u.displayName || '').slice(0, 80), email: u.email, criadoEm: fb.serverTimestamp() });
  acesso = a || {}; admin = adm; planos = p || {}; site = s || {}; pacotes = pac || {};
  aplicarTema(cfg.geral, cfg.semIdade);
  if (cfg.semIdade) await perguntarIdade(u, cfg);
  await receberPagamento().catch(e => { console.error(e); recado = 'Não deu para conferir o pagamento agora. Atualize a página em alguns minutos.'; });
  addEventListener('hashchange', rota);
  rota();
  if (supervisionado(fam)) atualizarBoletins().catch(console.error);
}
// Cobre o que mudou em outro aparelho ou antes de o vínculo existir.
async function atualizarBoletins() {
  const ler2 = k => lista(fb.collection(db, 'usuarios', u.uid, k)), [ps, bs] = await Promise.all([ler2('progresso'), ler2('boletim')]);
  for (const p of ps) if ((bs.find(b => b.id === p.id)?.atualizadoEm?.toMillis() || 0) < p.atualizadoEm.toMillis()) { const c = await lerCurso(p.id).catch(() => null); if (c) await gravarBoletim(u, c); }
}
async function familia(id, mod) {
  fam = await lerVinculos(u);
  return telaFamilia(u, fam, id, mod, async mudou => {
    fam = await lerVinculos(u);
    if (mudou && supervisionado(fam)) await atualizarBoletins();
    await rota();
  });
}
$('#sair').onclick = async () => { await fb.signOut(auth); location.href = './'; };

let vez = 0, sair;
async function rota() {
  const [t, id, mod] = (location.hash.slice(1) || 'cursos').split('/');
  $$('#abas a').forEach(a => a.classList.toggle('aqui', a.hash === '#' + t));
  const n = ++vez, fecha = sair;
  sair = null;
  $$('dialog.ajustes').forEach(d => d.remove());
  await fecha?.();
  if (n !== vez) return;
  const f = { cursos: meus, vitrine, assinatura, conta, familia: () => familia(id, mod), ajustes: () => ajustes(id), curso: () => mod ? jogar(id, mod) : curso(id), pacote: () => pacote(id) }[t] || meus;
  try {
    const depois = await f();
    if (n !== vez) return;
    tela.innerHTML = depois.html;
    depois.liga?.();
    scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    if (n === vez) tela.innerHTML = '<div class="painel"><h1>Não deu para carregar</h1><p>Confira sua internet e atualize a página.</p></div>';
  }
}

const barra = (parte, dito) => `<div class="barra-prog" role="img" aria-label="${esc(dito)}"><i style="width:${Math.round(parte * 100)}%"></i></div>`;
const quantos = c => c.modulos?.length ? `<span class="fino">${c.modulos.length} módulos${c.modulos.some(m => m.gratis) ? ', com módulo grátis' : ''}</span>` : '';
const cartao = (c, texto, p, verbo = 'Abrir') => `<a class="curso" href="#curso/${esc(c.id)}">${capa(c)}<div class="corpo"><h3>${esc(c.titulo)}</h3><p>${esc(c.resumo)}</p>${p ? (r => barra(r.parte, r.dito) + `<span class="fino">${r.dito}</span>`)(resumoDoCurso(c, p)) : quantos(c)}<div class="pe"><b class="valor">${esc(texto)}</b><span class="btn peq">${p ? 'Continuar' : verbo}</span></div></div></a>`;
const meusPedidos = () => lista(fb.query(fb.collection(db, 'pedidos'), fb.where('uid', '==', u.uid)));

async function meus() {
  const [vit, progs] = await Promise.all([cursosDaVitrine(), lista(fb.collection(db, 'usuarios', u.uid, 'progresso'))]);
  const achados = new Map(vit.map(c => [c.id, c])), ps = new Map(progs.map(p => [p.id, p])), dono = c => { const v = daVaga(c); return meu(c) ? 'Seu para sempre' : v && v.pagador !== u.uid ? `Plano de ${v.nomePagador || 'família'}` : 'Pela assinatura'; };
  for (const id of [...Object.keys(acesso.cursos || {}), ...vagas.tenho.map(v => v.curso)]) if (!achados.has(id)) { const c = await lerCurso(id); if (c) achados.set(id, c); }
  const cs = [...achados.values()].filter(c => meu(c) || daVaga(c) || pelaAssinatura(c));
  const nome = (u.displayName || '').split(' ')[0], ultima = c => ps.get(c.id)?.atualizadoEm?.toMillis() || 0;
  const c = [...cs].sort((a, b) => ultima(b) - ultima(a))[0], p = c && ps.get(c.id), prox = c && proxima(c, p), r = c && resumoDoCurso(c, p);
  const feitos = cs.flatMap(x => Object.values(ps.get(x.id)?.modulos || {})), soma = k => feitos.reduce((n, m) => n + (m[k] || 0), 0);
  const numeros = [[feitos.filter(m => m.concluido).length, 'módulos zerados'], [soma('feitas'), 'missões feitas'], [soma('estrelas'), 'estrelas']];
  const novos = vit.filter(x => !cs.includes(x));
  const resps = fam.resps.filter(v => v.status === 'ativo' && v.tipo !== 'plano').map(v => v.nomeResponsavel), pend = fam.resps.some(v => v.status === 'pendente'), menor = !fam.resps.length && (await lerAjustes(u)).geral.idade !== 'adulto';
  const faixa = pend ? '<div class="vem"><h3>Você tem um convite em Família</h3><a href="#familia">Ver quem é</a></div>' : resps.length ? `<p>${esc(resps.join(' e '))} ${resps.length > 1 ? 'acompanham' : 'acompanha'} seu desempenho. <a href="#familia">Ver o que aparece</a></p>` : menor ? '<div class="vem"><h3>Mostre seu progresso em casa</h3><a href="#familia">Chamar meu responsável</a></div>' : '';
  const html = `<div class="rua"><canvas class="cena" id="rua" aria-hidden="true"></canvas></div><div class="painel"><div class="linha entre"><h1>${nome ? `Oi, ${esc(nome)}` : 'Meus cursos'}</h1>${feitos.length ? `<ul class="conta-n">${numeros.map(([n, d]) => `<li><b>${n}</b>${d}</li>`).join('')}</ul>` : ''}</div>${faixa}${c
    ? `<article class="continua">${capa(c)}<div><span class="selo on">${esc(dono(c))}</span><h2>${esc(c.titulo)}</h2>${barra(r.parte, r.dito)}<p>${r.dito}.${prox ? ` ${p ? 'Você parou em' : 'Comece por'} ${esc(prox.titulo)}.` : ''}</p>
      <div class="linha">${prox ? `<a class="btn" href="#curso/${esc(c.id)}/${esc(prox.id)}">${p ? 'Continuar' : 'Começar'}</a>` : ''}<a class="btn claro" href="#curso/${esc(c.id)}">Ver os módulos</a></div></div></article>
      ${cs.length > 1 ? `<div class="pilha"><h2>Também na sua estante</h2><div class="cartoes">${cs.filter(x => x !== c).map(x => cartao(x, dono(x), ps.get(x.id), 'Começar')).join('')}</div></div>` : ''}`
    : '<div class="vazio"><h2>Sua estante ainda está vazia</h2><p>Quando você liberar um curso, ele aparece aqui.</p><a class="btn" href="#vitrine">Ver a vitrine</a></div>'}
    ${novos.length ? `<div class="vem"><h3>Para jogar depois</h3>${novos.slice(0, 3).map(x => `<a href="#curso/${esc(x.id)}">${esc(x.titulo)}</a>`).join('')}</div>` : ''}</div>`;
  return { html, liga: () => cena($('#rua'), c ? Math.floor(r.parte * 3) : 0) };
}

async function vitrine() {
  const [cs, peds] = await Promise.all([cursosDaVitrine(), meusPedidos()]);
  const naLista = c => peds.some(p => p.tipo === 'aviso' && p.item === c.id && p.status === 'novo');
  const grupos = [['Para jogar agora', cs.filter(c => pode(c) || c.status === 'publicado')], ['Em produção', cs.filter(c => !pode(c) && c.status !== 'publicado')]].filter(g => g[1].length);
  const juntos = pacotesAbertos(pacotes, cs).filter(x => !acesso.pacotes?.[x.id]); // quem já comprou não precisa ver de novo
  return { html: `<div class="painel"><h1>Vitrine</h1>${juntos.length ? `<section class="pilha"><h2>Cursos juntos, com desconto</h2><div class="cartoes">${juntos.map(x => cartaoPacote(x, cs)).join('')}</div></section>` : ''}${grupos.map(([t, l]) => `<section class="pilha"><h2>${t}</h2><div class="cartoes">${l.map(c => cartao(c, pode(c) ? 'Liberado' : naLista(c) ? 'Você está na lista' : preco(c), null, pode(c) ? 'Jogar' : 'Conhecer')).join('')}</div></section>`).join('') || '<p>Os primeiros cursos estão chegando.</p>'}
    <div class="vem"><h3>Outros cursos vêm aí</h3><p>Os próximos aparecem aqui assim que forem anunciados.</p></div></div>` };
}

async function pacote(id) {
  const [cs, peds] = await Promise.all([cursosDaVitrine(), meusPedidos()]), x = pacotesAbertos(pacotes, cs).find(x => x.id === id);
  if (!x) return { html: '<div class="painel"><h1>Pacote não encontrado</h1><a href="#vitrine">Voltar para a vitrine</a></div>' };
  const l = cursosDoPacote(x, cs), tem = l.filter(meu), analise = peds.some(p => p.tipo === 'pacote' && p.item === id && p.status === 'novo');
  const parc = parcelas({ status: 'publicado', preco: x.preco }, site);
  const html = `<div class="painel"><div class="lados"><div class="pilha"><h1>${esc(x.nome)}</h1><p>${esc(x.texto || `${l.length} cursos numa compra só. Você paga uma vez, e todos ficam seus.`)}</p>
    <div class="linha">${tem.length === l.length ? '<span class="selo on">Você já tem estes cursos</span>' : `<b class="valor-g">${reais(x.preco)}</b>${analise ? '<span class="selo breve">Pedido em análise</span>' : ''}${site.vendas ? '<button class="btn" id="levar">Comprar o pacote</button>' : `<span class="selo">${VENDAS}</span>`}`}</div>
    ${ditoEconomia(x, cs) ? `<p>${esc(ditoEconomia(x, cs))}</p>` : ''}${parc ? `<p>No cartão, ${parc.replace('ou ', 'em ')}</p>` : ''}${tem.length && tem.length < l.length ? `<p>Você já tem ${esc(tem.map(c => c.titulo).join(', '))}. Veja se ainda vale a pena levar o pacote.</p>` : ''}<p class="fino">${REEMBOLSO} O reembolso é do pacote inteiro.</p></div>
    <div style="box-shadow:var(--moldura);margin:4px">${capasDoPacote(x, cs)}</div></div>
    <div class="pilha"><h2>O que vem no pacote</h2><div class="cartoes">${l.map(c => cartao(c, meu(c) ? 'Você já tem' : `Avulso, ${preco(c)}`, null, 'Ver o curso')).join('')}</div></div></div>`;
  return { html, liga: () => { if ($('#levar')) $('#levar').onclick = e => acao(e.currentTarget, () => comprar('pacote', id, x.nome, '', x.preco)); } };
}

async function curso(id) {
  const [c, p, cfg] = await Promise.all([lerCurso(id).catch(() => null), ler('usuarios', u.uid, 'progresso', id), lerAjustes(u)]);
  if (!c) return { html: '<div class="painel"><h1>Curso não encontrado</h1><a href="#vitrine">Voltar para a vitrine</a></div>' };
  const livre = pode(c), breve = c.status === 'em_breve', mods = c.modulos || [], r = resumoDoCurso(c, p), trilha = usaCaminho(cfg.geral), ab = abertos(c, p), rev = revisando();
  const prox = livre && proxima(c, p);
  const botao = livre ? (prox ? `<a class="btn" href="#curso/${esc(c.id)}/${esc(prox.id)}">${p ? 'Continuar' : 'Começar'}: ${esc(prox.titulo)}</a>` : '') : breve ? '<button class="btn" id="pede">Quero saber quando sair</button>'
    : temPreco(c.preco) ? `<button class="btn" id="pede">Comprar por ${reais(c.preco)}</button>` : '';
  const provar = !livre && mods.find(m => m.gratis && m.temConteudo), amostra = provar ? `<a class="btn claro" href="#curso/${esc(c.id)}/${esc(provar.id)}">${p?.modulos?.[provar.id]?.concluido ? 'Rever o módulo grátis' : p?.modulos?.[provar.id] ? 'Continuar o módulo grátis' : 'Jogar um módulo grátis'}</a>` : '';
  const linha = (m, i) => {
    const tem = m.temConteudo && (livre || m.gratis), abre = tem && (ab[i] || rev), testa = tem && !abre && livre && m.teste, f = p?.modulos?.[m.id];
    const verbo = f?.concluido ? 'Rever' : f?.feitas ? 'Continuar' : livre ? 'Jogar' : 'Jogar grátis';
    return `<li><span class="num ${f?.concluido ? 'ok' : abre ? '' : 'nao'}" aria-hidden="true">${i + 1}</span><div class="cresce"><strong>${esc(m.titulo)}</strong><span>${esc(m.resumo)}</span>${f?.total
      ? barra(f.feitas / f.total, `${f.feitas} de ${f.total}`) + `<span class="fino">${f.concluido ? 'Zerado' : `${f.feitas} de ${f.total}`}${f.nota != null ? `, nota ${f.nota}` : ''}</span>` : ''}</div>${abre
      ? `<a class="btn peq ${f?.concluido ? 'claro' : ''}" href="#curso/${esc(c.id)}/${esc(m.id)}">${verbo}</a>` : testa ? `<a class="btn peq claro" href="#curso/${esc(c.id)}/${esc(m.id)}">Já sei: fazer o teste</a>` : `<span class="selo">${!m.temConteudo ? 'Em produção' : tem ? 'Zere o anterior' : 'Bloqueado'}</span>`}</li>`;
  };
  const cert = !c.certificado?.ativo || !livre ? '' : p?.certificado
    ? `<div class="vazio"><h2>Você zerou este curso!</h2><a class="btn" href="certificado?c=${esc(p.certificado)}">Ver meu certificado</a></div>`
    : r.zerado ? `<form class="vazio" id="cert"><h2>Você zerou este curso!</h2><p>Preencha os dados do seu certificado. Você confere tudo antes de emitir.</p><label style="width:100%;max-width:460px">Nome completo, como no documento<input id="cnome" minlength="3" maxlength="80" required autocomplete="name" value="${esc(u.displayName)}"></label><label style="width:100%;max-width:460px">CPF (opcional)<input id="ccpf" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="000.000.000-00"></label><p class="fino">O CPF ajuda uma empresa ou escola a confirmar que o certificado é seu. Só os seis números do meio aparecem e ficam guardados. O número completo não sai deste aparelho.</p><button class="btn">Revisar e emitir</button></form>`
    : '<p>Zere todos os módulos para emitir seu certificado.</p>';
  const html = `<div class="painel"><div class="lados"><div class="pilha"><h1>${esc(c.titulo)}</h1><p>${esc(c.descricao || c.resumo)}</p>${p && mods.length ? barra(r.parte, r.dito) + `<span>${r.dito}</span>` : ''}
    <div class="linha">${livre ? '<span class="selo on">Liberado para você</span>' : `<b class="valor-g">${esc(preco(c))}</b>`}${!livre && breve ? `<span class="selo">${VENDAS}</span>` : ''}${botao}${amostra}${livre && c.opcoes?.length ? `<a href="#ajustes/${esc(c.id)}">Configurações do curso</a>` : ''}</div>
    ${!livre && c.noPlano && planosAbertos(planos).length ? '<a href="#assinatura">Também entra na assinatura</a>' : ''}${!livre && parcelas(c, site) ? `<p>No cartão, ${parcelas(c, site).replace('ou ', 'em ')}</p>` : ''}${!livre && temPreco(c.preco) ? `<p class="fino">${REEMBOLSO}</p>` : ''}</div>
    <div style="box-shadow:var(--moldura);margin:4px">${capa(c)}</div></div>
    ${mods.length ? `<div class="pilha"><div class="linha entre"><h2>Módulos</h2><div class="modos" role="group" aria-label="Como ver os módulos"><button data-modo="caminho" aria-pressed="${trilha}">Caminho</button><button data-modo="lista" aria-pressed="${!trilha}">Lista</button></div></div>${livre && mods.some(m => m.teste) ? '<p>Cada módulo abre quando você zera o anterior. Já sabe o assunto? Acerte 80% do teste e pule para ele.</p>' : ''}${admin ? `<label class="marca-ok"><input type="checkbox" id="rev" ${rev ? 'checked' : ''}>Abrir todos os módulos para revisar (só o admin vê)</label>` : ''}${trilha ? caminho(c, p, livre, rev) : `<div class="caixa"><ol class="lista">${mods.map(linha).join('')}</ol></div>`}</div>` : ''}${cert}</div>`;
  return { html, liga: () => {
    $$('[data-modo]').forEach(b => b.onclick = () => acao(b, async () => { await salvarAjustes(u, 'geral', GERAIS, { ...cfg.geral, modulos: b.dataset.modo }, cfg.semIdade); const y = scrollY; await rota(); scrollTo(0, y); }));
    if ($('#rev')) $('#rev').onchange = e => { sessionStorage.setItem('zerei:revisar', e.target.checked ? '1' : '0'); rota(); };
    $$('[data-fechado]').forEach(b => b.onclick = () => aviso(b.dataset.fechado));
    if ($('#pede')) $('#pede').onclick = e => acao(e.currentTarget, () => breve ? avisar(c) : comprar('curso', c.id, c.titulo, c.linkPagamento, c.preco));
    if ($('#cert')) $('#cert').onsubmit = e => { e.preventDefault(); acao(e.submitter, async () => {
      const nome = $('#cnome').value.trim().replace(/\s+/g, ' '), cpf = $('#ccpf').value.trim();
      if (!/\S \S/.test(nome)) return aviso('Escreva o nome completo, com sobrenome.', true);
      if (cpf && !cpfValido(cpf)) return aviso('Este CPF não confere. Corrija ou deixe em branco.', true);
      const dados = [['Nome', nome], ['CPF', cpf ? mascararCpf(cpf) : 'Não vai aparecer'], ['Curso', c.pro?.titulo || c.oficial || c.titulo], ['Carga horária', `${c.certificado.horas} horas`], ['Nota final', `${p.modulos[c.certificado.modulo]?.nota ?? 0} de 100`]];
      if (!await revisar(dados)) return;
      location.href = 'certificado?c=' + await emitirCertificado(u, c, p, nome, cpf ? mascararCpf(cpf) : '');
    }); };
  } };
}

// Última conferência: o certificado não muda depois de emitido.
const revisar = dados => new Promise(ok => {
  const d = document.createElement('dialog');
  d.innerHTML = `<form method="dialog"><h2>Está tudo certo?</h2><dl class="confere">${dados.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl><p>Depois de emitido, o certificado não muda.</p><div class="acoes"><button class="btn claro" value="nao">Corrigir</button><button class="btn" value="sim">Emitir certificado</button></div></form>`;
  d.onclose = () => { ok(d.returnValue === 'sim'); d.remove(); };
  document.body.append(d);
  d.showModal();
});

async function avisar(c) {
  aviso(await pedir(u, 'aviso', c.id) ? 'Anotado! Você está na lista deste curso.' : 'Você já está na lista deste curso.');
}

// Volta da InfinitePay: guarda os dados do pagamento no pedido, para o admin conferir e liberar.
let recado = '';
async function receberPagamento() {
  let comprou;
  const v = voltaDoPagamento();
  if (!v) return;
  const novos = (await meusPedidos()).filter(p => p.status === 'novo' && ['curso', 'plano', 'pacote'].includes(p.tipo));
  let meu;
  for (const p of novos) if (await codigoDoPedido(p) === v.codigo) meu = p;
  if (meu) {
    await fb.updateDoc(fb.doc(db, 'pedidos', meu.id), { pagamento: { slug: v.slug, transacao: v.transacao } });
    const r = await chamarServidor(site.servidor, 'infinitepay', meu.id, { order_nsu: v.codigo, invoice_slug: v.slug, transaction_nsu: v.transacao, receipt_url: v.recibo });
    if (r === 'liberado') { acesso = await ler('acessos', u.uid) || {}; await carregarVagas().catch(console.error); }
    const pago = r === 'liberado' || (await conferir(limparTag(site.infinitetag), v)).pago;
    if (pago) comprou = meu;
    recado = r === 'liberado' ? 'Pagamento recebido! Seu acesso já está liberado.' : pago ? 'Pagamento recebido! A Zerei confere e libera o seu acesso.' : 'O pagamento ainda não foi confirmado. Se você já pagou, a Zerei confere e libera o seu acesso.';
  }
  // O aviso da InfinitePay pode ter chegado antes da pessoa: aí o pedido já está concluído.
  else if ((await meusPedidos()).some(p => p.status === 'feito' && p.pagamento?.transacao === v.transacao)) recado = 'Pagamento recebido! Seu acesso já está liberado.';
  history.replaceState(null, '', location.pathname + '#assinatura');
  // Depois de limpar o endereço, para os códigos do pagamento não irem junto.
  if (comprou) medir('Purchase', { currency: 'BRL', value: Number(sessionStorage.getItem('zerei:valor')) || 0, content_ids: [comprou.item], content_type: 'product' });
}

const automatico = () => !!site.servidor && site.automatico === true;
// Registra o pedido, leva para o pagamento e o admin libera. Um link próprio do curso ou do plano vale mais que o checkout.
async function comprar(tipo, item, nome, link, valor) {
  const url = linkSeguro(link), tag = limparTag(site.infinitetag);
  if (!url && tag && site.vendas) {
    if (!await perguntar(nome, `${REEMBOLSO} Você vai para a página da InfinitePay pagar ${reais(valor)} no Pix ou no cartão. Depois de pagar, toque em Continuar para voltar à Zerei.${tipo === 'plano' ? ' O pagamento vale por um período do plano e não se repete sozinho.' : ''} ${automatico() ? 'O acesso abre assim que o pagamento é confirmado.' : 'O acesso é liberado depois da conferência.'}`, 'Ir para o pagamento', true)) return;
    await pedir(u, tipo, item);
    const p = await ler('pedidos', `${u.uid}_${tipo}_${item}`);
    try { sessionStorage.setItem('zerei:valor', valor); } catch {}
    try { location.href = await criarPagamento(tag, await codigoDoPedido(p), `Zerei: ${nome}`, valor, 'membros', site.servidor, p.id); }
    catch (e) { console.error(e); aviso('A página de pagamento não abriu. Tente de novo em alguns minutos.', true); }
    return;
  }
  if (!await perguntar(nome, REEMBOLSO + ' ' + (url
    ? `Você vai para a página de pagamento. Use o mesmo e-mail da sua conta (${u.email}). A liberação acontece depois que o pagamento for conferido.`
    : `Vamos registrar seu pedido, e a Zerei responde no e-mail ${u.email} com o pagamento.`), url ? 'Ir para o pagamento' : 'Fazer o pedido', true)) return;
  await pedir(u, tipo, item);
  if (url) location.href = url;
  else aviso('Pedido registrado. A resposta chega no seu e-mail.');
}

async function jogar(id, mod) {
  const c = await lerCurso(id).catch(() => null), m = (c?.modulos || []).find(m => m.id === mod);
  const p = c && await ler('usuarios', u.uid, 'progresso', id), i = (c?.modulos || []).indexOf(m);
  if (m && !m.teste && pode(c) && !revisando() && !abertos(c, p)[i]) return { html: `<div class="painel"><h1>Este módulo ainda está fechado</h1><p>Zere “${esc(c.modulos[i - 1].titulo)}” para abrir.</p><a class="btn" style="justify-self:start" href="#curso/${esc(id)}">Voltar para o curso</a></div>` };
  const aula = await ler('cursos', id, 'conteudo', mod).catch(e => { if (e.code !== 'permission-denied') throw e; });
  if (!aula?.html) return { html: `<div class="painel"><h1>Fase bloqueada</h1><p>Libere o curso para jogar esta fase.</p><a class="btn" style="justify-self:start" href="#curso/${esc(id)}">Voltar para o curso</a></div>` };
  // Se o progresso não carregar, a tela dá erro em vez de abrir zerada e gravar por cima.
  const [prog, cfg] = await Promise.all([abrirProgresso(u, id, mod), lerAjustes(u, c)]);
  return { html: `<div class="jogo"><div><a href="#curso/${esc(id)}">Voltar</a><b class="cresce">${esc(m?.titulo || '')}</b><span class="fino" id="salvo" role="status"></span><button id="engrenagem">Configurações</button></div><iframe title="Fase do curso" sandbox="allow-scripts allow-popups allow-downloads allow-modals" allow="fullscreen"></iframe></div>`,
    liga: async () => {
      const q = $('.jogo iframe'), relogio = supervisionado(fam) ? cronometro(u, c) : null;
      const jogo = ligarJogo(q, prog, (u.displayName || '').split(' ')[0], t => { if ($('#salvo')) $('#salvo').textContent = t; }, cfg, v => {
        const { estilo, ...resto } = v; // o estilo se troca nas configurações do site
        cfg.curso = completar(c.opcoes, { ...cfg.curso, ...resto });
        acao(null, () => salvarAjustes(u, id, c.opcoes, cfg.curso));
      }, relogio?.usou, admin, id);
      sair = async () => { await jogo.sair(); if (relogio) await Promise.race([relogio.sair(), new Promise(r => setTimeout(r, 2500))]); };
      $('#engrenagem').onclick = () => janela(u, c, cfg, () => { jogo.mudou(); lerCurso(id).then(x => { const b = $('.jogo b'); if (b) b.textContent = x.modulos.find(m => m.id === mod)?.titulo || ''; }).catch(console.error); });
      if (cfg.semIdade) await perguntarIdade(u, cfg);
      q.srcdoc = aula.html;
    } };
}

async function assinatura() {
  const a = acesso.assinatura;
  const [peds, vit] = await Promise.all([meusPedidos(), cursosDaVitrine()]);
  const cancelando = a?.status === 'cancelada' || peds.some(p => p.tipo === 'cancelar' && p.status === 'novo');
  const ofertas = planosAbertos(planos), nomePlano = k => planos.itens?.[k]?.nome || (k === a?.plano && a.nome) || 'Plano', nomePacote = k => pacotes.itens?.[k]?.nome || acesso.pacotes?.[k]?.nome;
  const quadro = assinante() && a.vagas > 0 ? quadroVagas(u, a, vagas, fam, vit, async () => { await carregarVagas(); await rota(); }) : null;
  const devolver = reembolsaveis(acesso), pediu = x => peds.some(p => p.tipo === 'reembolso' && p.item === x.item && p.status === 'novo'), oque = x => x.pacote ? nomePacote(x.item) : x.plano ? nomePlano(x.item) : vit.find(c => c.id === x.item)?.titulo || x.item;
  const reembolso = devolver.length ? `<section class="pilha"><h2>Reembolso</h2><p>Você pode pedir o dinheiro de volta em até 7 dias depois da liberação. Quando a devolução é feita, o acesso é encerrado.</p><div class="caixa"><ul class="lista">${devolver.map(x => `<li><div class="cresce"><strong>${esc(oque(x))}</strong><span>Prazo: até ${new Date(x.fim).toLocaleDateString('pt-BR')}</span></div>${pediu(x) ? '<span class="selo breve">Pedido em análise</span>' : `<button class="btn peq claro" data-devolve="${esc(x.item)}">Pedir reembolso</button>`}</li>`).join('')}</ul></div></section>` : '';
  let html = '<div class="painel"><h1>Assinatura</h1>' + (recado ? `<div class="vazio" role="status"><h2>${esc(recado)}</h2></div>` : '');
  recado = '';
  if (assinante()) html += `<div class="vazio"><h2>${esc(nomePlano(a.plano))}</h2><p>${cancelando
    ? `${a.status === 'cancelada' ? 'Assinatura cancelada' : 'Cancelamento pedido'}. Seu acesso continua até ${data(a.ate)}.` : `Ativa até ${data(a.ate)}.`}</p>${cancelando ? '' : '<button class="btn claro" id="cancela">Cancelar assinatura</button>'}</div>${devolver.some(x => x.plano) ? reembolso : ''}${quadro ? quadro.html : ''}`;
  else {
    if (a?.ate) html += `<p>Sua assinatura terminou em ${data(a.ate)}.</p>`;
    html += ofertas.length ? `<div class="planos">${ofertas.map(x => cartaoPlano(x, site.vendas ? `<button class="btn" data-plano="${esc(x.id)}">Assinar</button>` : '', peds.some(p => p.tipo === 'plano' && p.item === x.id && p.status === 'novo') ? '<span class="selo breve">Pedido em análise</span>' : '')).join('')}</div>${site.vendas ? '' : `<p>${VENDAS} Estes são os preços previstos.</p>`}<p>${REEMBOLSO}</p>`
      : '<div class="vazio"><h2>A assinatura ainda não abriu</h2><p>Enquanto isso, veja os cursos na vitrine e entre na lista dos que estão em produção.</p><a class="btn" href="#vitrine">Ver a vitrine</a></div>';
    const noPlano = vit.filter(c => c.noPlano);
    html += `<div class="duas-col"><div class="caixa"><h2>Assinar</h2><ul class="ha"><li>Você escolhe quantos cursos quer</li><li>No plano família, cada curso pode ir para uma pessoa, com a própria conta e o próprio progresso</li><li>O acesso vale enquanto a assinatura estiver ativa</li><li>Se cancelar, você joga até o fim do período pago</li></ul>${noPlano.length ? `<p>No plano: ${noPlano.map(c => `<a href="#curso/${esc(c.id)}">${esc(c.titulo)}</a>${c.status === 'em_breve' ? ' (em produção)' : ''}`).join(', ')}.</p>` : ''}</div>
      <div class="caixa"><h2>Comprar um curso</h2><ul class="ha"><li>Você paga uma vez, só pelo curso que quer</li><li>O curso fica seu para sempre</li><li>Não depende de assinatura</li></ul></div></div>`;
  }
  if (!(assinante() && devolver.some(x => x.plano))) html += reembolso;
  const TIPO = { reembolso: 'Reembolso', curso: 'Compra de curso', pacote: 'Compra de pacote', plano: 'Assinatura', cancelar: 'Cancelamento', aviso: 'Aviso de lançamento' }, ST = { novo: 'Em análise', feito: 'Concluído', recusado: 'Não aprovado' };
  if (peds.length) html += `<div class="pilha"><h2>Seus pedidos</h2><div class="caixa"><ul class="lista">${peds.sort((x, y) => y.criadoEm - x.criadoEm).map(p => `<li><div class="cresce"><strong>${TIPO[p.tipo]}: ${esc(p.tipo === 'plano' || p.tipo === 'cancelar' ? nomePlano(p.item) : vit.find(c => c.id === p.item)?.titulo || planos.itens?.[p.item]?.nome || nomePacote(p.item) || p.item)}</strong><span>${data(p.criadoEm)}</span></div><span class="selo">${p.tipo === 'aviso' && p.status === 'novo' ? 'Na lista' : ST[p.status] || ''}</span></li>`).join('')}</ul></div></div>`;
  return { html: html + '</div>', liga: () => {
    quadro?.liga();
    $$('[data-devolve]').forEach(b => b.onclick = () => acao(b, async () => {
      const x = devolver.find(d => d.item === b.dataset.devolve);
      if (!await perguntar('Pedir reembolso?', `A Zerei devolve o valor de ${oque(x)} e encerra o acesso${x.plano && a.vagas ? ', inclusive das pessoas do plano' : ''}. A resposta chega no e-mail ${u.email}.`, 'Pedir reembolso')) return;
      await pedir(u, 'reembolso', x.item);
      await chamarServidor(site.servidor, 'pedido', `${u.uid}_reembolso_${x.item}`);
      aviso('Pedido de reembolso registrado.');
      rota();
    }));
    $$('[data-plano]').forEach(b => b.onclick = () => acao(b, async () => { const k = b.dataset.plano; await comprar('plano', k, nomePlano(k), planos.itens[k].linkPagamento, planos.itens[k].preco); }));
    if ($('#cancela')) $('#cancela').onclick = e => acao(e.currentTarget, async () => {
      if (!await perguntar('Cancelar assinatura?', `Você continua com acesso até ${data(a.ate)}.`, 'Cancelar assinatura')) return;
      await pedir(u, 'cancelar', a.plano);
      const feito = await chamarServidor(site.servidor, 'pedido', `${u.uid}_cancelar_${a.plano}`) === 'feito';
      if (feito) acesso = await ler('acessos', u.uid) || {};
      aviso(feito ? 'Assinatura cancelada.' : 'Pedido de cancelamento registrado.');
      rota();
    });
  } };
}

async function ajustes(id) {
  const cs = (await cursosDaVitrine()).filter(c => c.opcoes?.length && pode(c)), c = cs.find(c => c.id === id), v = await lerAjustes(u, c);
  return { html: `<div class="painel"><h1>Configurações</h1>${cs.length ? `<nav class="guias" aria-label="Configurações"><a href="#ajustes" ${c ? '' : 'aria-current="page"'}>Geral</a>${cs.map(x => `<a href="#ajustes/${esc(x.id)}" ${x === c ? 'aria-current="page"' : ''}>${esc(x.titulo)}</a>`).join('')}</nav>` : ''}
    <p>${c ? 'Valem só para este curso.' : 'Valem para todos os cursos.'}</p><div class="caixa"><div class="opcoes" id="ops"></div></div></div>`,
  liga: () => desenhar($('#ops'), u, c ? c.id : 'geral', c ? c.opcoes : GERAIS, c ? v.curso : v.geral, null, async () => {
    // O nome dos cursos acompanha a versão escolhida.
    for (const x of await cursosDaVitrine()) { const a = $(`.guias a[href="#ajustes/${CSS.escape(x.id)}"]`); if (a) a.textContent = x.titulo; }
  }) };
}

async function conta() {
  const comSenha = u.providerData.some(p => p.providerId === 'password');
  const [progs, vit] = await Promise.all([lista(fb.collection(db, 'usuarios', u.uid, 'progresso')), cursosDaVitrine()]), certs = progs.filter(p => p.certificado);
  return { html: `<div class="painel"><h1>Conta</h1><div class="duas-col"><form class="caixa" id="perfil"><h2>Seus dados</h2><label>Seu nome<input id="nome" maxlength="80" required value="${esc(u.displayName)}"></label>
    <label>E-mail<input id="email" value="${esc(u.email)}" disabled></label><p class="fino">Conta criada em ${new Date(u.metadata.creationTime).toLocaleDateString('pt-BR')}.</p><div class="linha"><button class="btn">Salvar</button>${comSenha ? '<button class="txt" type="button" id="senha">Trocar senha</button>' : ''}</div></form>
    <div class="pilha"><div class="caixa"><h2>Certificados</h2>${certs.length ? `<ul class="ha">${certs.map(p => `<li><a href="certificado?c=${esc(p.certificado)}">${esc(vit.find(c => c.id === p.id)?.titulo || 'Ver certificado')}</a></li>`).join('')}</ul>` : '<p>Os certificados que você emitir ficam guardados aqui.</p>'}</div>
    <div class="caixa"><h2>Ajuda</h2>${site.contato ? `<p>Precisa de ajuda ou quer excluir a conta? Escreva para <a href="mailto:${esc(site.contato)}">${esc(site.contato)}</a>.</p>` : ''}<p><a href="./#duvidas">Dúvidas comuns</a></p><p><a href="#ajustes">Configurações e visual</a></p><p><a href="termos">Termos de compra</a></p><p><a href="privacidade">Privacidade</a></p></div>
    ${admin ? '<div class="caixa" id="adm"><h2>Administração</h2><p>Só a sua conta vê este quadro.</p><a class="btn claro" style="justify-self:start" href="admin">Abrir o painel</a></div>' : ''}</div></div></div>`,
  liga: () => {
    $('#perfil').onsubmit = e => { e.preventDefault(); acao(e.submitter, async () => {
      const nome = $('#nome').value.trim();
      await fb.updateProfile(u, { displayName: nome });
      await fb.updateDoc(fb.doc(db, 'usuarios', u.uid), { nome });
      aviso('Nome salvo.');
    }); };
    if ($('#senha')) $('#senha').onclick = e => acao(e.currentTarget, async () => { await fb.sendPasswordResetEmail(auth, u.email); aviso('Enviamos um e-mail para você trocar a senha.'); });
  } };
}
