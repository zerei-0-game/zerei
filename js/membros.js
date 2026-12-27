import { $, $$, esc, reais, data, fb, auth, db, ler, lista, cursosDaVitrine, usuario, ehAdmin, aviso, acao, perguntar, pedir, capa, preco, temPreco, linkSeguro } from './base.js';
import { abrirProgresso, ligarJogo, resumoDoCurso, emitirCertificado } from './progresso.js';
import { GERAIS, completar, lerAjustes, salvarAjustes, desenhar, janela, perguntarIdade } from './ajustes.js';

const tela = $('#tela');
const u = await usuario;
if (!u) location.replace('entrar.html?depois=' + encodeURIComponent('membros.html' + location.hash));
else iniciar().catch(e => { console.error(e); tela.innerHTML = '<div class="painel"><h1>Não deu para abrir</h1><p>Confira sua internet e atualize a página.</p></div>'; });

let acesso, admin, planos, site;
const agora = () => Date.now();
const assinante = () => (acesso.assinatura?.ate?.toMillis() || 0) > agora();
const pode = c => admin || c.id in (acesso.cursos || {}) || (assinante() && c.noPlano && c.status === 'publicado');

async function iniciar() {
  const ref = fb.doc(db, 'usuarios', u.uid);
  const [perfil, a, adm, p, s] = await Promise.all([ler('usuarios', u.uid), ler('acessos', u.uid), ehAdmin(u), ler('config', 'planos'), ler('config', 'site')]);
  if (!perfil) await fb.setDoc(ref, { nome: (u.displayName || '').slice(0, 80), email: u.email, criadoEm: fb.serverTimestamp() });
  acesso = a || {}; admin = adm; planos = p || {}; site = s || {};
  $('#adm').hidden = !admin;
  addEventListener('hashchange', rota);
  rota();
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
  const f = { cursos: meus, vitrine, assinatura, conta, ajustes: () => ajustes(id), curso: () => mod ? jogar(id, mod) : curso(id) }[t] || meus;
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
const cartao = (c, texto, p) => `<a class="curso" href="#curso/${esc(c.id)}">${capa(c)}<div class="corpo"><h3>${esc(c.titulo)}</h3><p>${esc(c.resumo)}</p>${p ? (r => barra(r.parte, r.dito) + `<span class="fino">${r.dito}</span>`)(resumoDoCurso(c, p)) : ''}<div class="pe"><b class="valor">${esc(texto)}</b><span class="btn peq">${p ? 'Continuar' : 'Abrir'}</span></div></div></a>`;

async function meus() {
  const vit = await cursosDaVitrine(), achados = new Map(vit.map(c => [c.id, c]));
  for (const id of Object.keys(acesso.cursos || {})) if (!achados.has(id)) { const c = await ler('cursos', id); if (c) achados.set(id, c); }
  const cs = [...achados.values()].filter(c => c.id in (acesso.cursos || {}) || (assinante() && c.noPlano && c.status === 'publicado'));
  const nome = (u.displayName || '').split(' ')[0];
  const ps = new Map((await lista(fb.collection(db, 'usuarios', u.uid, 'progresso'))).map(p => [p.id, p]));
  return { html: `<div class="painel"><h1>${nome ? `Oi, ${esc(nome)}` : 'Meus cursos'}</h1>${cs.length
    ? `<div class="cartoes">${cs.map(c => cartao(c, c.id in (acesso.cursos || {}) ? 'Seu para sempre' : 'Pela assinatura', ps.get(c.id))).join('')}</div>`
    : '<div class="vazio"><h2>Sua estante ainda está vazia</h2><p>Quando você liberar um curso, ele aparece aqui.</p><a class="btn" href="#vitrine">Ver a vitrine</a></div>'}</div>` };
}

async function vitrine() {
  const cs = await cursosDaVitrine();
  return { html: `<div class="painel"><h1>Vitrine</h1><div class="cartoes">${cs.map(c => cartao(c, pode(c) ? 'Liberado' : preco(c))).join('') || '<p>Os primeiros cursos estão chegando.</p>'}</div></div>` };
}

async function curso(id) {
  const [c, p] = await Promise.all([ler('cursos', id).catch(() => null), ler('usuarios', u.uid, 'progresso', id)]);
  if (!c) return { html: '<div class="painel"><h1>Curso não encontrado</h1><a href="#vitrine">Voltar para a vitrine</a></div>' };
  const livre = pode(c), breve = c.status === 'em_breve', mods = c.modulos || [], r = resumoDoCurso(c, p);
  const botao = livre ? '' : breve ? '<button class="btn" id="pede">Quero saber quando sair</button>'
    : temPreco(c.preco) ? `<button class="btn" id="pede">Comprar por ${reais(c.preco)}</button>` : '';
  const linha = (m, i) => {
    const abre = m.temConteudo && (livre || m.gratis), f = p?.modulos?.[m.id];
    const verbo = f?.concluido ? 'Rever' : f?.feitas ? 'Continuar' : livre ? 'Jogar' : 'Jogar grátis';
    return `<li><div class="cresce"><strong>${i + 1}. ${esc(m.titulo)}</strong><span>${esc(m.resumo)}</span>${f?.total
      ? barra(f.feitas / f.total, `${f.feitas} de ${f.total}`) + `<span class="fino">${f.concluido ? 'Zerado' : `${f.feitas} de ${f.total}`}${f.nota != null ? `, nota ${f.nota}` : ''}</span>` : ''}</div>${abre
      ? `<a class="btn peq ${f?.concluido ? 'claro' : ''}" href="#curso/${esc(c.id)}/${esc(m.id)}">${verbo}</a>` : `<span class="selo">${m.temConteudo ? 'Bloqueado' : 'Em produção'}</span>`}</li>`;
  };
  const cert = !c.certificado?.ativo || !livre ? '' : p?.certificado
    ? `<div class="vazio"><h2>Você zerou este curso!</h2><a class="btn" href="certificado.html?c=${esc(p.certificado)}">Ver meu certificado</a></div>`
    : r.zerado ? `<form class="vazio" id="cert"><h2>Você zerou este curso!</h2><p>Confira seu nome completo. Depois de emitido, ele não muda.</p><label style="width:100%;max-width:460px">Nome no certificado<input id="cnome" minlength="3" maxlength="80" required autocomplete="name" value="${esc(u.displayName)}"></label><button class="btn">Emitir certificado</button></form>`
    : '<p>Zere todos os módulos para emitir seu certificado.</p>';
  const html = `<div class="painel"><div class="lados"><div class="pilha"><h1>${esc(c.titulo)}</h1><p>${esc(c.descricao || c.resumo)}</p>
    <div class="linha">${livre ? '<span class="selo on">Liberado para você</span>' : `<b style="font:800 26px 'Baloo 2',sans-serif">${esc(preco(c))}</b>`}${botao}${livre && c.opcoes?.length ? `<a href="#ajustes/${esc(c.id)}">Configurações do curso</a>` : ''}</div>
    ${!livre && c.noPlano && (planos.mensal?.ativo || planos.anual?.ativo) ? '<a href="#assinatura">Também entra na assinatura</a>' : ''}</div>
    <div style="border-radius:20px;overflow:hidden">${capa(c)}</div></div>
    ${mods.length ? `<div class="pilha"><h2>Módulos</h2><ol class="lista">${mods.map(linha).join('')}</ol></div>` : ''}${cert}</div>`;
  return { html, liga: () => {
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
      const q = $('.jogo iframe');
      const jogo = ligarJogo(q, prog, (u.displayName || '').split(' ')[0], t => { if ($('#salvo')) $('#salvo').textContent = t; }, cfg, v => {
        cfg.curso = completar(c.opcoes, { ...cfg.curso, ...v });
        acao(null, () => salvarAjustes(u, id, c.opcoes, cfg.curso));
      });
      sair = jogo.sair;
      $('#engrenagem').onclick = () => janela(u, c, cfg, jogo.mudou);
      if (cfg.semIdade) await perguntarIdade(u, cfg);
      q.srcdoc = aula.html;
    } };
}

async function assinatura() {
  const a = acesso.assinatura;
  const [peds, vit] = await Promise.all([lista(fb.query(fb.collection(db, 'pedidos'), fb.where('uid', '==', u.uid))), cursosDaVitrine()]);
  const NOME = { mensal: 'Plano mensal', anual: 'Plano anual' };
  const cancelando = a?.status === 'cancelada' || peds.some(p => p.tipo === 'cancelar' && p.status === 'novo');
  const ofertas = ['mensal', 'anual'].filter(k => planos[k]?.ativo && temPreco(planos[k].preco));
  let html = '<div class="painel"><h1>Assinatura</h1>';
  if (assinante()) html += `<div class="vazio"><h2>${NOME[a.plano] || 'Assinatura'}</h2><p>${cancelando
    ? `Cancelamento pedido. Seu acesso continua até ${data(a.ate)}.` : `Ativa até ${data(a.ate)}.`}</p>${cancelando ? '' : '<button class="btn claro" id="cancela">Cancelar assinatura</button>'}</div>`;
  else {
    if (a?.ate) html += `<p>Sua assinatura terminou em ${data(a.ate)}.</p>`;
    html += ofertas.length ? `<div class="planos">${ofertas.map(k => `<div class="plano"><h3>${NOME[k]}</h3><b class="valor">${reais(planos[k].preco)}</b><span>${k === 'mensal' ? 'por mês' : 'por ano'}</span><p>${esc(planos[k].texto || 'Todos os cursos do plano liberados enquanto a assinatura estiver ativa.')}</p>${peds.some(p => p.tipo === 'plano' && p.item === k && p.status === 'novo') ? '<span class="selo breve">Pedido em análise</span>' : ''}<button class="btn" data-plano="${k}">Assinar</button></div>`).join('')}</div>`
      : '<div class="vazio"><h2>A assinatura ainda não abriu</h2><p>Por enquanto, os cursos são vendidos um a um na vitrine.</p><a class="btn" href="#vitrine">Ver a vitrine</a></div>';
  }
  const TIPO = { curso: 'Compra de curso', plano: 'Assinatura', cancelar: 'Cancelamento', aviso: 'Aviso de lançamento' }, ST = { novo: 'Em análise', feito: 'Concluído', recusado: 'Não aprovado' };
  if (peds.length) html += `<div class="pilha"><h2>Seus pedidos</h2><ul class="lista">${peds.sort((x, y) => y.criadoEm - x.criadoEm).map(p => `<li><div class="cresce"><strong>${TIPO[p.tipo]}: ${esc(NOME[p.item] || vit.find(c => c.id === p.item)?.titulo || p.item)}</strong><span>${data(p.criadoEm)}</span></div><span class="selo">${p.tipo === 'aviso' && p.status === 'novo' ? 'Na lista' : ST[p.status] || ''}</span></li>`).join('')}</ul></div>`;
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
    <p>${c ? 'Valem só para este curso.' : 'Valem para todos os cursos.'}</p><div class="opcoes" id="ops"></div></div>`,
  liga: () => desenhar($('#ops'), u, c ? c.id : 'geral', c ? c.opcoes : GERAIS, c ? v.curso : v.geral) };
}

async function conta() {
  const comSenha = u.providerData.some(p => p.providerId === 'password');
  return { html: `<div class="painel"><h1>Conta</h1><form class="pilha" id="perfil" style="max-width:460px"><label>Seu nome<input id="nome" maxlength="80" required value="${esc(u.displayName)}"></label>
    <label>E-mail<input id="email" value="${esc(u.email)}" disabled></label><div class="linha"><button class="btn">Salvar</button>${comSenha ? '<button class="txt" type="button" id="senha">Trocar senha</button>' : ''}</div></form>
    ${site.contato ? `<p>Precisa de ajuda ou quer excluir a conta? Escreva para <a href="mailto:${esc(site.contato)}">${esc(site.contato)}</a>.</p>` : ''}</div>`,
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
