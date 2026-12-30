// Planos por quantidade de cursos. Cada vaga do plano é um curso para uma pessoa da família, em vagas/{pagador}_{n}.
import { $, $$, esc, reais, fb, db, lista, aviso, acao, perguntar } from './base.js';

const DIA = 864e5, TROCA = 30 * DIA, SETE = 7 * DIA;
const ditoDia = ms => new Date(ms).toLocaleDateString('pt-BR');
export const REEMBOLSO = 'Não gostou? Devolvemos o dinheiro se você pedir em até 7 dias.';
const REGRA_TROCA = 'Escolheu errado? Dá para trocar uma vez nos primeiros 7 dias. Depois, a troca abre a cada 30 dias.';
// Compras que ainda estão nos 7 dias, contados da liberação.
export function reembolsaveis(acesso) {
  const a = acesso.assinatura, l = Object.entries(acesso.cursos || {}).filter(([, x]) => x.origem === 'compra').map(([item, x]) => ({ item, desde: x.desde }));
  if (a?.plano && a.desde) l.push({ item: a.plano, desde: a.desde, plano: true });
  for (const [item, x] of Object.entries(acesso.pacotes || {})) l.push({ item, desde: x.desde, pacote: true });
  return l.map(x => ({ ...x, fim: x.desde.toMillis() + SETE })).filter(x => x.fim > Date.now());
}
const POR = { mensal: 'por mês', anual: 'por ano' };
export const planosAbertos = p => Object.entries(p?.itens || {}).map(([id, x]) => ({ id, ...x })).filter(x => x.ativo && x.preco > 0).sort((a, b) => a.preco - b.preco);
const oQueInclui = x => x.texto || (x.cursos ? `${x.cursos} ${x.cursos > 1 ? 'cursos' : 'curso'} à sua escolha${x.pessoas > 1 ? `, divididos entre até ${x.pessoas} pessoas. Cada uma usa a própria conta` : ', na sua conta'}.` : 'Todos os cursos do plano, para uma pessoa.');

export const VENDAS = 'As vendas ainda não abriram.';
export const cartaoPlano = (x, botao, selo = '') => `<div class="plano"><h3>${esc(x.nome)}</h3><b class="valor">${reais(x.preco)}</b><span>${POR[x.periodo]}</span><p>${esc(oQueInclui(x))}</p>${selo}${botao}</div>`;

export async function lerVagas(u) {
  const busca = k => lista(fb.query(fb.collection(db, 'vagas'), fb.where(k, '==', u.uid)));
  const [dou, tenho] = await Promise.all([busca('pagador'), busca('aluno')]);
  return { dou, tenho: tenho.filter(v => v.ate.toMillis() > Date.now()) };
}
// O passe diz às regras do Firestore qual vaga abre cada curso.
export async function guardarPasses(u, vagas) {
  if (!vagas.tenho.length) return;
  const passes = new Map((await lista(fb.collection(db, 'usuarios', u.uid, 'passes'))).map(p => [p.id, p.vaga]));
  // Com duas vagas para o mesmo curso, vale a que dura mais.
  const melhor = new Map([...vagas.tenho].sort((a, b) => a.ate - b.ate).map(v => [v.curso, v.id]));
  for (const [curso, vaga] of melhor) if (passes.get(curso) !== vaga) await fb.setDoc(fb.doc(db, 'usuarios', u.uid, 'passes', curso), { vaga });
}

// Quadro das vagas na aba Assinatura, para quem paga.
export function quadroVagas(u, assinatura, vagas, fam, cursos, recarrega) {
  const familia = assinatura.pessoas > 1, casa = [{ uid: u.uid, nome: 'Eu' }, ...(!familia ? [] : fam.filhos.filter(v => v.status === 'ativo').map(v => ({ uid: v.aluno, nome: v.nomeAluno })))];
  const jogos = cursos.filter(c => c.noPlano && c.status === 'publicado'), titulo = id => cursos.find(c => c.id === id)?.titulo || id;
  const porN = new Map(vagas.dou.map(v => [v.n, v])), quem = v => v.aluno === u.uid ? 'Você' : casa.find(p => p.uid === v.aluno)?.nome || v.nomeAluno;
  const form = (n, v) => `<form data-n="${n}" ${v ? 'hidden' : ''} class="pilha"><label ${familia ? '' : 'hidden'}>Quem vai fazer<select name="p">${casa.map(p => `<option value="${esc(p.uid)}" ${p.uid === v?.aluno ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></label><label>Curso<select name="c">${jogos.map(c => `<option value="${esc(c.id)}" ${c.id === v?.curso ? 'selected' : ''}>${esc(c.titulo)}</option>`).join('')}</select></label><button class="btn peq">Liberar</button></form>`;
  const cartao = n => {
    const v = porN.get(n), d = v?.desde.toMillis(), agora = Date.now(), arrepende = v && !v.trocou && agora < d + SETE, abre = arrepende || agora > d + TROCA;
    if (!v) return `<article class="caixa"><h3>Curso ${n}</h3>${jogos.length ? form(n) : '<p>Assim que um curso do plano estiver à venda, você escolhe aqui.</p>'}</article>`;
    return `<article class="caixa"><span class="selo on" style="justify-self:start">${esc(quem(v))}</span><h3>${esc(titulo(v.curso))}</h3>${abre ? '' : `<p class="fino">Dá para trocar a partir de ${ditoDia(d + TROCA)}.</p>`}${arrepende ? `<p class="fino">Você pode trocar uma vez até ${ditoDia(d + SETE)}.</p>` : ''}${!abre ? '' : `<button class="txt" style="justify-self:start" data-troca="${n}">${familia ? 'Trocar curso ou pessoa' : 'Trocar o curso'}</button>${form(n, v)}`}</article>`;
  };
  return {
    html: `<section class="pilha"><h2>${familia ? 'Quem faz cada curso' : 'Seus cursos do plano'}</h2>${familia ? '<p>Escolha uma pessoa e um curso em cada quadro. Duas pessoas podem fazer o mesmo curso, e cada uma tem o próprio progresso.</p>' : ''}<p>${REGRA_TROCA}</p><div class="vagas">${Array.from({ length: assinatura.vagas }, (_, i) => cartao(i + 1)).join('')}</div>${familia ? `<p>${casa.length > 1 ? 'Falta alguém?' : 'Quer liberar para outra pessoa?'} <a href="#familia">Ligue a conta dela em Família</a>.</p>` : ''}</section>`,
    liga: () => {
      $$('[data-troca]').forEach(b => b.onclick = () => { b.hidden = true; $(`form[data-n="${b.dataset.troca}"]`).hidden = false; });
      $$('.vagas form').forEach(f => f.onsubmit = e => { e.preventDefault(); acao(e.submitter, async () => {
        const n = +f.dataset.n, p = casa.find(x => x.uid === f.p.value), curso = f.c.value;
        if (vagas.dou.some(v => v.n <= assinatura.vagas && v.aluno === p.uid && v.curso === curso)) return aviso('Essa pessoa já tem esse curso no plano.', true);
        const eu = p.uid === u.uid, v = porN.get(n), arrepende = !!v && Date.now() < v.desde.toMillis() + TROCA;
        if (!await perguntar(`Liberar ${titulo(curso)}?`, `${eu ? 'O curso abre na sua conta.' : `O curso abre na conta de ${p.nome}.`} ${arrepende ? 'Esta é a sua troca dos primeiros 7 dias. A próxima abre em 30 dias.' : 'Dá para trocar uma vez nos primeiros 7 dias. Depois, a cada 30.'}`, 'Liberar')) return;
        await fb.setDoc(fb.doc(db, 'vagas', `${u.uid}_${n}`), { pagador: u.uid, nomePagador: (u.displayName || '').slice(0, 80), n, aluno: p.uid, nomeAluno: (eu ? u.displayName || '' : p.nome).slice(0, 80), curso, desde: fb.serverTimestamp(), ate: assinatura.ate, ...(arrepende ? { trocou: true } : {}) });
        aviso('Curso liberado.');
        await recarrega();
      }); });
    }
  };
}
