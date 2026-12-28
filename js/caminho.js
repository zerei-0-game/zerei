// Módulos como um caminho que vai abrindo: cada fase libera a próxima.
import { esc } from './base.js';
import { desenho } from './pixel.js';
import { abertos, proxima } from './progresso.js';

const X = [30, 52, 72, 50], ALTO = 150;
export const usaCaminho = geral => geral.modulos === 'caminho' || (geral.modulos === 'auto' && geral.idade !== 'adulto');

// livre: a pessoa tem o curso. tudo: admin que pediu para revisar com todas as fases abertas.
export function caminho(c, p, livre, tudo) {
  const ms = c.modulos || [], f = m => p?.modulos?.[m.id];
  const ab = abertos(c, p), atual = proxima(c, p, m => m.temConteudo && (livre || m.gratis));
  const x = i => X[i % X.length], fim = ms.length;
  let trilha = '';
  for (let i = 0; i < fim; i++) for (let k = 1; k < 7; k++) {
    const t = k / 7;
    trilha += `<i class="${f(ms[i])?.concluido ? 'on' : ''}" style="left:${(x(i) + (x(i + 1) - x(i)) * t).toFixed(1)}%;top:${Math.round((i + t) * ALTO + 84)}px"></i>`;
  }
  const no = (m, i) => {
    const g = f(m), feito = g?.concluido, aberto = m.temConteudo && (livre || m.gratis) && (ab[i] || tudo), testa = !aberto && livre && m.temConteudo && m.teste, entra = aberto || testa;
    const dito = !m.temConteudo ? 'Em produção' : feito ? `Zerado${g.nota != null ? `, nota ${g.nota}` : ''}` : g?.total ? `${g.feitas} de ${g.total} missões` : m === atual ? 'Comece aqui' : aberto ? 'Aberto' : testa ? 'Já sei: fazer o teste' : 'Fechado';
    const tag = entra ? `a href="#curso/${esc(c.id)}/${esc(m.id)}"` : `button type="button" data-fechado="${esc(!m.temConteudo ? 'Esta fase ainda está em produção.' : !livre ? 'Libere o curso para jogar esta fase.' : `Zere “${ms[i - 1]?.titulo}” para abrir esta fase.`)}"`;
    return `<li style="top:${i * ALTO}px" class="${x(i) > 51 ? 'esq' : ''}"><${tag} class="no ${feito ? 'feito' : aberto ? '' : 'fechado'}" style="left:${x(i)}%" aria-label="${esc(`Fase ${i + 1}, ${m.titulo}. ${dito}`)}">${m === atual ? `<span class="heroi-no">${desenho('bloco')}</span>` : ''}<b>${aberto ? i + 1 : desenho('cadeado')}</b>${g?.total && !feito ? `<u><i style="width:${Math.round(g.feitas / g.total * 100)}%"></i></u>` : ''}</${tag.split(' ')[0]}>
      <span class="rotulo" style="${x(i) > 51 ? `right:${100 - x(i)}%` : `left:${x(i)}%`}"><strong>${esc(m.titulo)}</strong><small>${dito}</small></span></li>`;
  };
  const tudoFeito = ms.length && ms.every(m => f(m)?.concluido);
  return `<div class="caminho" style="height:${(fim + 1) * ALTO}px"><div class="trilha" aria-hidden="true">${trilha}</div><ol>${ms.map(no).join('')}</ol><div class="chegada ${tudoFeito ? '' : 'fechado'}" style="left:${x(fim)}%;top:${fim * ALTO}px" role="img" aria-label="${tudoFeito ? 'Curso zerado' : 'Troféu no fim do caminho'}">${desenho('trofeu')}</div></div>`;
}
