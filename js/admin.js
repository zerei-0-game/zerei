import { $, $$, esc, reais, data, fb, db, ler, lista, aviso, acao, perguntar, capa, preco, temPreco } from './base.js';
import { CORES, DESENHOS } from './pixel.js';
import { opcoesDoJogo } from './ajustes.js';
import { limparTag, centavos, codigoDoPedido, criarPagamento, voltaDoPagamento, conferir } from './pagamento.js';

const tela = $('#tela');
const PERIODO = { mensal: 'Por mês', anual: 'Por ano' };
let planos = {}, pacotes = {};
const nomePlano = k => planos[k]?.nome || pacotes[k]?.nome || k;
const lerPlanos = async () => { const [a, b] = await Promise.all([ler('config', 'planos'), ler('config', 'pacotes')]); planos = a?.itens || {}; pacotes = b?.itens || {}; };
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
  return { html: `<div class="painel"><div class="linha entre"><h1>Cursos</h1><div class="linha"><label class="btn claro arq">Instalar pacote<input type="file" id="pacote"></label><button class="btn" id="novo">Novo curso</button></div></div>
    ${cs.length ? `<ul class="lista">${cs.map(c => `<li><div class="cresce"><strong>${esc(c.titulo)}</strong><span>${esc(preco(c))}, ${(c.modulos || []).length} módulos</span></div>
      <span class="selo ${STATUS[c.status]?.[1]}">${STATUS[c.status]?.[0]}</span><a class="btn peq claro" href="#curso/${esc(c.id)}">Editar</a></li>`).join('')}</ul>`
      : '<div class="vazio"><h2>Nenhum curso ainda</h2><p>Crie o primeiro. Ele começa como rascunho, e só você vê.</p></div>'}</div>
    <dialog id="dnovo"><form method="dialog"><h2>Novo curso</h2><label>Nome do curso<input id="nt" maxlength="80" required></label><div class="acoes"><button class="btn claro" type="button" id="nx">Voltar</button><button class="btn">Criar</button></div></form></dialog>`,
  liga: () => {
    $('#pacote').onchange = e => { const a = e.target.files[0]; e.target.value = ''; if (a) acao(null, () => instalar(a, cs)); };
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
    <details class="bloco" ${c.pro?.titulo ? 'open' : ''}><summary>Textos da versão profissional</summary><p class="fino">Aparecem para quem usa o visual profissional. O que ficar em branco usa o texto de cima.</p>
    <label>Nome<input name="ptitulo" maxlength="80" value="${esc(c.pro?.titulo)}"></label>
    <label>Frase curta<input name="presumo" maxlength="160" value="${esc(c.pro?.resumo)}"></label>
    <label>Descrição<textarea name="pdescricao" maxlength="3000">${esc(c.pro?.descricao)}</textarea></label></details>
    <div class="duas"><label>Situação<select name="status">${Object.entries(STATUS).map(([k, [n]]) => `<option value="${k}" ${c.status === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label>Preço avulso (R$)<input name="preco" inputmode="decimal" placeholder="Em definição" value="${emTexto(c.preco)}"></label>
    <label>Ordem na vitrine<input name="ordem" type="number" min="1" max="99" value="${esc(c.ordem ?? 1)}"></label></div>
    <label>Link de pagamento (opcional, começa com https://)<input name="linkPagamento" type="url" pattern="https://.*" value="${esc(c.linkPagamento)}"></label>
    <label class="marca-ok"><input type="checkbox" name="noPlano" ${c.noPlano ? 'checked' : ''}>Faz parte da assinatura</label>
    <h2>Módulos</h2><div class="pilha" id="mods"></div>
    <div class="linha"><button class="btn claro peq" type="button" id="mais">Adicionar módulo</button></div>
    <label class="bloco">Enviar vários jogos de uma vez<span class="fino">Escolha os arquivos modulo-1.html, modulo-2.html e assim por diante. O número diz qual é o módulo.</span><input type="file" id="varios" multiple accept=".html,text/html"></label>
    <h2>Certificado</h2><p><a href="certificado.html?modelo=${esc(id)}" target="_blank">Ver o modelo deste curso</a></p><label class="marca-ok"><input type="checkbox" name="cativo" ${c.certificado?.ativo ? 'checked' : ''}>Emitir certificado para quem zerar todos os módulos</label>
    <div class="duas"><label>Carga horária (horas)<input name="choras" type="number" min="1" max="999" value="${esc(c.certificado?.horas ?? '')}"></label><label>Módulo da prova final<select name="cmod" id="cmod"></select></label></div>
    <div class="linha"><button class="btn">Salvar curso</button><button class="txt erro-txt" type="button" id="apaga">Apagar curso</button></div></form>
  <aside class="pilha"><h3>Capa</h3><div class="curso" style="pointer-events:none"><div id="pcapa"></div><div class="corpo"><h3 id="ptit"></h3><p id="pres"></p><div class="pe"><b class="valor" id="ppre"></b></div></div></div>
    <label>Cor<select id="cor">${Object.keys(CORES).map(k => `<option ${c.cor === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
    <label>Desenho<select id="desenho">${Object.entries(DESENHOS).map(([k, t]) => `<option value="${k}" ${c.desenho === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label>Imagem (opcional)<input type="file" id="img" accept="image/*"></label><button class="txt" type="button" id="semimg">Tirar a imagem</button></aside></div></div>`;
  return { html, liga: () => ligarEditor(id, c) };
}

// O jogo traz o teste de 80% que abre o módulo para quem já sabe o assunto.
const temTeste = doc => doc.querySelector('meta[name="zerei:teste"]')?.content === '1';
const novoModulo = () => ({ id: 'm' + crypto.randomUUID().slice(0, 8), titulo: '', resumo: '', temConteudo: false, gratis: false });
// O arquivo do jogo pode trazer nome, resumo e opções: <meta name="zerei:titulo" content="...">, zerei:resumo e zerei:opcoes.
function encaixar(c, m, html) {
  const doc = new DOMParser().parseFromString(html, 'text/html'), meta = k => doc.querySelector(`meta[name="zerei:${k}"]`)?.content?.trim();
  c.opcoes = opcoesDoJogo(meta('opcoes')) || c.opcoes;
  Object.assign(m, { temConteudo: true, teste: temTeste(doc), titulo: (meta('titulo')?.replace(/^módulo \d+\s*[:.-]\s*/i, '') || m.titulo).slice(0, 100), resumo: (meta('resumo') || m.resumo).slice(0, 300) });
}

// Pacote: um arquivo só, em JSON comprimido com gzip, com um curso ou vários ({ zerei: 'pacote', cursos: [...] }).
// Atualiza o curso com o mesmo id ou cria um "Em produção", sem preço.
const quantos = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
async function instalar(arq, cs) {
  let ps;
  try {
    const p = JSON.parse(await new Response(arq.stream().pipeThrough(new DecompressionStream('gzip'))).text());
    ps = p.cursos || [p];
    if (p.zerei !== 'pacote' || !ps.length || ps.some(p => !/^[a-z0-9-]{1,60}$/.test(p.id) || !p.curso?.titulo || !p.modulos?.length || p.modulos.length > 60) || new Set(ps.map(p => p.id)).size < ps.length) throw 0;
  } catch { return aviso('Este arquivo não é um pacote de curso da Zerei.', true); }
  if (ps.some(p => p.modulos.some(h => typeof h !== 'string' || new Blob([h]).size > 900_000))) return aviso('Um módulo do pacote passa de 900 KB.', true);
  const velho = p => cs.find(c => c.id === p.id), nome = p => velho(p)?.titulo || p.curso.titulo, ha = ps.filter(velho), novos = ps.filter(p => !velho(p));
  const menor = ha.find(p => p.modulos.length < (velho(p).modulos || []).length);
  if (menor) return aviso(`O pacote tem menos módulos do que o curso no site: ${nome(menor)}.`, true);
  if (!await perguntar(ps.length > 1 ? `Instalar ${ps.length} cursos?` : ha.length ? `Atualizar ${nome(ps[0])}?` : `Colocar ${nome(ps[0])} no site?`, [
    ha.length && `${ps.length > 1 ? `Atualiza ${ha.map(nome).join(', ')}. ` : ''}Os módulos são trocados pela versão nova. Nome, preço, capa e situação não mudam, e ninguém perde o progresso.`,
    novos.length && `${ps.length > 1 ? `Coloca no site ${novos.map(nome).join(', ')}. ` : ''}Curso novo aparece na vitrine como “Em produção”, sem preço e sem botão de compra.`,
    ps.length > 1 && 'Deixe esta página aberta até o fim.'].filter(Boolean).join(' '), novos.length ? 'Colocar no site' : 'Atualizar')) return;
  let ordem = cs.length, total = 0;
  for (const p of ps) {
    const v = velho(p), n = p.modulos.length, t = k => String(p.curso[k] || ''), c = v ? structuredClone({ modulos: v.modulos || [], opcoes: v.opcoes }) : { modulos: [] };
    p.modulos.forEach((html, i) => encaixar(c, c.modulos[i] ||= { ...novoModulo(), titulo: `Módulo ${i + 1}` }, html));
    const onde = m => fb.doc(db, 'cursos', p.id, 'conteudo', m.id);
    // Os jogos vão um a um, e cada um é lido de volta, antes de o curso apontar para eles.
    for (const [i, m] of c.modulos.entries()) {
      aviso(`${nome(p)}: enviando o módulo ${i + 1} de ${n}…`);
      await fb.setDoc(onde(m), { html: p.modulos[i], gratis: !!m.gratis, atualizadoEm: fb.serverTimestamp() });
      if ((await fb.getDoc(onde(m))).data()?.html !== p.modulos[i]) return aviso(`${nome(p)}: o módulo ${i + 1} não foi gravado direito. Instale o pacote de novo.`, true);
    }
    const ref = fb.doc(db, 'cursos', p.id), muda = { modulos: c.modulos, ...(c.opcoes ? { opcoes: c.opcoes } : {}) };
    if (v) await fb.updateDoc(ref, muda);
    else await fb.setDoc(ref, { titulo: t('titulo').slice(0, 80), resumo: t('resumo').slice(0, 160), descricao: t('descricao').slice(0, 3000), ...(p.curso.pro ? { pro: p.curso.pro } : {}), status: 'em_breve', preco: null, noPlano: true, cor: t('cor') in CORES ? t('cor') : 'azul', desenho: t('desenho') in DESENHOS ? t('desenho') : 'bandeira', capa: '', linkPagamento: '', ordem: ++ordem, certificado: { ativo: false, horas: null, modulo: c.modulos.at(-1).id }, ...muda });
    total += n;
  }
  await rota();
  aviso(`${ps.length > 1 ? `Pronto: ${ps.length} cursos` : `${ha.length ? 'Atualizado' : 'No site'}: ${nome(ps[0])}`}, ${quantos(total, 'módulo conferido', 'módulos conferidos')}.`);
}

function ligarEditor(id, c) {
  const f = $('#f'), conteudos = new Map(), apagados = new Set();
  const campos = () => {
    const d = new FormData(f);
    return { titulo: d.get('titulo').trim(), resumo: d.get('resumo').trim(), descricao: d.get('descricao').trim(), pro: { titulo: d.get('ptitulo').trim(), resumo: d.get('presumo').trim(), descricao: d.get('pdescricao').trim() }, status: d.get('status'), preco: numero(d.get('preco')),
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
  const modulos = () => {
    prova();
    $('#mods').innerHTML = c.modulos.map((m, i) => `<div class="modulo" data-i="${i}"><div class="linha entre"><b>Módulo ${i + 1}</b><span>
      <button class="txt" type="button" data-a="sobe" ${i ? '' : 'disabled'} aria-label="Subir módulo ${i + 1}">Subir</button><button class="txt" type="button" data-a="desce" ${i < c.modulos.length - 1 ? '' : 'disabled'} aria-label="Descer módulo ${i + 1}">Descer</button><button class="txt erro-txt" type="button" data-a="tira" aria-label="Remover módulo ${i + 1}">Remover</button></span></div>
      <label>Nome<input data-c="titulo" maxlength="100" value="${esc(m.titulo)}"></label><label>Nome na versão profissional (opcional)<input data-c="tituloPro" maxlength="100" value="${esc(m.tituloPro)}"></label><label>O que a pessoa aprende<input data-c="resumo" maxlength="300" value="${esc(m.resumo)}"></label>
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
    m.teste = temTeste(new DOMParser().parseFromString(conteudos.get(m.id), 'text/html'));
    mudou();
    // Só troca o selo: redesenhar a lista perderia outro arquivo escolhido neste instante.
    const selo = $('.selo', cartao);
    selo.className = 'selo on';
    selo.textContent = 'Novo arquivo, falta salvar';
  };
  $('#mais').onclick = () => { c.modulos.push(novoModulo()); mudou(); modulos(); $('#mods .modulo:last-child input').focus(); };
  const receber = async lista => {
    const arqs = lista.map(a => [+(a.name.match(/modulo-?(\d+)/i)?.[1] || 0), a]).sort((x, y) => x[0] - y[0]);
    const ruim = arqs.find(([n, a]) => n < 1 || n > 60 || a.size > 900_000);
    if (ruim) return aviso(ruim[1].size > 900_000 ? `${ruim[1].name} passa de 900 KB.` : `${ruim[1].name} não tem o número do módulo no nome.`, true);
    for (const [n, a] of arqs) {
      while (c.modulos.length < n) c.modulos.push({ ...novoModulo(), titulo: `Módulo ${c.modulos.length + 1}` });
      const m = c.modulos[n - 1], html = await a.text();
      conteudos.set(m.id, html);
      encaixar(c, m, html);
    }
    mudou();
    modulos();
    aviso(`${arqs.length} ${arqs.length === 1 ? 'arquivo pronto' : 'arquivos prontos'}. Falta salvar o curso.`);
  };
  $('#varios').onchange = e => { const l = [...e.target.files]; e.target.value = ''; acao(null, () => receber(l)); };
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
  const [us, as, cs] = await Promise.all([lista(fb.collection(db, 'usuarios')), lista(fb.collection(db, 'acessos')), todos(), lerPlanos()]);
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
    <label>Assinatura<select name="plano"><option value="">Sem assinatura</option>${Object.keys({ ...planos, ...(s?.plano ? { [s.plano]: 1 } : {}) }).map(k => `<option value="${esc(k)}" ${s?.plano === k ? 'selected' : ''}>${esc(planos[k]?.nome || s?.nome || k)}</option>`).join('')}</select></label>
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
    const igual = plano === s?.plano && f.ate.value === dia, nova = plano && assinar(plano, ate, s), l = fb.writeBatch(db);
    await acertarVagas(l, x.id, plano ? (igual ? s : nova) : null);
    l.set(fb.doc(db, 'acessos', x.id), { cursos: novos, ...(a.pacotes ? { pacotes: a.pacotes } : {}), ...(plano ? { assinatura: igual ? s : nova } : {}) });
    await l.commit();
    d.close();
    aviso('Acesso atualizado.');
    rota();
  }); };
  d.showModal();
}

// O que fica em acessos/{uid}.assinatura. vagas 0 = todos os cursos do plano, para uma pessoa.
const assinar = (k, ate, antes) => ({ plano: k, nome: planos[k]?.nome || antes?.nome || k, vagas: planos[k]?.cursos ?? antes?.vagas ?? 0, pessoas: planos[k]?.pessoas ?? antes?.pessoas ?? 1, status: 'ativa', ate,
  // O prazo de reembolso conta da primeira assinatura, não de cada renovação.
  desde: antes?.plano === k && antes.desde && antes.ate.toMillis() > Date.now() ? antes.desde : fb.Timestamp.now() });
// As vagas guardam a mesma validade da assinatura: renovou, estendem; diminuiu ou acabou, saem.
async function acertarVagas(l, uid, a) {
  for (const v of await lista(fb.query(fb.collection(db, 'vagas'), fb.where('pagador', '==', uid)))) {
    if (a && v.n <= a.vagas) l.update(fb.doc(db, 'vagas', v.id), { ate: a.ate }); else l.delete(fb.doc(db, 'vagas', v.id));
  }
}

// Renovação soma a partir do fim do período atual, se ele ainda não acabou.
function somar(plano, ate) {
  const d = new Date(Math.max(Date.now(), ate?.toMillis() || 0)), dia = d.getDate();
  d.setMonth(d.getMonth() + (planos[plano]?.periodo === 'anual' ? 12 : 1));
  if (d.getDate() !== dia) d.setDate(0);
  return d;
}

/* ---------- pedidos ---------- */
// Pergunta à InfinitePay, daqui do admin, se o pagamento de cada pedido existe e se o valor é o preço de hoje.
async function situacao(p, preco, tag) {
  if (!tag || !['curso', 'plano', 'pacote'].includes(p.tipo)) return null;
  if (!p.pagamento) return { texto: 'O site ainda não recebeu a confirmação do pagamento. Confira em Suas vendas, na InfinitePay.' };
  try {
    const r = await conferir(tag, { codigo: await codigoDoPedido(p), ...p.pagamento });
    if (!r.pago) return { texto: 'A InfinitePay não confirma este pagamento.' };
    const certo = temPreco(preco) && r.valor >= centavos(preco);
    return { certo, texto: certo ? `Pagamento confirmado: ${reais(r.valor / 100)} ${r.meio}` : `Pagou ${reais(r.valor / 100)}, e o preço é ${temPreco(preco) ? reais(preco) : 'indefinido'}` };
  } catch (e) { console.error(e); return { texto: 'Não deu para falar com a InfinitePay agora. Atualize a página.' }; }
}
async function pedidos() {
  const [ps, cs, , cfg] = await Promise.all([lista(fb.collection(db, 'pedidos')), todos(), lerPlanos(), ler('config', 'site')]);
  const nome = p => ['plano', 'cancelar', 'pacote'].includes(p.tipo) ? nomePlano(p.item) : cs.find(c => c.id === p.item)?.titulo || nomePlano(p.item);
  ps.sort((a, b) => b.criadoEm - a.criadoEm);
  const abertos = ps.filter(p => p.status === 'novo' && p.tipo !== 'aviso'), espera = ps.filter(p => p.tipo === 'aviso' && p.status === 'novo'), velhos = ps.filter(p => p.status !== 'novo').slice(0, 50);
  const sit = Object.fromEntries(await Promise.all(abertos.map(async p => [p.id, await situacao(p, p.tipo === 'plano' ? planos[p.item]?.preco : p.tipo === 'pacote' ? pacotes[p.item]?.preco : cs.find(c => c.id === p.item)?.preco, limparTag(cfg?.infinitetag))])));
  const OQUE = { curso: 'quer comprar', pacote: 'quer comprar o pacote', plano: 'quer assinar', cancelar: 'quer cancelar', reembolso: 'quer o dinheiro de volta' }, SIM = { curso: 'Pago, liberar', pacote: 'Pago, liberar', plano: 'Pago, liberar', cancelar: 'Confirmar cancelamento', reembolso: 'Já devolvi, tirar acesso' };
  const porCurso = Object.entries(espera.reduce((o, p) => ((o[p.item] ||= []).push(p.email), o), {}));
  return { html: `<div class="painel"><h1>Pedidos</h1><p>Confira se o pagamento caiu na sua conta antes de liberar. No reembolso, devolva o dinheiro primeiro, onde a pessoa pagou, e depois confirme aqui. Não recuse um pedido feito dentro dos 7 dias: a lei garante esse prazo em compra pela internet.</p>
    ${abertos.length ? `<ul class="lista">${abertos.map(p => `<li><div class="cresce"><strong>${esc(p.email)}</strong><span>${OQUE[p.tipo]}: ${esc(nome(p))}, em ${data(p.criadoEm)}</span>${sit[p.id] ? `<br><span class="selo ${sit[p.id].certo ? 'on' : 'breve'}">${esc(sit[p.id].texto)}</span>` : ''}</div><button class="btn peq" data-sim="${esc(p.id)}">${SIM[p.tipo]}</button><button class="btn peq claro" data-nao="${esc(p.id)}">Recusar</button></li>`).join('')}</ul>` : '<div class="vazio"><h2>Nada esperando você</h2><p>Compras, assinaturas, cancelamentos e reembolsos aparecem aqui.</p></div>'}
    ${porCurso.length ? `<h2>Lista de espera</h2><ul class="lista">${porCurso.map(([id, es]) => `<li><div class="cresce"><strong>${esc(nome({ item: id }))}</strong><span>${es.length} ${es.length > 1 ? 'pessoas' : 'pessoa'}</span></div><button class="btn peq claro" data-copia="${esc(es.join(', '))}">Copiar e-mails</button></li>`).join('')}</ul>` : ''}
    ${velhos.length ? `<h2>Resolvidos</h2><ul class="lista">${velhos.map(p => `<li><div class="cresce"><strong>${esc(p.email)}</strong><span>${esc(nome(p))}, em ${data(p.criadoEm)}</span></div><span class="selo">${p.status !== 'feito' ? 'Recusado' : p.devolvido ? 'Devolvido' : p.por === 'servidor' ? 'Automático' : 'Concluído'}</span></li>`).join('')}</ul>` : ''}</div>`,
  liga: () => {
    $$('[data-copia]').forEach(b => b.onclick = () => acao(b, async () => { await navigator.clipboard.writeText(b.dataset.copia); aviso('E-mails copiados.'); }));
    $$('[data-nao]').forEach(b => b.onclick = () => acao(b, async () => { await fb.updateDoc(fb.doc(db, 'pedidos', b.dataset.nao), { status: 'recusado' }); rota(); }));
    $$('[data-sim]').forEach(b => b.onclick = () => acao(b, async () => {
      const p = ps.find(x => x.id === b.dataset.sim);
      if (p.tipo === 'reembolso' && !await perguntar('Já devolveu o dinheiro?', `O acesso de ${p.email} a ${nome(p)} é encerrado agora. O site não devolve o valor sozinho.`, 'Já devolvi')) return;
      if (sit[p.id] && !sit[p.id].certo && !await perguntar('Liberar sem confirmação?', `${sit[p.id].texto}. Libere só se você viu o dinheiro na sua conta.`.replace('..', '.'), 'Vi o dinheiro, liberar')) return;
      const ref = fb.doc(db, 'acessos', p.uid), a = await ler('acessos', p.uid) || {}, l = fb.writeBatch(db);
      if (p.tipo === 'curso') l.set(ref, { cursos: { [p.item]: { origem: 'compra', pacote: fb.deleteField(), desde: fb.Timestamp.now() } } }, { merge: true });
      if (p.tipo === 'pacote') {
        const x = pacotes[p.item];
        if (!x?.cursos?.length) return aviso('Este pacote não existe mais no painel. Libere os cursos em Alunos.', true);
        // O que a pessoa já tinha fica como estava, e um reembolso do pacote não mexe nisso.
        const desde = fb.Timestamp.now(), novos = x.cursos.filter(id => !a.cursos?.[id]);
        // Um mapa vazio apagaria os cursos que a pessoa já tem.
        l.set(ref, { ...(novos.length ? { cursos: Object.fromEntries(novos.map(id => [id, { origem: 'pacote', pacote: p.item, desde }])) } : {}), pacotes: { [p.item]: { nome: x.nome, desde } } }, { merge: true });
      }
      if (p.tipo === 'plano') {
        const nova = assinar(p.item, fb.Timestamp.fromDate(somar(p.item, a.assinatura?.ate)), a.assinatura);
        l.set(ref, { assinatura: nova }, { merge: true });
        await acertarVagas(l, p.uid, nova);
      }
      if (p.tipo === 'cancelar' && a.assinatura) l.set(ref, { assinatura: { status: 'cancelada' } }, { merge: true });
      if (p.tipo === 'reembolso' && a.assinatura?.plano === p.item) { l.update(ref, { assinatura: fb.deleteField() }); await acertarVagas(l, p.uid, null); }
      else if (p.tipo === 'reembolso' && a.pacotes?.[p.item]) {
        const saem = Object.entries(a.cursos || {}).filter(([, c]) => c.pacote === p.item).map(([id]) => [id, fb.deleteField()]);
        l.set(ref, { ...(saem.length ? { cursos: Object.fromEntries(saem) } : {}), pacotes: { [p.item]: fb.deleteField() } }, { merge: true });
      }
      else if (p.tipo === 'reembolso' && a.cursos?.[p.item]) l.set(ref, { cursos: { [p.item]: fb.deleteField() } }, { merge: true });
      l.update(fb.doc(db, 'pedidos', p.id), { status: 'feito' });
      await l.commit();
      aviso(p.tipo === 'cancelar' ? 'Cancelada. O acesso segue até o fim do período pago.' : p.tipo === 'reembolso' ? 'Acesso encerrado.' : 'Acesso liberado.');
      rota();
    }));
  } };
}

/* ---------- site e planos ---------- */
async function site() {
  const [s, , cs] = await Promise.all([ler('config', 'site'), lerPlanos(), todos()]);
  // Sem nenhum plano ainda, começa com três modelos fechados e sem preço.
  const ps = Object.keys(planos).length ? Object.entries(planos).map(([id, x]) => ({ id, ...x })).sort((a, b) => a.ordem - b.ordem)
    : [['cursos-2', '2 cursos', 2, 1], ['cursos-3', '3 cursos', 3, 1], ['familia', 'Família', 4, 4]].map(([id, nome, cursos, pessoas]) => ({ id, nome, cursos, pessoas, periodo: 'mensal', preco: null, texto: '', linkPagamento: '', ativo: false }));
  const quadro = p => `<div class="bloco plano-ed" data-id="${esc(p.id)}"><div class="linha entre"><b>${esc(p.nome || 'Plano novo')}</b><button class="txt erro-txt" type="button" data-tira>Remover</button></div>
    <div class="duas"><label>Nome<input data-k="nome" maxlength="60" required value="${esc(p.nome)}"></label><label>Quantos cursos (0 = todos, para uma pessoa)<input data-k="cursos" type="number" min="0" max="20" required value="${esc(p.cursos)}"></label>
    <label>Para quantas pessoas<input data-k="pessoas" type="number" min="1" max="20" required value="${esc(p.pessoas || 1)}"></label>    <label>Preço (R$)<input data-k="preco" inputmode="decimal" placeholder="Em definição" value="${emTexto(p.preco)}"></label><label>Cobrança<select data-k="periodo">${Object.entries(PERIODO).map(([k, n]) => `<option value="${k}" ${p.periodo === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <label>Link de pagamento (https://)<input data-k="linkPagamento" type="url" pattern="https://.*" value="${esc(p.linkPagamento)}"></label><label>O que inclui (em branco, o site escreve)<input data-k="texto" maxlength="200" value="${esc(p.texto)}"></label>
    <label class="marca-ok"><input type="checkbox" data-k="ativo" ${p.ativo ? 'checked' : ''}>Mostrar no site</label></div>`;
  const quadroPac = p => `<div class="bloco pacote-ed" data-id="${esc(p.id)}"><div class="linha entre"><b>${esc(p.nome || 'Pacote novo')}</b><button class="txt erro-txt" type="button" data-tira>Remover</button></div>
    <div class="duas"><label>Nome<input data-k="nome" maxlength="60" required value="${esc(p.nome)}"></label><label>Preço (R$), pago uma vez<input data-k="preco" inputmode="decimal" value="${emTexto(p.preco)}"></label></div>
    <label>Texto da página<textarea data-k="texto" maxlength="600">${esc(p.texto)}</textarea></label>
    <div><b>Cursos do pacote</b>${cs.map(c => `<label class="marca-ok"><input type="checkbox" data-curso="${esc(c.id)}" ${p.cursos?.includes(c.id) ? 'checked' : ''}>${esc(c.titulo)}${temPreco(c.preco) ? `, ${reais(c.preco)}` : ''}</label>`).join('')}</div>
    <label class="marca-ok"><input type="checkbox" data-k="ativo" ${p.ativo ? 'checked' : ''}>Mostrar no site</label></div>`;
  return { html: `<div class="painel"><h1>Site e planos</h1><form class="pilha" id="fs" style="max-width:760px"><h2>Primeira tela</h2>
    <label>Título<input name="titulo" maxlength="80" value="${esc(s?.titulo)}" placeholder="Aprenda jogando. Zere de verdade."></label><label>Texto<textarea name="subtitulo" maxlength="300" placeholder="Em branco, usa o texto padrão do site.">${esc(s?.subtitulo)}</textarea></label>
    <label>E-mail de contato (fica público no site)<input name="contato" type="email" value="${esc(s?.contato)}"></label>
    <label>Quem assina o certificado (nome ou empresa)<input name="emissor" maxlength="120" value="${esc(s?.emissor)}" placeholder="Zerei"></label>
    <h2>Quem vende</h2><p>A lei pede estes dados em venda pela internet. <b>Eles ficam públicos</b> no pé da página inicial e nos termos de compra. Sem eles e sem o e-mail de contato, as vendas não abrem.</p>
    <label>Nome completo ou nome da empresa<input name="vendedor" maxlength="120" value="${esc(s?.vendedor)}"></label>
    <div class="duas"><label>CPF ou CNPJ<input name="documento" maxlength="40" value="${esc(s?.documento)}"></label><label>Endereço com cidade, estado e CEP<input name="endereco" maxlength="200" value="${esc(s?.endereco)}"></label></div>
    <h2>Planos</h2><p>Um plano aparece no site quando está marcado para mostrar e tem preço. Quem assina escolhe a pessoa e o curso de cada vaga. Mudar um plano não muda quem já assinou: vale na próxima liberação.</p><label class="marca-ok"><input type="checkbox" name="vendas" ${s?.vendas ? 'checked' : ''}>Vendas abertas (sem isto, os preços aparecem com o aviso de que as vendas ainda não abriram)</label><label style="max-width:460px">Curso avulso: até quantas parcelas sem juros (1 = não mostrar)<input name="semJuros" type="number" min="1" max="11" required value="${esc(s?.semJuros ?? 5)}"></label><p class="fino">Só o texto do site. Ele aparece quando as vendas abrirem, e precisa ser igual ao que estiver configurado na empresa de pagamento.</p><label style="max-width:460px">InfiniteTag que recebe os pagamentos<input name="infinitetag" maxlength="60" pattern="\\$?[A-Za-z0-9._\\-]+" placeholder="$seu-nome" value="${s?.infinitetag ? '$' + esc(s.infinitetag) : ''}"></label><p class="fino">Com ela, os botões de compra abrem o pagamento da InfinitePay com o preço daqui. Um link de pagamento próprio, no curso ou no plano, vale mais. Nunca cole aqui uma chave de API.</p><label style="max-width:460px">Servidor da liberação automática (https://)<input name="servidor" type="url" pattern="https://.*" maxlength="200" value="${esc(s?.servidor)}"></label><label class="marca-ok"><input type="checkbox" name="automatico" ${s?.automatico ? 'checked' : ''}>Liberar sozinho quando o pagamento for confirmado (sem isto, o servidor só avisa e você libera em Pedidos)</label>${s?.infinitetag ? '<div><button class="btn claro peq" type="button" id="testaPag">Testar com R$ 1,00</button></div>' : ''}<div class="pilha" id="planosEd">${ps.map(quadro).join('')}</div>
    <div class="linha"><button class="btn claro peq" type="button" id="maisPlano">Adicionar plano</button></div>
    <h2>Pacotes de cursos</h2><p>Vários cursos numa compra só, para sempre. O site mostra a economia sozinho, pelos preços de hoje de cada curso.</p><div class="pilha" id="pacotesEd">${Object.entries(pacotes).map(([id, x]) => ({ id, ...x })).sort((a, b) => a.ordem - b.ordem).map(quadroPac).join('')}</div>
    <div class="linha"><button class="btn claro peq" type="button" id="maisPacote">Adicionar pacote</button></div>
    <div><button class="btn">Salvar</button></div></form></div>`,
  liga: () => {
    if ($('#testaPag')) $('#testaPag').onclick = e => acao(e.currentTarget, async () => {
      if (!await perguntar('Fazer um teste de verdade?', 'Abre a página de pagamento com R$ 1,00. Pague no Pix, toque em Continuar e o site confere. O valor cai na sua própria conta.', 'Abrir o pagamento')) return;
      location.href = await criarPagamento(limparTag(s.infinitetag), 'teste-' + crypto.randomUUID(), 'Teste da Zerei', 1, 'admin.html', s.servidor, 'teste');
    });
    $('#maisPlano').onclick = () => { $('#planosEd').insertAdjacentHTML('beforeend', quadro({ id: 'p' + crypto.randomUUID().slice(0, 8), nome: '', cursos: 2, pessoas: 1, periodo: 'mensal' })); $('.plano-ed:last-child input').focus(); };
    $('#maisPacote').onclick = () => { $('#pacotesEd').insertAdjacentHTML('beforeend', quadroPac({ id: 'pacote-' + crypto.randomUUID().slice(0, 8), nome: '' })); $('.pacote-ed:last-child input').focus(); };
    $('#pacotesEd').onclick = e => { if ('tira' in e.target.dataset) e.target.closest('.pacote-ed').remove(); };
    $('#planosEd').onclick = e => { if ('tira' in e.target.dataset) e.target.closest('.plano-ed').remove(); };
    $('#fs').onsubmit = e => { e.preventDefault(); acao(e.submitter, async () => {
      const d = new FormData(e.target), l = fb.writeBatch(db), t = k => d.get(k).trim(), itens = {};
      $$('.plano-ed').forEach((q, i) => { const v = k => $(`[data-k=${k}]`, q), x = k => v(k).value.trim();
        itens[q.dataset.id] = { nome: x('nome'), cursos: Math.max(0, Math.min(20, Math.round(+x('cursos')) || 0)), pessoas: Math.max(1, Math.min(20, Math.round(+x('pessoas')) || 1)), periodo: x('periodo'), preco: numero(x('preco')), linkPagamento: x('linkPagamento'), texto: x('texto'), ativo: v('ativo').checked, ordem: i }; });
      if (Object.values(itens).some(x => x.ativo && !x.preco)) return aviso('Um plano que aparece no site precisa de preço.', true);
      const pacs = {};
      $$('.pacote-ed').forEach((q, i) => { const v = k => $(`[data-k=${k}]`, q);
        pacs[q.dataset.id] = { nome: v('nome').value.trim(), texto: v('texto').value.trim(), preco: numero(v('preco').value), cursos: $$('[data-curso]:checked', q).map(x => x.dataset.curso), ativo: v('ativo').checked, ordem: i }; });
      if (Object.values(pacs).some(x => x.ativo && (!x.preco || x.cursos.length < 2))) return aviso('Um pacote que aparece no site precisa de preço e de pelo menos dois cursos.', true);
      if (d.has('vendas') && !['contato', 'vendedor', 'documento', 'endereco'].every(t)) return aviso('Para abrir as vendas, preencha o e-mail de contato e os dados de quem vende.', true);
      l.set(fb.doc(db, 'config', 'site'), { vendedor: t('vendedor'), documento: t('documento'), endereco: t('endereco'), titulo: t('titulo'), subtitulo: t('subtitulo'), contato: t('contato'), emissor: t('emissor'), vendas: d.has('vendas'), infinitetag: limparTag(d.get('infinitetag')), servidor: t('servidor'), automatico: d.has('automatico') && !!t('servidor'), semJuros: Math.max(1, Math.min(11, Math.round(+d.get('semJuros')) || 1)) });
      l.set(fb.doc(db, 'config', 'planos'), { itens });
      l.set(fb.doc(db, 'config', 'pacotes'), { itens: pacs });
      await l.commit();
      aviso('Site atualizado.');
    }); };
  } };
}

/* ---------- entrada ---------- */
// js/pagina.js só carrega este arquivo depois de conferir que a conta é admin.
addEventListener('hashchange', rota);
const v = voltaDoPagamento();
if (v) {
  history.replaceState(null, '', location.pathname + '#site');
  const r = await conferir(limparTag((await ler('config', 'site'))?.infinitetag), v).catch(e => { console.error(e); return {}; });
  await perguntar(r.pago ? 'O teste funcionou!' : 'O teste não foi confirmado', r.pago ? `A InfinitePay confirmou ${reais(r.valor / 100)} ${r.meio}. A compra no site segue o mesmo caminho.` : 'Veja se o valor aparece em Suas vendas, na InfinitePay, e tente de novo.', 'Entendi');
}
rota();
