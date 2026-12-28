import { $, $$, esc, reais, data, fb, db, ler, lista, usuario, ehAdmin, aviso, acao, perguntar, capa, preco, temPreco } from './base.js';
import { CORES, DESENHOS } from './pixel.js';
import { opcoesDoJogo } from './ajustes.js';

const tela = $('#tela');
const NOME = { mensal: 'Plano mensal', anual: 'Plano anual' };
const STATUS = { rascunho: ['Rascunho', ''], em_breve: ['Em produção', 'breve'], publicado: ['À venda', 'on'] };
const slug = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
const numero = v => { const n = parseFloat(String(v).replace(/\./g, '').replace(',', '.')); return n > 0 ? n : null; };
const emTexto = n => temPreco(n) ? n.toFixed(2).replace('.', ',') : '';
const todos = async () => (await lista(fb.collection(db, 'cursos'))).sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99));

// Avisa antes de perder um curso editado e não salvo.
let sujo = false, vez = 0, atual = location.hash;
addEventListener('beforeunload', e => { if (sujo) e.preventDefault(); });

async function rota() {
  if (sujo && location.hash !== atual) {
    const alvo = location.hash;
    history.replaceState(null, '', atual || '#cursos');
    if (!await perguntar('Sair sem salvar?', 'As mudanças neste curso serão perdidas.', 'Sair sem salvar')) return;
    sujo = false;
    location.hash = alvo;
    return;
  }
  atual = location.hash;
  const [t, id] = (location.hash.slice(1) || 'cursos').split('/');
  $$('#abas a').forEach(a => a.classList.toggle('aqui', a.hash === '#' + (t === 'curso' ? 'cursos' : t)));
  const n = ++vez, f = { cursos, curso: () => editar(id), alunos, pedidos, site }[t] || cursos;
  try {
    const r = await f();
    if (n !== vez) return;
    tela.innerHTML = r.html;
    r.liga?.();
  } catch (e) {
    console.error(e);
    if (n === vez) tela.innerHTML = '<div class="painel"><h1>Não deu para carregar</h1><p>Confira sua internet e atualize a página.</p></div>';
  }
}

/* ---------- cursos ---------- */
async function cursos() {
  const cs = await todos();
  return { html: `<div class="painel"><div class="linha entre"><h1>Cursos</h1><button class="btn" id="novo">Novo curso</button></div>
    ${cs.length ? `<ul class="lista">${cs.map(c => `<li><div class="cresce"><strong>${esc(c.titulo)}</strong><span>${esc(preco(c))}, ${(c.modulos || []).length} módulos</span></div>
      <span class="selo ${STATUS[c.status]?.[1]}">${STATUS[c.status]?.[0]}</span><a class="btn peq claro" href="#curso/${esc(c.id)}">Editar</a></li>`).join('')}</ul>`
      : '<div class="vazio"><h2>Nenhum curso ainda</h2><p>Crie o primeiro. Ele começa como rascunho, e só você vê.</p></div>'}</div>
    <dialog id="dnovo"><form method="dialog"><h2>Novo curso</h2><label>Nome do curso<input id="nt" maxlength="80" required></label><div class="acoes"><button class="btn claro" type="button" id="nx">Voltar</button><button class="btn">Criar</button></div></form></dialog>`,
  liga: () => {
    const d = $('#dnovo');
    $('#novo').onclick = () => d.showModal();
    $('#nx').onclick = () => d.close();
    $('form', d).onsubmit = e => { e.preventDefault(); acao(e.submitter, async () => {
      const titulo = $('#nt').value.trim(), id = slug(titulo);
      if (!id) return aviso('Use letras ou números no nome.', true);
      if (cs.some(c => c.id === id)) return aviso('Já existe um curso com esse nome.', true);
      await fb.setDoc(fb.doc(db, 'cursos', id), { titulo, resumo: '', descricao: '', status: 'rascunho', preco: null, noPlano: true, cor: 'azul', capa: '', linkPagamento: '', ordem: cs.length + 1, modulos: [] });
      location.hash = 'curso/' + id;
    }); };
  } };
}

async function editar(id) {
  const c = await ler('cursos', id);
  if (!c) return { html: '<div class="painel"><h1>Curso não encontrado</h1><a href="#cursos">Voltar</a></div>' };
  c.modulos ||= [];
  const html = `<div class="painel"><div><a href="#cursos">Todos os cursos</a></div><div class="linha entre"><h1>${esc(c.titulo)}</h1><a href="membros.html#curso/${esc(id)}" target="_blank">Ver a página do curso</a></div>
  <div class="edita"><form class="pilha" id="f">
    <label>Nome<input name="titulo" maxlength="80" required value="${esc(c.titulo)}"></label>
    <label>Frase curta (aparece no cartão da vitrine)<input name="resumo" maxlength="160" value="${esc(c.resumo)}"></label>
    <label>Descrição (aparece na página do curso)<textarea name="descricao" maxlength="3000">${esc(c.descricao)}</textarea></label>
    <div class="duas"><label>Situação<select name="status">${Object.entries(STATUS).map(([k, [n]]) => `<option value="${k}" ${c.status === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>Preço avulso (R$)<input name="preco" inputmode="decimal" placeholder="Em definição" value="${emTexto(c.preco)}"></label>
    <label>Ordem na vitrine<input name="ordem" type="number" min="1" max="99" value="${esc(c.ordem ?? 1)}"></label></div>
    <label>Link de pagamento (opcional, começa com https://)<input name="linkPagamento" type="url" pattern="https://.*" value="${esc(c.linkPagamento)}"></label>
    <label class="marca-ok"><input type="checkbox" name="noPlano" ${c.noPlano ? 'checked' : ''}>Faz parte da assinatura</label>
    <h2>Módulos</h2><div class="pilha" id="mods"></div>
    <div class="linha"><button class="btn claro peq" type="button" id="mais">Adicionar módulo</button></div>
    <label class="bloco">Enviar vários jogos de uma vez<span class="fino">Escolha os arquivos modulo-1.html, modulo-2.html e assim por diante. O número diz qual é o módulo.</span><input type="file" id="varios" multiple accept=".html,text/html"></label>
    <div class="linha"><label class="cresce">Ou traga de uma pasta na internet<input id="pasta" type="url" placeholder="https://raw.githubusercontent.com/zerei-0-game/…"></label><button class="btn claro peq" type="button" id="traz">Trazer</button></div>
    <h2>Certificado</h2><label class="marca-ok"><input type="checkbox" name="cativo" ${c.certificado?.ativo ? 'checked' : ''}>Emitir certificado para quem zerar todos os módulos</label>
    <div class="duas"><label>Carga horária (horas)<input name="choras" type="number" min="1" max="999" value="${esc(c.certificado?.horas ?? '')}"></label><label>Módulo da prova final<select name="cmod" id="cmod"></select></label></div>
    <div class="linha"><button class="btn">Salvar curso</button><button class="txt erro-txt" type="button" id="apaga">Apagar curso</button></div></form>
  <aside class="pilha"><h3>Capa</h3><div class="curso" style="pointer-events:none"><div id="pcapa"></div><div class="corpo"><h3 id="ptit"></h3><p id="pres"></p><div class="pe"><b class="valor" id="ppre"></b></div></div></div>
    <label>Cor<select id="cor">${Object.keys(CORES).map(k => `<option ${c.cor === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
    <label>Desenho<select id="desenho">${Object.entries(DESENHOS).map(([k, t]) => `<option value="${k}" ${c.desenho === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label>Imagem (opcional)<input type="file" id="img" accept="image/*"></label><button class="txt" type="button" id="semimg">Tirar a imagem</button></aside></div></div>`;
  return { html, liga: () => ligarEditor(id, c) };
}

function ligarEditor(id, c) {
  const f = $('#f'), conteudos = new Map(), apagados = new Set();
  const campos = () => {
    const d = new FormData(f);
    return { titulo: d.get('titulo').trim(), resumo: d.get('resumo').trim(), descricao: d.get('descricao').trim(), status: d.get('status'), preco: numero(d.get('preco')),
      ordem: +d.get('ordem') || 1, linkPagamento: d.get('linkPagamento').trim(), noPlano: d.has('noPlano'), ...(c.opcoes ? { opcoes: c.opcoes } : {}), certificado: { ativo: d.has('cativo'), horas: +d.get('choras') || null, modulo: d.get('cmod') || null }, cor: $('#cor').value, desenho: $('#desenho').value, capa: c.capa || '' };
  };
  const previa = () => {
    const d = campos();
    $('#pcapa').innerHTML = capa(d);
    $('#ptit').textContent = d.titulo;
    $('#pres').textContent = d.resumo;
    $('#ppre').textContent = preco(d);
    $('#semimg').hidden = !d.capa;
  };
  const mudou = () => { sujo = true; previa(); };
  const prova = () => {
    const v = $('#cmod').value || c.certificado?.modulo || c.modulos.at(-1)?.id;
    $('#cmod').innerHTML = c.modulos.map((m, i) => `<option value="${esc(m.id)}" ${m.id === v ? 'selected' : ''}>${i + 1}. ${esc(m.titulo)}</option>`).join('');
  };
  const novoModulo = () => ({ id: 'm' + crypto.randomUUID().slice(0, 8), titulo: '', resumo: '', temConteudo: false, gratis: false });
  const modulos = () => {
    prova();
    $('#mods').innerHTML = c.modulos.map((m, i) => `<div class="modulo" data-i="${i}"><div class="linha entre"><b>Módulo ${i + 1}</b><span>
      <button class="txt" type="button" data-a="sobe" ${i ? '' : 'disabled'} aria-label="Subir módulo ${i + 1}">Subir</button><button class="txt" type="button" data-a="desce" ${i < c.modulos.length - 1 ? '' : 'disabled'} aria-label="Descer módulo ${i + 1}">Descer</button><button class="txt erro-txt" type="button" data-a="tira" aria-label="Remover módulo ${i + 1}">Remover</button></span></div>
      <label>Nome<input data-c="titulo" maxlength="100" value="${esc(m.titulo)}"></label><label>O que a pessoa aprende<input data-c="resumo" maxlength="300" value="${esc(m.resumo)}"></label>
      <label>Arquivo do jogo (.html)<input type="file" accept=".html,text/html" data-a="arquivo"></label>
      <div class="linha entre"><span class="selo ${m.temConteudo ? 'on' : ''}">${conteudos.has(m.id) ? 'Novo arquivo, falta salvar' : m.temConteudo ? 'Jogo enviado' : 'Sem jogo ainda'}</span>
      <label class="marca-ok"><input type="checkbox" data-c="gratis" ${m.gratis ? 'checked' : ''}>Fase grátis</label></div></div>`).join('') || '<p>Nenhum módulo ainda.</p>';
  };
  modulos();
  previa();
  f.oninput = e => {
    const m = c.modulos[e.target.closest('.modulo')?.dataset.i], k = e.target.dataset.c;
    if (m && k) m[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (k === 'titulo') prova();
    mudou();
  };
  $('#mods').onclick = e => {
    const a = e.target.dataset.a, i = +e.target.closest('.modulo')?.dataset.i, ms = c.modulos;
    if (!['sobe', 'desce', 'tira'].includes(a)) return;
    if (a === 'sobe') ms.splice(i - 1, 0, ms.splice(i, 1)[0]);
    if (a === 'desce') ms.splice(i + 1, 0, ms.splice(i, 1)[0]);
    if (a === 'tira') { const [m] = ms.splice(i, 1); conteudos.delete(m.id); apagados.add(m.id); }
    mudou();
    modulos();
  };
  $('#mods').onchange = async e => {
    if (e.target.dataset.a !== 'arquivo' || !e.target.files[0]) return;
    const arq = e.target.files[0], cartao = e.target.closest('.modulo'), m = c.modulos[cartao.dataset.i];
    if (arq.size > 900_000) { e.target.value = ''; return aviso('O arquivo passa de 900 KB. Divida o módulo em partes menores.', true); }
    conteudos.set(m.id, await arq.text());
    m.temConteudo = true;
    mudou();
    // Só troca o selo: redesenhar a lista perderia outro arquivo escolhido neste instante.
    const selo = $('.selo', cartao);
    selo.className = 'selo on';
    selo.textContent = 'Novo arquivo, falta salvar';
  };
  $('#mais').onclick = () => { c.modulos.push(novoModulo()); mudou(); modulos(); $('#mods .modulo:last-child input').focus(); };
  // O arquivo pode trazer nome e resumo: <meta name="zerei:titulo" content="..."> e zerei:resumo.
  const receber = async lista => {
    const arqs = lista.map(a => [+(a.name.match(/modulo-?(\d+)/i)?.[1] || 0), a]).sort((x, y) => x[0] - y[0]);
    const ruim = arqs.find(([n, a]) => n < 1 || n > 60 || a.size > 900_000);
    if (ruim) return aviso(ruim[1].size > 900_000 ? `${ruim[1].name} passa de 900 KB.` : `${ruim[1].name} não tem o número do módulo no nome.`, true);
    for (const [n, a] of arqs) {
      while (c.modulos.length < n) c.modulos.push({ ...novoModulo(), titulo: `Módulo ${c.modulos.length + 1}` });
      const m = c.modulos[n - 1], html = await a.text(), doc = new DOMParser().parseFromString(html, 'text/html'), meta = k => doc.querySelector(`meta[name="zerei:${k}"]`)?.content?.trim();
      conteudos.set(m.id, html);
      c.opcoes = opcoesDoJogo(meta('opcoes')) || c.opcoes;
      Object.assign(m, { temConteudo: true, titulo: (meta('titulo')?.replace(/^módulo \d+\s*[:.-]\s*/i, '') || m.titulo).slice(0, 100), resumo: (meta('resumo') || m.resumo).slice(0, 300) });
    }
    mudou();
    modulos();
    aviso(`${arqs.length} ${arqs.length === 1 ? 'arquivo pronto' : 'arquivos prontos'}. Falta salvar o curso.`);
  };
  $('#varios').onchange = e => { const l = [...e.target.files]; e.target.value = ''; acao(null, () => receber(l)); };
  // Só do GitHub da Zerei: o arquivo vira conteúdo do curso.
  $('#traz').onclick = e => acao(e.currentTarget, async () => {
    const pasta = $('#pasta').value.trim().replace(/\/*$/, '/'), l = [];
    if (!/^https:\/\/raw\.githubusercontent\.com\/zerei-0-game\/[\w./-]+$/.test(pasta) || pasta.includes('..')) return aviso('Use um endereço do GitHub da Zerei.', true);
    for (let n = 1; n <= 60; n++) {
      aviso(`Trazendo o módulo ${n}…`);
      const r = await fetch(`${pasta}modulo-${n}.html`, { cache: 'no-store' });
      if (r.status === 404) break;
      if (!r.ok) throw new Error('GitHub respondeu ' + r.status);
      l.push(new File([await r.blob()], `modulo-${n}.html`));
    }
    if (!l.length) return aviso('Não achei nenhum módulo nesse endereço.', true);
    await receber(l);
  });
  $('#cor').onchange = $('#desenho').onchange = mudou;
  $('#semimg').onclick = () => { c.capa = ''; $('#img').value = ''; mudou(); };
  $('#img').onchange = e => acao(null, async () => {
    if (!e.target.files[0]) return;
    c.capa = await encolher(e.target.files[0]);
    mudou();
  });
  f.onsubmit = e => { e.preventDefault(); acao(e.submitter, async () => {
    const d = campos();
    if (c.modulos.some(m => !m.titulo.trim())) return aviso('Tem módulo sem nome.', true);
    if (d.status === 'publicado' && !d.preco && !await perguntar('Publicar sem preço?', 'O curso aparece na vitrine, mas ninguém consegue comprar avulso.', 'Publicar assim')) return;
    if (d.certificado.ativo && !(d.certificado.horas && d.certificado.modulo)) return aviso('Para emitir certificado, diga a carga horária e o módulo da prova final.', true);
    const base = ['cursos', id, 'conteudo'];
    // Jogos são pesados: vão um a um, antes do curso apontar para eles.
    for (const m of c.modulos.filter(m => conteudos.has(m.id))) {
      aviso(`Enviando ${m.titulo}…`);
      await fb.setDoc(fb.doc(db, ...base, m.id), { html: conteudos.get(m.id), gratis: !!m.gratis, atualizadoEm: fb.serverTimestamp() });
    }
    const l = fb.writeBatch(db);
    l.update(fb.doc(db, 'cursos', id), { ...d, modulos: c.modulos });
    for (const m of c.modulos) {
      if (m.temConteudo) l.update(fb.doc(db, ...base, m.id), { gratis: !!m.gratis });
    }
    for (const x of apagados) l.delete(fb.doc(db, ...base, x));
    await l.commit();
    conteudos.clear();
    apagados.clear();
    sujo = false;
    modulos();
    $('.painel h1').textContent = d.titulo;
    aviso('Curso salvo.');
  }); };
  $('#apaga').onclick = e => acao(e.currentTarget, async () => {
    if (!await perguntar('Apagar este curso?', 'O curso e os jogos dele somem de vez, inclusive para quem comprou. Para só esconder, use a situação Rascunho.', 'Apagar de vez')) return;
    const l = fb.writeBatch(db);
    (await fb.getDocs(fb.collection(db, 'cursos', id, 'conteudo'))).forEach(x => l.delete(x.ref));
    l.delete(fb.doc(db, 'cursos', id));
    await l.commit();
    sujo = false;
    location.hash = 'cursos';
  });
}

async function encolher(arq) {
  const im = await createImageBitmap(arq), k = Math.min(1, 960 / im.width), t = document.createElement('canvas');
  t.width = im.width * k; t.height = im.height * k;
  t.getContext('2d').drawImage(im, 0, 0, t.width, t.height);
  for (const q of [.8, .6, .4]) { const s = t.toDataURL('image/webp', q); if (s.length < 350_000) return s; }
  throw new Error('imagem grande demais');
}

/* ---------- alunos ---------- */
async function alunos() {
  const [us, as, cs] = await Promise.all([lista(fb.collection(db, 'usuarios')), lista(fb.collection(db, 'acessos')), todos()]);
  const ac = new Map(as.map(a => [a.id, a])), ativa = a => (a?.assinatura?.ate?.toMillis() || 0) > Date.now();
  us.sort((a, b) => (b.criadoEm || 0) - (a.criadoEm || 0));
  const linha = x => { const a = ac.get(x.id), n = Object.keys(a?.cursos || {}).length;
    return `<li><div class="cresce"><strong>${esc(x.nome || 'Sem nome')}</strong><span>${esc(x.email)}</span></div><span class="fino">desde ${data(x.criadoEm)}</span>${ativa(a) ? '<span class="selo on">Assinante</span>' : ''}${n ? `<span class="selo">${n} ${n > 1 ? 'cursos' : 'curso'}</span>` : ''}<button class="btn peq claro" data-u="${esc(x.id)}">Gerenciar</button></li>`; };
  return { html: `<div class="painel"><h1>Alunos</h1><div class="numeros"><div><b>${us.length}</b>contas</div><div><b>${as.filter(ativa).length}</b>assinantes</div><div><b>${as.filter(a => Object.keys(a.cursos || {}).length).length}</b>com curso avulso</div></div>
    <label style="max-width:460px">Buscar por nome ou e-mail<input id="busca" type="search"></label><ul class="lista" id="us"></ul></div><dialog id="dal"></dialog>`,
  liga: () => {
    const pinta = () => { const q = $('#busca').value.trim().toLowerCase(), r = us.filter(x => (x.nome + ' ' + x.email).toLowerCase().includes(q));
      $('#us').innerHTML = r.slice(0, 100).map(linha).join('') || '<li>Ninguém por aqui ainda.</li>'; };
    pinta();
    $('#busca').oninput = pinta;
    $('#us').onclick = e => { const id = e.target.dataset.u; if (id) gerenciar(us.find(x => x.id === id), ac.get(id) || {}, cs); };
  } };
}

function gerenciar(x, a, cs) {
  const d = $('#dal'), s = a.assinatura, dia = s?.ate ? new Date(s.ate.toMillis() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : '';
  d.innerHTML = `<form><h2>${esc(x.nome || x.email)}</h2><p>${esc(x.email)}</p><div><b>Cursos avulsos</b>${cs.map(c => `<label class="marca-ok"><input type="checkbox" name="c" value="${esc(c.id)}" ${c.id in (a.cursos || {}) ? 'checked' : ''}>${esc(c.titulo)}</label>`).join('') || '<p>Nenhum curso criado.</p>'}</div>
    <label>Assinatura<select name="plano"><option value="">Sem assinatura</option>${Object.entries(NOME).map(([k, n]) => `<option value="${k}" ${s?.plano === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>Vale até<input type="date" name="ate" value="${dia}"></label><div class="acoes"><button class="btn claro" type="button">Voltar</button><button class="btn">Salvar</button></div></form>`;
  const f = $('form', d);
  $('button[type=button]', d).onclick = () => d.close();
  f.plano.onchange = () => { if (f.plano.value) f.ate.value = somar(f.plano.value, null).toLocaleDateString('sv'); };
  f.onsubmit = e => { e.preventDefault(); acao(e.submitter, async () => {
    const plano = f.plano.value;
    if (plano && !f.ate.value) return aviso('Escolha até quando a assinatura vale.', true);
    const marcados = $$('[name=c]:checked', f).map(i => i.value), novos = {};
    for (const id of marcados) novos[id] = a.cursos?.[id] || { origem: 'admin', desde: fb.Timestamp.now() };
    const ate = plano && fb.Timestamp.fromDate(new Date(f.ate.value + 'T23:59:59'));
    const igual = plano === s?.plano && f.ate.value === dia;
    await fb.setDoc(fb.doc(db, 'acessos', x.id), { cursos: novos, ...(plano ? { assinatura: igual ? s : { plano, status: 'ativa', ate } } : {}) });
    d.close();
    aviso('Acesso atualizado.');
    rota();
  }); };
  d.showModal();
}

// Renovação soma a partir do fim do período atual, se ele ainda não acabou.
function somar(plano, ate) {
  const d = new Date(Math.max(Date.now(), ate?.toMillis() || 0)), dia = d.getDate();
  d.setMonth(d.getMonth() + (plano === 'anual' ? 12 : 1));
  if (d.getDate() !== dia) d.setDate(0);
  return d;
}

/* ---------- pedidos ---------- */
async function pedidos() {
  const [ps, cs] = await Promise.all([lista(fb.collection(db, 'pedidos')), todos()]);
  const nome = p => NOME[p.item] || cs.find(c => c.id === p.item)?.titulo || p.item;
  ps.sort((a, b) => b.criadoEm - a.criadoEm);
  const abertos = ps.filter(p => p.status === 'novo' && p.tipo !== 'aviso'), espera = ps.filter(p => p.tipo === 'aviso' && p.status === 'novo'), velhos = ps.filter(p => p.status !== 'novo').slice(0, 50);
  const OQUE = { curso: 'quer comprar', plano: 'quer assinar', cancelar: 'quer cancelar' }, SIM = { curso: 'Pago, liberar', plano: 'Pago, liberar', cancelar: 'Confirmar cancelamento' };
  const porCurso = Object.entries(espera.reduce((o, p) => ((o[p.item] ||= []).push(p.email), o), {}));
  return { html: `<div class="painel"><h1>Pedidos</h1><p>Confira se o pagamento caiu na sua conta antes de liberar.</p>
    ${abertos.length ? `<ul class="lista">${abertos.map(p => `<li><div class="cresce"><strong>${esc(p.email)}</strong><span>${OQUE[p.tipo]}: ${esc(nome(p))}, em ${data(p.criadoEm)}</span></div><button class="btn peq" data-sim="${esc(p.id)}">${SIM[p.tipo]}</button><button class="btn peq claro" data-nao="${esc(p.id)}">Recusar</button></li>`).join('')}</ul>` : '<div class="vazio"><h2>Nada esperando você</h2><p>Compras, assinaturas e cancelamentos aparecem aqui.</p></div>'}
    ${porCurso.length ? `<h2>Lista de espera</h2><ul class="lista">${porCurso.map(([id, es]) => `<li><div class="cresce"><strong>${esc(nome({ item: id }))}</strong><span>${es.length} ${es.length > 1 ? 'pessoas' : 'pessoa'}</span></div><button class="btn peq claro" data-copia="${esc(es.join(', '))}">Copiar e-mails</button></li>`).join('')}</ul>` : ''}
    ${velhos.length ? `<h2>Resolvidos</h2><ul class="lista">${velhos.map(p => `<li><div class="cresce"><strong>${esc(p.email)}</strong><span>${esc(nome(p))}, em ${data(p.criadoEm)}</span></div><span class="selo">${p.status === 'feito' ? 'Concluído' : 'Recusado'}</span></li>`).join('')}</ul>` : ''}</div>`,
  liga: () => {
    $$('[data-copia]').forEach(b => b.onclick = () => acao(b, async () => { await navigator.clipboard.writeText(b.dataset.copia); aviso('E-mails copiados.'); }));
    $$('[data-nao]').forEach(b => b.onclick = () => acao(b, async () => { await fb.updateDoc(fb.doc(db, 'pedidos', b.dataset.nao), { status: 'recusado' }); rota(); }));
    $$('[data-sim]').forEach(b => b.onclick = () => acao(b, async () => {
      const p = ps.find(x => x.id === b.dataset.sim), ref = fb.doc(db, 'acessos', p.uid), a = await ler('acessos', p.uid) || {}, l = fb.writeBatch(db);
      if (p.tipo === 'curso') l.set(ref, { cursos: { [p.item]: { origem: 'compra', desde: fb.Timestamp.now() } } }, { merge: true });
      if (p.tipo === 'plano') l.set(ref, { assinatura: { plano: p.item, status: 'ativa', ate: fb.Timestamp.fromDate(somar(p.item, a.assinatura?.ate)) } }, { merge: true });
      if (p.tipo === 'cancelar' && a.assinatura) l.set(ref, { assinatura: { status: 'cancelada' } }, { merge: true });
      l.update(fb.doc(db, 'pedidos', p.id), { status: 'feito' });
      await l.commit();
      aviso(p.tipo === 'cancelar' ? 'Cancelada. O acesso segue até o fim do período pago.' : 'Acesso liberado.');
      rota();
    }));
  } };
}

/* ---------- site e planos ---------- */
async function site() {
  const [s, p] = await Promise.all([ler('config', 'site'), ler('config', 'planos')]);
  return { html: `<div class="painel"><h1>Site e planos</h1><form class="pilha" id="fs" style="max-width:760px"><h2>Primeira tela</h2>
    <label>Título<input name="titulo" maxlength="80" value="${esc(s?.titulo)}" placeholder="Aprenda jogando. Zere de verdade."></label><label>Texto<textarea name="subtitulo" maxlength="300" placeholder="Em branco, usa o texto padrão do site.">${esc(s?.subtitulo)}</textarea></label>
    <label>E-mail de contato (fica público no site)<input name="contato" type="email" value="${esc(s?.contato)}"></label>
    <label>Quem assina o certificado (nome ou empresa)<input name="emissor" maxlength="120" value="${esc(s?.emissor)}" placeholder="Zerei"></label>
    <h2>Assinatura</h2><p>Um plano só aparece no site quando está aberto e tem preço.</p>${Object.entries(NOME).map(([k, n]) => `<div class="bloco"><h3>${n}</h3><div class="duas"><label>Preço (R$)<input name="${k}_preco" inputmode="decimal" value="${emTexto(p?.[k]?.preco)}"></label><label>Link de pagamento (https://)<input name="${k}_link" type="url" pattern="https://.*" value="${esc(p?.[k]?.linkPagamento)}"></label></div><label>O que inclui<input name="${k}_texto" maxlength="200" value="${esc(p?.[k]?.texto)}"></label><label class="marca-ok"><input type="checkbox" name="${k}_ativo" ${p?.[k]?.ativo ? 'checked' : ''}>Aberto para assinar</label></div>`).join('')}
    <div><button class="btn">Salvar</button></div></form></div>`,
  liga: () => { $('#fs').onsubmit = e => { e.preventDefault(); acao(e.submitter, async () => {
    const d = new FormData(e.target), l = fb.writeBatch(db), t = k => d.get(k).trim();
    const plano = k => ({ preco: numero(d.get(k + '_preco')), linkPagamento: t(k + '_link'), texto: t(k + '_texto'), ativo: d.has(k + '_ativo') });
    l.set(fb.doc(db, 'config', 'site'), { titulo: t('titulo'), subtitulo: t('subtitulo'), contato: t('contato'), emissor: t('emissor') });
    l.set(fb.doc(db, 'config', 'planos'), { mensal: plano('mensal'), anual: plano('anual') });
    await l.commit();
    aviso('Site atualizado.');
  }); }; } };
}

/* ---------- entrada ---------- */
const u = await usuario;
if (!u) location.replace('entrar.html?depois=admin.html');
else if (!await ehAdmin(u).catch(() => false)) tela.innerHTML = `<div class="painel"><h1>Só para admin</h1><p>A conta ${esc(u.email)} não é administradora da Zerei.</p><p><a href="membros.html">Ir para minha área</a></p></div>`;
else { addEventListener('hashchange', rota); rota(); }
