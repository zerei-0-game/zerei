// Pacotes: vários cursos numa compra só, em config/pacotes.itens. Quem compra fica com os cursos para sempre.
import { esc, reais, temPreco, capa } from './base.js';

export const cursosDoPacote = (x, cursos) => (x.cursos || []).map(id => cursos.find(c => c.id === id)).filter(Boolean);
// Só aparece completo: se um curso sair da vitrine, o pacote some junto.
export const pacotesAbertos = (p, cursos) => Object.entries(p?.itens || {}).map(([id, x]) => ({ id, ...x }))
  .filter(x => x.ativo && temPreco(x.preco) && x.cursos?.length > 1 && cursosDoPacote(x, cursos).length === x.cursos.length).sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99));
// A comparação usa os preços de hoje de cada curso, e só aparece quando há mesmo diferença.
export function economia(x, cursos) {
  const l = cursosDoPacote(x, cursos), soma = l.reduce((s, c) => s + (temPreco(c.preco) ? c.preco : NaN), 0);
  return soma > x.preco ? { soma, poupa: soma - x.preco } : null;
}
export const ditoEconomia = (x, cursos) => { const e = economia(x, cursos); return e ? `Separados, ${reais(e.soma)}. Você economiza ${reais(e.poupa)}.` : ''; };
export const capasDoPacote = (x, cursos) => `<div class="mosaico">${cursosDoPacote(x, cursos).slice(0, 4).map(capa).join('')}</div>`;
export const cartaoPacote = (x, cursos, base = '', verbo = 'Conhecer', extra = '') => `<a class="curso" href="${base}#pacote/${esc(x.id)}">${capasDoPacote(x, cursos)}<div class="corpo"><h3>${esc(x.nome)}</h3><p>${esc(cursosDoPacote(x, cursos).map(c => c.titulo).join(', '))}.</p>
  <span class="fino">${esc(ditoEconomia(x, cursos))}</span><div class="pe"><b class="valor">${esc(reais(x.preco))}</b><span class="btn peq">${verbo}</span></div>${extra}</div></a>`;
