import { $, $$, esc, reais, data, fb, auth, db, ler, lista, cursosDaVitrine, usuario, ehAdmin, aviso, acao, perguntar, pedir, capa, preco, temPreco, linkSeguro } from './base.js';
import { abrirProgresso, ligarJogo, resumoDoCurso, emitirCertificado } from './progresso.js';
import { cena } from './pixel.js';
import { usaCaminho, caminho } from './caminho.js';
import { lerVinculos, supervisionado, gravarBoletim, cronometro, telaFamilia } from './familia.js';
import { GERAIS, completar, lerAjustes, salvarAjustes, desenhar, janela, perguntarIdade } from './ajustes.js';

const tela = $('#tela');
const u = await usuario;
if (!u) location.replace('entrar.html?depois=' + encodeURIComponent('membros.html' + location.hash));
else iniciar().catch(e => { console.error(e); tela.innerHTML = '<div class="painel"><h1>Não deu para abrir</h1><p>Confira sua internet e atualize a página.</p></div>'; });

let acesso, admin, planos, site, fam = { filhos: [], resps: [] };
const agora = () => Date.now();
const assinante = () => (acesso.assinatura?.ate?.toMillis() || 0) > agora();
const pode = c => admin || c.id in (acesso.cursos || {}) || (assinante() && c.noPlano && c.status === 'publicado');

async function iniciar() {
  const ref = fb.doc(db, 'usuarios', u.uid);
  const [perfil, a, adm, p, s] = await Promise.all([ler('usuarios', u.uid), ler('acessos', u.uid), ehAdmin(u), ler('config', 'planos'), ler('config', 'site')]);
  // Se a supervisão não carregar, o resto do site continua.
  fam = await lerVinculos(u).catch(e => { console.error(e); return fam; });
  if (!perfil) await fb.setDoc(ref, { nome: (u.displayName || '').slice(0, 80), email: u.email, criadoEm: fb.serverTimestamp() });
  acesso = a || {}; admin = adm; planos = p || {}; site = s || {};
  addEventListener('hashchange', rota);
  rota();
  if (supervisionado(fam)) atualizarBoletins().catch(console.error);
}
// Cobre o que mudou em outro aparelho ou antes de o vínculo existir.
async function atualizarBoletins() {
  const ler2 = k => lista(fb.collection(db, 'usuarios', u.uid, k)), [ps, bs] = await Promise.all([ler2('progresso'), ler2('boletim')]);
  for (const p of ps) if ((bs.find(b => b.id === p.id)?.atualizadoEm?.toMillis() || 0) < p.atualizadoEm.toMillis()) { const c = await ler('cursos', p.id).catch(() => null); if (c) await gravarBoletim(u, c); }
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
  const f = { cursos: meus, vitrine, assinatura, conta, familia: () => familia(id, mod), ajustes: () => ajustes(id), curso: () => mod ? jogar(id, mod) : curso(id) }[t] || meus;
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
const quantos = c => c.modulos?.length ? `<span class="fino">${c.modulos.length} módulos${c.modulos.some(m => m.gratis) ? ', com fase grátis' : ''}</span>` : '';
const cartao = (c, texto, p, verbo = 'Abrir') => `<a class="curso" href="#curso/${esc(c.id)}">${capa(c)}<div class="corpo"><h3>${esc(c.titulo)}</h3><p>${esc(c.resumo)}</p>${p ? (r => barra(r.parte, r.dito) + `<span class="fino">${r.dito}</span>`)(resumoDoCurso(c, p)) : quantos(c)}<div class="pe"><b class="valor">${esc(texto)}</b><span class="btn peq">${p ? 'Continuar' : verbo}</span></div></div></a>`;
const meusPedidos = () => lista(fb.query(fb.collection(db, 'pedidos'), fb.where('uid', '==', u.uid)));
// Fase onde a pessoa parou: a primeira que ainda não foi zerada.
const proxima = (c, p) => (c.modulos || []).find(m => m.temConteudo && !p?.modulos?.[m.id]?.concluido);

async function meus() {
  const [vit, progs] = await Promise.all([cursosDaVitrine(), lista(fb.collection(db, 'usuarios', u.uid, 'progresso'))]);
  const achados = new Map(vit.map(c => [c.id, c])), ps = new Map(progs.map(p => [p.id, p])), meu = c => c.id in (acesso.cursos || {}), dono = c => meu(c) ? 'Seu para sempre' : 'Pela assinatura';
  for (const id of Object.keys(acesso.cursos || {})) if (!achados.has(id)) { const c = await ler('cursos', id); if (c) achados.set(id, c); }
  const cs = [...achados.values()].filter(c => meu(c) || (assinante() && c.noPlano && c.status === 'publicado'));
  const nome = (u.displayName || '').split(' ')[0], ultima = c => ps.get(c.id)?.atualizadoEm?.toMillis() || 0;
  const c = [...cs].sort((a, b) => ultima(b) - ultima(a))[0], p = c && ps.get(c.id), prox = c && proxima(c, p), r = c && resumoDoCurso(c, p);
  const feitos = cs.flatMap(x => Object.values(ps.get(x.id)?.modulos || {})), soma = k => feitos.reduce((n, m) => n + (m[k] || 0), 0);
  const numeros = [[feitos.filter(m => m.concluido).length, 'módulos zerados'], [soma('feitas'), 'missões feitas'], [soma('estrelas'), 'estrelas']];
  const novos = vit.filter(x => !cs.includes(x));
  const resps = fam.resps.filter(v => v.status === 'ativo').map(v => v.nomeResponsavel), pend = fam.resps.some(v => v.status === 'pendente'), menor = !fam.resps.length && (await lerAjustes(u)).geral.idade !== 'adulto';
  const faixa = pend ? '<div class="vem"><h3>Alguém quer acompanhar seus estudos</h3><a href="#familia">Ver quem é</a></div>' : resps.length ? `<p>${esc(resps.join(' e '))} ${resps.length > 1 ? 'acompanham' : 'acompanha'} seu desempenho. <a href="#familia">Ver o que aparece</a></p>` : menor ? '<div class="vem"><h3>Mostre seu progresso em casa</h3><a href="#familia">Chamar meu responsável</a></div>' : '';
  const html = `<div class="rua"><canvas class="cena" id="rua" aria-hidden="true"></canvas></div><div class="painel"><div class="linha entre"><h1>${nome ? `Oi, ${esc(nome)}` : 'Meus cursos'}</h1>${feitos.length ? `<ul class="conta-n">${numeros.map(([n, d]) => `<li><b>${n}</b>${d}</li>`).join('')}</ul>` : ''}</div>${faixa}${c
    ? `<article class="continua">${capa(c)}<div><span class="selo on">${dono(c)}</span><h2>${esc(c.titulo)}</h2>${barra(r.parte, r.dito)}<p>${r.dito}.${prox ? ` ${p ? 'Você parou em' : 'Comece por'} ${esc(prox.titulo)}.` : ''}</p>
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
  return { html: `<div class="painel"><h1>Vitrine</h1>${grupos.map(([t, l]) => `<section class="pilha"><h2>${t}</h2><div class="cartoes">${l.map(c => cartao(c, pode(c) ? 'Liberado' : naLista(c) ? 'Você está na lista' : preco(c), null, pode(c) ? 'Jogar' : 'Conhecer')).join('')}</div></section>`).join('') || '<p>Os primeiros cursos estão chegando.</p>'}
    <div class="vem"><h3>Outros cursos vêm aí</h3><p>Os próximos aparecem aqui assim que forem anunciados.</p></div></div>` };
}

async function curso(id) {
  const [c, p, cfg] = await Promise.all([ler('cursos', id).catch(() => null), ler('usuarios', u.uid, 'progresso', id), lerAjustes(u)]);
  if (!c) return { html: '<div class="painel"><h1>Curso não encontrado</h1><a href="#vitrine">Voltar para a vitrine</a></div>' };
  const livre = pode(c), breve = c.status === 'em_breve', mods = c.modulos || [], r = resumoDoCurso(c, p), trilha = usaCaminho(cfg.geral);
  const prox = livre && proxima(c, p);
  const botao = livre ? (prox ? `<a class="btn" href="#curso/${esc(c.id)}/${esc(prox.id)}">${p ? 'Continuar' : 'Começar'}: ${esc(prox.titulo)}</a>` : '') : breve ? '<button class="btn" id="pede">Quero saber quando sair</button>'
    : temPreco(c.preco) ? `<button class="btn" id="pede">Comprar por ${reais(c.preco)}</button>` : '';
  const linha = (m, i) => {
    const abre = m.temConteudo && (livre || m.gratis), f = p?.modulos?.[m.id];
    const verbo = f?.concluido ? 'Rever' : f?.feitas ? 'Continuar' : livre ? 'Jogar' : 'Jogar grátis';
    return `<li><span class="num ${f?.concluido ? 'ok' : abre ? '' : 'nao'}" aria-hidden="true">${i + 1}</span><div class="cresce"><strong>${esc(m.titulo)}</strong><span>${esc(m.resumo)}</span>${f?.total
      ? barra(f.feitas / f.total, `${f.feitas} de ${f.total}`) + `<span class="fino">${f.concluido ? 'Zerado' : `${f.feitas} de ${f.total}`}${f.nota != null ? `, nota ${f.nota}` : ''}</span>` : ''}</div>${abre
      ? `<a class="btn peq ${f?.concluido ? 'claro' : ''}" href="#curso/${esc(c.id)}/${esc(m.id)}">${verbo}</a>` : `<span class="selo">${m.temConteudo ? 'Bloqueado' : 'Em produção'}</span>`}</li>`;
  };
  const cert = !c.certificado?.ativo || !livre ? '' : p?.certificado
    ? `<div class="vazio"><h2>Você zerou este curso!</h2><a class="btn" href="certificado.html?c=${esc(p.certificado)}">Ver meu certificado</a></div>`
    : r.zerado ? `<form class="vazio" id="cert"><h2>Você zerou este curso!</h2><p>Confira seu nome completo. Depois de emitido, ele não muda.</p><label style="width:100%;max-width:460px">Nome no certificado<input id="cnome" minlength="3" maxlength="80" required autocomplete="name" value="${esc(u.displayName)}"></label><button class="btn">Emitir certificado</button></form>`
    : '<p>Zere todos os módulos para emitir seu certificado.</p>';
  const html = `<div class="painel"><div class="lados"><div class="pilha"><h1>${esc(c.titulo)}</h1><p>${esc(c.descricao || c.resumo)}</p>${p && mods.length ? barra(r.parte, r.dito) + `<span>${r.dito}</span>` : ''}
    <div class="linha">${livre ? '<span class="selo on">Liberado para você</span>' : `<b style="font:400 31px/1 var(--jogo)">${esc(preco(c))}</b>`}${botao}${livre && c.opcoes?.length ? `<a href="#ajustes/${esc(c.id)}">Configurações do curso</a>` : ''}</div>
    ${!livre && c.noPlano && (planos.mensal?.ativo || planos.anual?.ativo) ? '<a href="#assinatura">Também entra na assinatura</a>' : ''}</div>
    <div style="box-shadow:var(--moldura);margin:4px">${capa(c)}</div></div>
    ${mods.length ? `<div class="pilha"><div class="linha entre"><h2>Módulos</h2><div class="modos" role="group" aria-label="Como ver os módulos"><button data-modo="caminho" aria-pressed="${trilha}">Caminho</button><button data-modo="lista" aria-pressed="${!trilha}">Lista</button></div></div>${trilha ? caminho(c, p, livre, admin) : `<div class="caixa"><ol class="lista">${mods.map(linha).join('')}</ol></div>`}</div>` : ''}${cert}</div>`;
  return { html, liga: () => {
    $$('[data-modo]').forEach(b => b.onclick = () => acao(b, async () => { await salvarAjustes(u, 'geral', GERAIS, { ...cfg.geral, modulos: b.dataset.modo }, cfg.semIdade); const y = scrollY; await rota(); scrollTo(0, y); }));
    $$('[data-fechado]').forEach(b => b.onclick = () => aviso(b.dataset.fechado));
    if ($('#pede')) $('#pede').onclick = e => acao(e.currentTarget, () => breve ? avisar(c) : comprar('curso', c.id, c.titulo, c.linkPagamento));
    if ($('#cert')) $('#cert').onsubmit = e => { e.preventDefault(); acao(e.submitter, async () => {
      const nome = $('#cnome').value.trim().replace(/\s+/g, ' ');
      if (!await perguntar('Emitir com este nome?', nome, 'Emitir')) return;
      location.href = 'certificado.html?c=' + await emitirCertificado(u, c, p, nome);
    }); };
  } };
}

async function avisar(c) {
  aviso(await pedir(u, 'aviso', c.id) ? 'Anotado! Você está na lista deste curso.' : 'Você já está na lista deste curso.');
}

// Enquanto não há pagamento automático: registra o pedido, abre o link de pagamento e o admin libera.
async function comprar(tipo, item, nome, link) {
  const url = linkSeguro(link);
  if (!await perguntar(nome, url
    ? `Você vai para a página de pagamento. Use o mesmo e-mail da sua conta (${u.email}). A liberação acontece depois que o pagamento for conferido.`
    : `Vamos registrar seu pedido, e a Zerei responde no e-mail ${u.email} com o pagamento.`, url ? 'Ir para o pagamento' : 'Fazer o pedido')) return;
  await pedir(u, tipo, item);
  if (url) location.href = url;
  else aviso('Pedido registrado. A resposta chega no seu e-mail.');
}

async function jogar(id, mod) {
  const c = await ler('cursos', id).catch(() => null), m = (c?.modulos || []).find(m => m.id === mod);
  const aula = await ler('cursos', id, 'conteudo', mod).catch(e => { if (e.code !== 'permission-denied') throw e; });
  if (!aula?.html) return { html: `<div class="painel"><h1>Fase bloqueada</h1><p>Libere o curso para jogar esta fase.</p><a class="btn" style="justify-self:start" href="#curso/${esc(id)}">Voltar para o curso</a></div>` };
  // Se o progresso não carregar, a tela dá erro em vez de abrir zerada e gravar por cima.
  const [prog, cfg] = await Promise.all([abrirProgresso(u, id, mod), lerAjustes(u, c)]);
  return { html: `<div class="jogo"><div><a href="#curso/${esc(id)}">Voltar</a><b class="cresce">${esc(m?.titulo || '')}</b><span class="fino" id="salvo" role="status"></span><button id="engrenagem">Configurações</button></div><iframe title="Fase do curso" sandbox="allow-scripts allow-popups allow-downloads allow-modals" allow="fullscreen"></iframe></div>`,
    liga: async () => {
      const q = $('.jogo iframe'), relogio = supervisionado(fam) ? cronometro(u, c) : null;
      const jogo = ligarJogo(q, prog, (u.displayName || '').split(' ')[0], t => { if ($('#salvo')) $('#salvo').textContent = t; }, cfg, v => {
        cfg.curso = completar(c.opcoes, { ...cfg.curso, ...v });
        acao(null, () => salvarAjustes(u, id, c.opcoes, cfg.curso));
      }, relogio?.usou);
      sair = async () => { await jogo.sair(); if (relogio) await Promise.race([relogio.sair(), new Promise(r => setTimeout(r, 2500))]); };
      $('#engrenagem').onclick = () => janela(u, c, cfg, jogo.mudou);
      if (cfg.semIdade) await perguntarIdade(u, cfg);
      q.srcdoc = aula.html;
    } };
}

async function assinatura() {
  const a = acesso.assinatura;
  const [peds, vit] = await Promise.all([meusPedidos(), cursosDaVitrine()]);
  const NOME = { mensal: 'Plano mensal', anual: 'Plano anual' };
  const cancelando = a?.status === 'cancelada' || peds.some(p => p.tipo === 'cancelar' && p.status === 'novo');
  const ofertas = ['mensal', 'anual'].filter(k => planos[k]?.ativo && temPreco(planos[k].preco));
  let html = '<div class="painel"><h1>Assinatura</h1>';
  if (assinante()) html += `<div class="vazio"><h2>${NOME[a.plano] || 'Assinatura'}</h2><p>${cancelando
    ? `Cancelamento pedido. Seu acesso continua até ${data(a.ate)}.` : `Ativa até ${data(a.ate)}.`}</p>${cancelando ? '' : '<button class="btn claro" id="cancela">Cancelar assinatura</button>'}</div>`;
  else {
    if (a?.ate) html += `<p>Sua assinatura terminou em ${data(a.ate)}.</p>`;
    html += ofertas.length ? `<div class="planos">${ofertas.map(k => `<div class="plano"><h3>${NOME[k]}</h3><b class="valor">${reais(planos[k].preco)}</b><span>${k === 'mensal' ? 'por mês' : 'por ano'}</span><p>${esc(planos[k].texto || 'Todos os cursos do plano liberados enquanto a assinatura estiver ativa.')}</p>${peds.some(p => p.tipo === 'plano' && p.item === k && p.status === 'novo') ? '<span class="selo breve">Pedido em análise</span>' : ''}<button class="btn" data-plano="${k}">Assinar</button></div>`).join('')}</div>`
      : '<div class="vazio"><h2>A assinatura ainda não abriu</h2><p>Enquanto isso, veja os cursos na vitrine e entre na lista dos que estão em produção.</p><a class="btn" href="#vitrine">Ver a vitrine</a></div>';
    const noPlano = vit.filter(c => c.noPlano);
    html += `<div class="duas-col"><div class="caixa"><h2>Assinar</h2><ul class="ha"><li>Libera os cursos do plano que estiverem à venda</li><li>Cursos novos do plano entram sem custo a mais</li><li>O acesso vale enquanto a assinatura estiver ativa</li><li>Se cancelar, você joga até o fim do período pago</li></ul>${noPlano.length ? `<p>No plano: ${noPlano.map(c => `<a href="#curso/${esc(c.id)}">${esc(c.titulo)}</a>${c.status === 'em_breve' ? ' (em produção)' : ''}`).join(', ')}.</p>` : ''}</div>
      <div class="caixa"><h2>Comprar um curso</h2><ul class="ha"><li>Você paga uma vez, só pelo curso que quer</li><li>O curso fica seu para sempre</li><li>Não depende de assinatura</li></ul></div></div>`;
  }
  const TIPO = { curso: 'Compra de curso', plano: 'Assinatura', cancelar: 'Cancelamento', aviso: 'Aviso de lançamento' }, ST = { novo: 'Em análise', feito: 'Concluído', recusado: 'Não aprovado' };
  if (peds.length) html += `<div class="pilha"><h2>Seus pedidos</h2><div class="caixa"><ul class="lista">${peds.sort((x, y) => y.criadoEm - x.criadoEm).map(p => `<li><div class="cresce"><strong>${TIPO[p.tipo]}: ${esc(NOME[p.item] || vit.find(c => c.id === p.item)?.titulo || p.item)}</strong><span>${data(p.criadoEm)}</span></div><span class="selo">${p.tipo === 'aviso' && p.status === 'novo' ? 'Na lista' : ST[p.status] || ''}</span></li>`).join('')}</ul></div></div>`;
  return { html: html + '</div>', liga: () => {
    $$('[data-plano]').forEach(b => b.onclick = () => acao(b, async () => { const k = b.dataset.plano; await comprar('plano', k, NOME[k], planos[k].linkPagamento); }));
    if ($('#cancela')) $('#cancela').onclick = e => acao(e.currentTarget, async () => {
      if (!await perguntar('Cancelar assinatura?', `Você continua com acesso até ${data(a.ate)}.`, 'Cancelar assinatura')) return;
      await pedir(u, 'cancelar', a.plano);
      aviso('Pedido de cancelamento registrado.');
      rota();
    });
  } };
}

async function ajustes(id) {
  const cs = (await cursosDaVitrine()).filter(c => c.opcoes?.length && pode(c)), c = cs.find(c => c.id === id), v = await lerAjustes(u, c);
  return { html: `<div class="painel"><h1>Configurações</h1>${cs.length ? `<nav class="guias" aria-label="Configurações"><a href="#ajustes" ${c ? '' : 'aria-current="page"'}>Geral</a>${cs.map(x => `<a href="#ajustes/${esc(x.id)}" ${x === c ? 'aria-current="page"' : ''}>${esc(x.titulo)}</a>`).join('')}</nav>` : ''}
    <p>${c ? 'Valem só para este curso.' : 'Valem para todos os cursos.'}</p><div class="caixa"><div class="opcoes" id="ops"></div></div></div>`,
  liga: () => desenhar($('#ops'), u, c ? c.id : 'geral', c ? c.opcoes : GERAIS, c ? v.curso : v.geral) };
}

async function conta() {
  const comSenha = u.providerData.some(p => p.providerId === 'password');
  const [progs, vit] = await Promise.all([lista(fb.collection(db, 'usuarios', u.uid, 'progresso')), cursosDaVitrine()]), certs = progs.filter(p => p.certificado);
  return { html: `<div class="painel"><h1>Conta</h1><div class="duas-col"><form class="caixa" id="perfil"><h2>Seus dados</h2><label>Seu nome<input id="nome" maxlength="80" required value="${esc(u.displayName)}"></label>
    <label>E-mail<input id="email" value="${esc(u.email)}" disabled></label><p class="fino">Conta criada em ${new Date(u.metadata.creationTime).toLocaleDateString('pt-BR')}.</p><div class="linha"><button class="btn">Salvar</button>${comSenha ? '<button class="txt" type="button" id="senha">Trocar senha</button>' : ''}</div></form>
    <div class="pilha"><div class="caixa"><h2>Certificados</h2>${certs.length ? `<ul class="ha">${certs.map(p => `<li><a href="certificado.html?c=${esc(p.certificado)}">${esc(vit.find(c => c.id === p.id)?.titulo || 'Ver certificado')}</a></li>`).join('')}</ul>` : '<p>Os certificados que você emitir ficam guardados aqui.</p>'}</div>
    <div class="caixa"><h2>Ajuda</h2>${site.contato ? `<p>Precisa de ajuda ou quer excluir a conta? Escreva para <a href="mailto:${esc(site.contato)}">${esc(site.contato)}</a>.</p>` : ''}<p><a href="./#duvidas">Dúvidas comuns</a></p><p><a href="#ajustes">Configurações dos jogos</a></p><p><a href="privacidade.html">Privacidade</a></p></div>
    ${admin ? '<div class="caixa" id="adm"><h2>Administração</h2><p>Só a sua conta vê este quadro.</p><a class="btn claro" style="justify-self:start" href="admin.html">Abrir o painel</a></div>' : ''}</div></div></div>`,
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
