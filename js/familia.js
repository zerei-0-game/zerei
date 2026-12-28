// Supervisão: um responsável acompanha um aluno, e é sempre o aluno quem confirma.
// Com tipo 'plano', as contas só dividem a assinatura (adultos da família): ninguém vê desempenho.
// O responsável lê só usuarios/{aluno}/boletim, um resumo que o navegador do aluno grava enquanto houver vínculo ativo.
import { $, $$, esc, data, fb, auth, db, ler, lista, aviso, acao, perguntar } from './base.js';

const AZ = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const limpa = t => (t || '').toUpperCase().replace(/[^A-Z2-9]/g, '');
const dito = c => c.match(/.{4}/g).join('-');
const dia = (d = new Date()) => d.toLocaleDateString('sv');
const nomeDe = u => (u.displayName || '').trim().slice(0, 80);
const DECLARO = 'Sou pai, mãe ou responsável legal por este aluno e autorizo a Zerei a usar os dados dele para o curso e para este acompanhamento.';
const VE = '<div class="duas-col"><div><b>O responsável vê</b><ul class="ha"><li>Os cursos e os módulos que o aluno fez</li><li>Notas, missões e estrelas</li><li>Os dias em que jogou e por quanto tempo</li></ul></div><div><b>O responsável não vê</b><ul class="ha nao"><li>As respostas de cada pergunta</li><li>A senha e o e-mail do aluno</li><li>Nada fora da Zerei</li></ul></div></div>';

export async function lerVinculos(u) {
  const busca = k => lista(fb.query(fb.collection(db, 'vinculos'), fb.where(k, '==', u.uid)));
  const [filhos, resps] = await Promise.all([busca('responsavel'), busca('aluno')]);
  return { filhos, resps };
}
const soPlano = v => v.tipo === 'plano';
export const supervisionado = fam => fam.resps.some(v => v.status === 'ativo' && !soPlano(v));

// Grava o resumo de um curso. minutos soma ao dia de hoje.
export async function gravarBoletim(u, c, minutos = 0) {
  const [p, b] = await Promise.all([ler('usuarios', u.uid, 'progresso', c.id), ler('usuarios', u.uid, 'boletim', c.id)]);
  if (!p) return;
  const dias = { ...b?.dias };
  if (minutos) dias[dia()] = (dias[dia()] || 0) + minutos;
  const ultimos = Object.fromEntries(Object.entries(dias).sort().slice(-28));
  const modulos = (c.modulos || []).slice(0, 60).map(m => { const f = p.modulos?.[m.id]; return { titulo: m.titulo, feitas: f?.feitas || 0, total: f?.total || 0, estrelas: f?.estrelas || 0, concluido: !!f?.concluido, nota: f?.nota ?? null }; });
  await fb.setDoc(fb.doc(db, 'usuarios', u.uid, 'boletim', c.id), { titulo: c.titulo.slice(0, 120), modulos, dias: ultimos, atualizadoEm: fb.serverTimestamp() });
}
async function apagarBoletins(u) {
  for (const b of await lista(fb.collection(db, 'usuarios', u.uid, 'boletim'))) await fb.deleteDoc(fb.doc(db, 'usuarios', u.uid, 'boletim', b.id));
}

// Conta os minutos com o jogo à vista e em uso: parou de salvar por 5 minutos, para de contar.
export function cronometro(u, c) {
  let seg = 0, vivo = Date.now(), fila = Promise.resolve();
  const envia = m => { seg = Math.max(0, seg - m * 60); return fila = fila.then(() => gravarBoletim(u, c, m)).catch(e => { console.error(e); seg += m * 60; }); };
  const t = setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - vivo < 3e5 && (seg += 20) >= 300) envia(5); }, 2e4);
  return { usou: () => { vivo = Date.now(); }, sair: () => { clearInterval(t); return envia(seg ? Math.max(1, Math.round(seg / 60)) : 0); } };
}

const semana = dias => [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return [d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''), dias[dia(d)] || 0]; });
const juntaDias = bs => bs.reduce((o, b) => { for (const [k, v] of Object.entries(b.dias || {})) o[k] = (o[k] || 0) + v; return o; }, {});
const ultimo = dias => { const k = Object.keys(dias).sort().at(-1); return k ? `Jogou pela última vez em ${k.split('-').reverse().join('/')}.` : ''; };
const NADA = 'Nenhum minuto registrado nos últimos 7 dias';
const tempo = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
const barra = (parte, t) => `<div class="barra-prog" role="img" aria-label="${esc(t)}"><i style="width:${Math.round(parte * 100)}%"></i></div>`;
const parte = b => b.modulos.length ? b.modulos.reduce((s, m) => s + (m.concluido ? 1 : m.total ? m.feitas / m.total : 0), 0) / b.modulos.length : 0;
const zerados = b => `${b.modulos.filter(m => m.concluido).length} de ${b.modulos.length} módulos zerados`;
// O boletim é escrito pelo navegador do aluno. Aqui cada campo vira texto curto, número com limite ou sim/não antes de ir para a tela.
const objeto = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
const inteiro = (x, max) => typeof x === 'number' && x > 0 ? Math.min(max, Math.round(x)) : 0;
const texto = (x, max) => typeof x === 'string' ? x.slice(0, max) : '';
export function arrumarBoletim(b) {
  const modulos = (Array.isArray(b.modulos) ? b.modulos : []).slice(0, 60).map(objeto).map(m => {
    const total = inteiro(m.total, 9999);
    return { titulo: texto(m.titulo, 200), total, feitas: Math.min(total, inteiro(m.feitas, 9999)), estrelas: inteiro(m.estrelas, 9999), concluido: m.concluido === true, nota: typeof m.nota === 'number' ? inteiro(m.nota, 100) : null };
  });
  const dias = Object.fromEntries(Object.entries(objeto(b.dias)).filter(([k]) => /^\d{4}-\d{2}-\d{2}$/.test(k)).map(([k, v]) => [k, inteiro(v, 1440)]));
  return { id: b.id, titulo: texto(b.titulo, 120), modulos, dias };
}
const boletins = async v => (await lista(fb.collection(db, 'usuarios', v.aluno, 'boletim'))).map(arrumarBoletim);

export async function telaFamilia(u, fam, parteUrl, codigo, recarrega) {
  if (parteUrl === 'convite') return telaConvite(u, limpa(codigo), recarrega);
  if (parteUrl === 'ver') { const v = fam.filhos.find(v => v.aluno === codigo && v.status === 'ativo' && !soPlano(v)); if (v) return telaAluno(v, recarrega); }
  const filhos = await Promise.all(fam.filhos.map(async v => ({ v, bs: v.status === 'ativo' && !soPlano(v) ? await boletins(v) : [] })));
  const pend = fam.resps.filter(v => v.status === 'pendente'), ativos = fam.resps.filter(v => v.status === 'ativo' && !soPlano(v)), planos = fam.resps.filter(v => v.status === 'ativo' && soPlano(v));
  const cartao = ({ v, bs }) => {
    if (v.status !== 'ativo') return `<article class="caixa"><h3>${esc(v.nomeAluno)}</h3><p>Falta ${esc(v.nomeAluno)} confirmar em Família, na própria conta.</p><button class="txt" data-fim="${esc(v.id)}" data-nome="${esc(v.nomeAluno)}" data-eu="resp">Desistir</button></article>`;
    if (soPlano(v)) return `<article class="caixa"><h3>${esc(v.nomeAluno)}</h3><p>Divide o plano com você. O desempenho não aparece.</p><button class="txt" style="justify-self:start" data-fim="${esc(v.id)}" data-nome="${esc(v.nomeAluno)}" data-eu="plano">Desligar as contas</button></article>`;
    const dias = juntaDias(bs), min = semana(dias).reduce((s, d) => s + d[1], 0);
    return `<article class="caixa"><h3>${esc(v.nomeAluno)}</h3>${bs.length ? `<p>${min ? `${tempo(min)} nos últimos 7 dias.` : NADA + '.'} ${esc(ultimo(dias))}</p>${bs.map(b => `<div><b>${esc(b.titulo)}</b>${barra(parte(b), zerados(b))}<span class="fino">${esc(zerados(b))}</span></div>`).join('')}` : '<p>Ainda não há atividade. O resumo aparece quando o aluno abrir a Zerei.</p>'}<a class="btn peq" style="justify-self:start" href="#familia/ver/${esc(v.aluno)}">Ver o desempenho</a></article>`;
  };
  const html = `<div class="painel"><h1>Família</h1>
    ${pend.map(v => `<article class="caixa"><h2>${esc(v.nomeResponsavel)} quer acompanhar seus estudos</h2><p>E-mail: <b>${esc(v.emailResponsavel)}</b>. Confirme só se for seu pai, sua mãe ou quem é responsável por você.</p>${VE}<div class="linha"><button class="btn" data-sim="${esc(v.id)}">Confirmar</button><button class="btn claro" data-fim="${esc(v.id)}" data-nome="${esc(v.nomeResponsavel)}" data-eu="aluno">Não é meu responsável</button></div></article>`).join('')}
    ${filhos.length ? `<section class="pilha"><div class="linha entre"><h2>Sua família</h2><a href="#assinatura">Escolher o curso de cada um</a></div><div class="cartoes">${filhos.map(cartao).join('')}</div></section>` : ''}
    ${ativos.length ? `<section class="pilha"><h2>Quem acompanha você</h2><div class="caixa"><ul class="lista">${ativos.map(v => `<li><div class="cresce"><strong>${esc(v.nomeResponsavel)}</strong><span>${esc(v.emailResponsavel)}, desde ${data(v.criadoEm)}</span></div><button class="txt" data-fim="${esc(v.id)}" data-nome="${esc(v.nomeResponsavel)}" data-eu="aluno">Parar</button></li>`).join('')}</ul>${VE}</div></section>` : ''}
    ${planos.length ? `<section class="pilha"><h2>Seu plano</h2><div class="caixa"><ul class="lista">${planos.map(v => `<li><div class="cresce"><strong>${esc(v.nomeResponsavel)}</strong><span>Divide o plano com você e não vê seu desempenho.</span></div><button class="txt" data-fim="${esc(v.id)}" data-nome="${esc(v.nomeResponsavel)}" data-eu="plano">Desligar as contas</button></li>`).join('')}</ul></div></section>` : ''}
    <section class="pilha"><h2>${filhos.length || ativos.length ? 'Ligar outra conta' : 'Acompanhe os estudos em família'}</h2><p>O responsável vê o desempenho do aluno nos cursos. Cada um usa a própria conta, e o aluno sempre confirma.</p>
    <div class="duas-col"><form class="caixa" id="fresp"><h3>Sou o responsável</h3>${u.emailVerified
      ? `<label class="marca-ok" style="align-items:start"><input type="checkbox" required><span>${DECLARO}</span></label><button class="btn">Convidar o aluno</button>`
      : `<p>Primeiro, confirme que o e-mail ${esc(u.email)} é seu. O aluno vê esse e-mail antes de aceitar.</p><div class="linha"><button class="btn" type="button" id="manda">Enviar confirmação</button><button class="txt" type="button" id="ja">Já confirmei</button></div>`}</form>
    <form class="caixa" id="faluno"><h3>Sou o aluno</h3><p>Chame seu pai, sua mãe ou seu responsável. Você confirma antes de a pessoa ver qualquer coisa.</p><button class="btn">Chamar meu responsável</button></form></div>
    <div class="duas-col"><form class="caixa" id="fplano"><h3>Dividir o plano com um adulto</h3><p>Para cônjuge, irmão ou outro adulto da família. Você escolhe o curso dele no seu plano, e ninguém vê o desempenho do outro.</p>${u.emailVerified ? '<button class="btn">Convidar um adulto</button>' : '<p>Antes, confirme seu e-mail no quadro “Sou o responsável”.</p>'}</form>
    <form class="caixa" id="fcod"><h3>Recebi um código</h3><div class="linha"><input id="cod" required aria-label="Código do convite" placeholder="ABCD-EFGH-JKLM" autocapitalize="characters" autocomplete="off" style="max-width:300px"><button class="btn peq">Abrir convite</button></div></form></div></section></div><dialog id="dconv"></dialog>`;
  return { html, liga: () => {
    ligarFim(u, fam, recarrega);
    $$('[data-sim]').forEach(b => b.onclick = () => acao(b, async () => { await fb.updateDoc(fb.doc(db, 'vinculos', b.dataset.sim), { status: 'ativo' }); aviso('Confirmado.'); await recarrega(true); }));
    const criar = (e, papel) => { e.preventDefault(); acao(e.submitter, () => convidar(u, papel)); };
    $('#fresp').onsubmit = e => criar(e, 'responsavel');
    $('#fplano').onsubmit = e => criar(e, 'plano');
    $('#faluno').onsubmit = e => criar(e, 'aluno');
    if ($('#manda')) $('#manda').onclick = e => acao(e.currentTarget, async () => { await fb.sendEmailVerification(u); aviso('Enviamos um e-mail. Abra o link e volte aqui.'); });
    if ($('#ja')) $('#ja').onclick = e => acao(e.currentTarget, () => conferir(u, recarrega));
    $('#fcod').onsubmit = e => { e.preventDefault(); const c = limpa($('#cod').value); if (c.length !== 12) return aviso('O código tem 12 letras e números.', true); location.hash = 'familia/convite/' + c; };
  } };
}
async function conferir(u, recarrega) {
  await u.reload();
  if (!auth.currentUser.emailVerified) return aviso('Ainda não chegou a confirmação. Abra o link do e-mail e tente de novo.', true);
  await u.getIdToken(true);
  await recarrega();
}

function ligarFim(u, fam, recarrega) {
  $$('[data-fim]').forEach(b => b.onclick = () => acao(b, async () => {
    const aluno = b.dataset.eu === 'aluno', plano = b.dataset.eu === 'plano';
    if (!await perguntar(plano ? `Desligar a conta de ${b.dataset.nome}?` : aluno ? `Parar com ${b.dataset.nome}?` : `Deixar de acompanhar ${b.dataset.nome}?`, plano ? 'O curso já liberado continua aberto até o fim do período ou até a vaga ser trocada. Para voltar, é preciso um convite novo.' : 'O desempenho deixa de aparecer na hora. Para voltar, é preciso um convite novo.', plano ? 'Desligar' : 'Parar')) return;
    await fb.deleteDoc(fb.doc(db, 'vinculos', b.dataset.fim));
    if (aluno && !fam.resps.some(v => v.status === 'ativo' && !soPlano(v) && v.id !== b.dataset.fim)) await apagarBoletins(u);
    aviso(plano ? 'Pronto, as contas foram desligadas.' : 'Pronto, o acompanhamento parou.');
    if (location.hash === '#familia') await recarrega(); else location.hash = 'familia';
  }));
}

async function convidar(u, papel) {
  const nome = nomeDe(u);
  if (!nome) { aviso('Escreva seu nome em Conta antes de convidar.', true); return; }
  const codigo = [...crypto.getRandomValues(new Uint8Array(12))].map(b => AZ[b % 32]).join('');
  await fb.setDoc(fb.doc(db, 'convites', codigo), { de: u.uid, papel: papel === 'plano' ? 'responsavel' : papel, nome, criadoEm: fb.serverTimestamp(), ...(papel === 'responsavel' ? { email: u.email, declarou: true } : papel === 'plano' ? { email: u.email, tipo: 'plano' } : {}) });
  const link = `${location.origin}${location.pathname}#familia/convite/${codigo}`, d = $('#dconv');
  d.innerHTML = `<form method="dialog"><h2>Convite pronto</h2><p>Envie o link para ${papel === 'aluno' ? 'o seu responsável' : papel === 'plano' ? 'a pessoa' : 'o aluno'}. Ele vale por 48 horas e para uma pessoa só.</p><p class="codigo">${dito(codigo)}</p><button class="btn" type="button" id="envia">${navigator.share ? 'Enviar link' : 'Copiar link'}</button><button class="btn claro">Fechar</button></form>`;
  $('#envia', d).onclick = async () => {
    const texto = papel === 'aluno' ? `${nome} chamou você para acompanhar os estudos na Zerei.` : papel === 'plano' ? `${nome} quer dividir o plano da Zerei com você.` : `${nome} quer acompanhar seus estudos na Zerei.`;
    try { if (navigator.share) await navigator.share({ text: texto, url: link }); else { await navigator.clipboard.writeText(link); aviso('Link copiado.'); } } catch (e) { if (e.name !== 'AbortError') aviso('Não deu para copiar. Use o código.', true); }
  };
  d.showModal();
}

async function telaConvite(u, codigo, recarrega) {
  const c = codigo.length === 12 ? await ler('convites', codigo).catch(e => { if (e.code !== 'permission-denied') throw e; }) : null;
  const folha = (t, x) => ({ html: `<div class="painel"><div class="vazio"><h1>${t}</h1><p>${x}</p><a class="btn" href="#familia">Ir para Família</a></div></div>` });
  if (!c) return folha('Convite não encontrado', 'Ele pode ter vencido ou já ter sido usado. Peça um novo.');
  if (c.de === u.uid) return folha('Este convite é seu', 'Envie o link para a outra pessoa abrir na conta dela.');
  const souAluno = c.papel === 'responsavel', id = souAluno ? `${c.de}_${u.uid}` : `${u.uid}_${c.de}`;
  const corpo = soPlano(c)
    ? `<h1>${esc(c.nome)} quer dividir o plano com você</h1><p>E-mail: <b>${esc(c.email)}</b>. Quem convidou escolhe um curso do plano para a sua conta. Seu progresso é só seu, e ninguém vê seu desempenho.</p><div class="linha"><button class="btn">Aceitar</button><a class="btn claro" href="#familia">Agora não</a></div>`
    : souAluno
    ? `<h1>${esc(c.nome)} quer acompanhar seus estudos</h1><p>E-mail: <b>${esc(c.email)}</b>. Aceite só se for seu pai, sua mãe ou quem é responsável por você.</p>${VE}<div class="linha"><button class="btn">Aceitar</button><a class="btn claro" href="#familia">Agora não</a></div>`
    : `<h1>${esc(c.nome)} chamou você</h1><p>Você vai poder acompanhar o desempenho de ${esc(c.nome)} nos cursos. Depois do seu aceite, ${esc(c.nome)} confirma na própria conta.</p>${VE}${u.emailVerified
      ? `<label class="marca-ok" style="align-items:start"><input type="checkbox" required><span>${DECLARO}</span></label><div class="linha"><button class="btn">Acompanhar</button><a class="btn claro" href="#familia">Agora não</a></div>`
      : `<p>Primeiro, confirme que o e-mail ${esc(u.email)} é seu.</p><div class="linha"><button class="btn" type="button" id="manda">Enviar confirmação</button><button class="txt" type="button" id="ja">Já confirmei</button></div>`}`;
  return { html: `<div class="painel"><form class="caixa" id="fac">${corpo}</form></div>`, liga: () => {
    if ($('#manda')) $('#manda').onclick = e => acao(e.currentTarget, async () => { await fb.sendEmailVerification(u); aviso('Enviamos um e-mail. Abra o link e volte aqui.'); });
    if ($('#ja')) $('#ja').onclick = e => acao(e.currentTarget, () => conferir(u, recarrega));
    $('#fac').onsubmit = e => { e.preventDefault(); acao(e.submitter, async () => {
      if ((await lerVinculos(u))[souAluno ? 'resps' : 'filhos'].some(v => v.id === id)) { aviso('Essas contas já estão ligadas.'); location.hash = 'familia'; return; }
      const l = fb.writeBatch(db), eu = nomeDe(u) || (souAluno ? 'Aluno' : u.email.slice(0, 80));
      l.set(fb.doc(db, 'vinculos', id), { responsavel: souAluno ? c.de : u.uid, aluno: souAluno ? u.uid : c.de, nomeResponsavel: souAluno ? c.nome : eu, emailResponsavel: souAluno ? c.email : u.email, nomeAluno: souAluno ? eu : c.nome, status: souAluno ? 'ativo' : 'pendente', convite: codigo, criadoEm: fb.serverTimestamp(), ...(soPlano(c) ? { tipo: 'plano' } : {}) });
      l.delete(fb.doc(db, 'convites', codigo));
      await l.commit();
      aviso(souAluno ? 'Pronto, as contas estão ligadas.' : `Aceito. Agora falta ${c.nome} confirmar.`);
      await recarrega(true);
      location.hash = 'familia';
    }); };
  } };
}

async function telaAluno(v, recarrega) {
  const bs = await boletins(v), dias = semana(juntaDias(bs)), topo = Math.max(10, ...dias.map(d => d[1])), soma = dias.reduce((s, d) => s + d[1], 0);
  const linha = (m, i) => `<li><span class="num ${m.concluido ? 'ok' : m.feitas ? '' : 'nao'}" aria-hidden="true">${i + 1}</span><div class="cresce"><strong>${esc(m.titulo)}</strong>${m.total ? barra(m.feitas / m.total, `${m.feitas} de ${m.total}`) : ''}<span class="fino">${m.total ? esc(`${m.feitas} de ${m.total} missões, ${m.estrelas} estrelas`) : 'Ainda não começou'}</span></div>${m.nota != null ? `<span class="selo sim">Nota ${esc(m.nota)}</span>` : m.concluido ? '<span class="selo sim">Zerado</span>' : ''}</li>`;
  return { html: `<div class="painel"><a href="#familia">Voltar para Família</a><h1>${esc(v.nomeAluno)}</h1>${bs.length ? `<div class="caixa"><h2>${soma ? `${tempo(soma)} nos últimos 7 dias` : NADA}</h2><div class="dias">${dias.map(([n, m]) => `<div><span>${esc(m || '')}</span><i style="height:${Math.round(m / topo * 90)}px"></i><b>${esc(n)}</b></div>`).join('')}</div><p class="fino">Minutos com o curso aberto e em uso, contados desde que as contas foram ligadas.</p></div>
    ${bs.map(b => `<section class="pilha"><h2>${esc(b.titulo)}</h2><p>${esc(`${zerados(b)}. ${ultimo(b.dias)}`)}</p><div class="caixa"><ol class="lista">${b.modulos.map(linha).join('')}</ol></div></section>`).join('')}` : '<div class="vazio"><h2>Ainda não há atividade</h2><p>O resumo aparece quando o aluno abrir a Zerei.</p></div>'}
    <button class="txt" style="justify-self:start" data-fim="${esc(v.id)}" data-nome="${esc(v.nomeAluno)}" data-eu="resp">Deixar de acompanhar</button></div>`,
  liga: () => ligarFim(null, { resps: [] }, recarrega) };
}
