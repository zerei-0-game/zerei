// Configurações do aluno: as gerais (valem para todos os cursos) e as de cada curso.
// As de cada curso vêm do próprio jogo, em <meta name="zerei:opcoes">, e ficam em cursos/{id}.opcoes.
import { $, $$, esc, fb, db, ler, acao, aviso, guardarEstilo } from './base.js';
import { responder } from './medicao.js';

export const GERAIS = [
  { id: 'idade', titulo: 'Sua faixa de idade', texto: 'Muda o visual do site e dos cursos, as explicações e a dificuldade das perguntas básicas.', padrao: 'adulto', itens: [{ v: 'crianca', t: 'Até 11 anos' }, { v: 'teen', t: '12 a 17 anos' }, { v: 'adulto', t: '18 anos ou mais' }] },
  { id: 'tema', titulo: 'Visual do site e dos cursos', texto: 'Muda também o nome dos cursos. No automático, quem tem até 17 anos vê o pixelado, e quem tem 18 ou mais vê o profissional.', padrao: 'auto', itens: [{ v: 'auto', t: 'Automático, pela idade' }, { v: 'pixel', t: 'Pixelado' }, { v: 'pro', t: 'Profissional' }] },
  { id: 'letra', titulo: 'Tamanho da letra nos jogos', padrao: 'normal', itens: [{ v: 'normal', t: 'Normal' }, { v: 'grande', t: 'Grande' }] },
  { id: 'animacoes', titulo: 'Animações nos jogos', padrao: true, itens: [{ v: true, t: 'Ligadas' }, { v: false, t: 'Desligadas' }] },
  { id: 'modulos', titulo: 'Como ver os módulos', texto: 'No automático, quem tem até 17 anos vê o caminho, e quem tem 18 ou mais vê a lista.', padrao: 'auto', itens: [{ v: 'auto', t: 'Automático' }, { v: 'caminho', t: 'Caminho' }, { v: 'lista', t: 'Lista' }] }
];
// Guarda no aparelho para js/tema.js aplicar já na abertura. Sem idade respondida, fica como está.
export function usarTema(v) {
  document.documentElement.dataset.tema = v;
  try { localStorage.setItem('zerei:tema', v); } catch {}
}
export function aplicarTema(geral, semIdade) {
  if (!semIdade && geral.idade !== 'adulto') responder(false); // menor de idade: a medição dos anúncios fica desligada
  if (geral.tema === 'auto' && semIdade) return;
  usarTema(geral.tema === 'auto' ? (geral.idade === 'adulto' ? 'pro' : 'pixel') : geral.tema);
}
// Só vale o que está na lista de opções; o resto cai no padrão.
export const completar = (opcoes, v) => Object.fromEntries((opcoes || []).map(o => [o.id, o.itens.some(i => i.v === v?.[o.id]) ? v[o.id] : o.padrao]));

// Lê o que veio no arquivo do jogo e descarta o que não tiver o formato certo.
export function opcoesDoJogo(texto) {
  let l;
  try { l = JSON.parse(texto); } catch { return null; }
  if (!Array.isArray(l)) return null;
  const t = (v, n) => String(v ?? '').slice(0, n);
  return l.slice(0, 20).map(o => ({ id: t(o.id, 30), titulo: t(o.titulo, 80), texto: t(o.texto, 200), padrao: o.padrao,
    itens: (Array.isArray(o.itens) ? o.itens : []).slice(0, 8).map(i => ({ v: typeof i.v === 'boolean' ? i.v : t(i.v, 30), t: t(i.t, 60) })) }))
    .filter(o => /^\w+$/.test(o.id) && o.titulo && o.itens.some(i => i.v === o.padrao));
}

export async function lerAjustes(u, c) {
  const [g, e] = await Promise.all([ler('usuarios', u.uid, 'ajustes', 'geral'), c && ler('usuarios', u.uid, 'ajustes', c.id)]);
  return { geral: completar(GERAIS, g?.valores), curso: completar(c?.opcoes, e?.valores), semIdade: g?.valores?.idade == null };
}
export const salvarAjustes = (u, id, opcoes, v, semIdade) => {
  const valores = completar(opcoes, v);
  if (semIdade) delete valores.idade; // quem ainda não respondeu continua sendo perguntado
  return fb.setDoc(fb.doc(db, 'usuarios', u.uid, 'ajustes', id), { valores });
};

// O jogo descreve o estilo automático pela idade; aqui dentro ele segue o visual do site.
const noSite = o => o.id !== 'estilo' ? o : { ...o, texto: 'No automático, o curso segue o visual do site. O conteúdo é o mesmo.', itens: o.itens.map(i => i.v === 'auto' ? { ...i, t: 'Automático, igual ao site' } : i) };
const campos = (opcoes, v) => opcoes.map(noSite).map((o, n) => `<fieldset class="opcao"><legend>${esc(o.titulo)}</legend>${o.texto ? `<p>${esc(o.texto)}</p>` : ''}<div>${o.itens.map((i, k) =>
  `<label><input type="radio" name="o${n}" value="${k}" ${i.v === v[o.id] ? 'checked' : ''}><span>${esc(i.t)}</span></label>`).join('')}</div></fieldset>`).join('');

// Desenha as opções em el e salva a cada toque. mudou(valores) avisa quem estiver com o jogo aberto.
export function desenhar(el, u, id, opcoes, valores, mudou, depois) {
  const usar = () => { id === 'geral' ? aplicarTema(valores) : guardarEstilo(id, valores.estilo); };
  el.innerHTML = campos(opcoes, valores);
  let fila = Promise.resolve();
  el.onchange = e => {
    const n = +e.target.name.slice(1), o = opcoes[n], antes = valores[o.id];
    valores[o.id] = o.itens[+e.target.value].v;
    usar();
    mudou?.(valores);
    if (['tema', 'idade', 'estilo'].includes(o.id)) depois?.();
    fila = fila.then(() => acao(null, async () => {
      try { await salvarAjustes(u, id, opcoes, valores); if (!mudou) aviso('Configuração salva.'); }
      catch (x) { valores[o.id] = antes; usar(); depois?.(); el.innerHTML = campos(opcoes, valores); mudou?.(valores); throw x; }
    }));
  };
}

// Janela por cima do jogo, com as duas abas.
export function janela(u, c, cfg, mudou) {
  const d = document.createElement('dialog'), temCurso = !!c.opcoes?.length;
  d.className = 'ajustes';
  d.innerHTML = `<div class="linha entre"><h2>Configurações</h2><button class="btn peq" id="fecha">Pronto</button></div>${temCurso ? `<div class="guias" role="tablist"><button role="tab" data-g="curso">Deste curso</button><button role="tab" data-g="geral">Geral</button></div>` : ''}<div class="opcoes"></div>`;
  const abre = g => {
    $$('[role=tab]', d).forEach(b => b.setAttribute('aria-selected', b.dataset.g === g));
    const novo = document.createElement('div');
    novo.className = 'opcoes';
    $('.opcoes', d).replaceWith(novo);
    desenhar(novo, u, g === 'geral' ? 'geral' : c.id, g === 'geral' ? GERAIS : c.opcoes, cfg[g], mudou);
  };
  $$('[role=tab]', d).forEach(b => b.onclick = () => abre(b.dataset.g));
  $('#fecha', d).onclick = () => d.close();
  d.onclose = () => d.remove();
  abre(temCurso ? 'curso' : 'geral');
  document.body.append(d);
  d.showModal();
}

// Primeira vez que a pessoa joga: pergunta só a faixa de idade.
export function perguntarIdade(u, cfg) {
  return new Promise(ok => {
    const d = document.createElement('dialog'), o = GERAIS[0];
    d.className = 'ajustes';
    d.innerHTML = `<form method="dialog"><h2>Quantos anos você tem?</h2><p>${esc(o.texto)} Dá para trocar depois em Configurações.</p><div class="pilha">${o.itens.map((i, k) => `<button class="btn claro" value="${k}">${esc(i.t)}</button>`).join('')}</div></form>`;
    d.onclose = async () => {
      d.remove();
      if (d.returnValue !== '') {
        cfg.geral.idade = o.itens[+d.returnValue].v;
        cfg.semIdade = false;
        aplicarTema(cfg.geral);
        await acao(null, () => salvarAjustes(u, 'geral', GERAIS, cfg.geral));
      }
      ok();
    };
    document.body.append(d);
    d.showModal();
  });
}
