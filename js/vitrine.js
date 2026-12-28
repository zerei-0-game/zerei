import { $, $$, esc, reais, ler, cursosDaVitrine, usuario, capa, preco, temPreco } from './base.js';
import { desenho } from './pixel.js';
import { fase0 } from './fase0.js';

fase0($('#fase'), $('#cena'));
$$('[data-d]').forEach(e => e.innerHTML = desenho(e.dataset.d));

usuario.then(u => {
  if (!u) return;
  $('#entrar').textContent = 'Minha área';
  $('#entrar').href = 'membros.html';
  for (const b of [$('#criar'), $('#criar2')]) { b.textContent = 'Ir para minha área'; b.href = 'membros.html'; }
});

ler('config', 'site').then(s => {
  if (s?.titulo) $('#titulo').textContent = s.titulo.replace(/\. /g, '.\n');
  if (s?.subtitulo) $('#subtitulo').textContent = s.subtitulo;
  if (s?.contato) { $('#contato').href = 'mailto:' + s.contato; $('#contato').hidden = false; }
}).catch(console.error);

cursosDaVitrine().then(cs => {
  $('#lista').innerHTML = cs.map(c => `<a class="curso" href="membros.html#curso/${esc(c.id)}">${capa(c)}
    <div class="corpo"><h3>${esc(c.titulo)}</h3><p>${esc(c.resumo)}</p>
    ${c.modulos?.length ? `<span class="fino">${c.modulos.length} módulos</span>` : ''}<div class="pe"><b class="valor">${esc(preco(c))}</b><span class="btn peq">${c.status === 'em_breve' ? 'Quero saber quando sair' : 'Conhecer'}</span></div></div></a>`).join('')
    || '<p>Os primeiros cursos estão chegando.</p>';
}).catch(e => { console.error(e); $('#lista').innerHTML = '<p>Não deu para carregar os cursos. Atualize a página.</p>'; });

ler('config', 'planos').then(p => {
  const html = [['mensal', 'Mensal', 'por mês'], ['anual', 'Anual', 'por ano']].filter(([k]) => p?.[k]?.ativo && temPreco(p[k].preco))
    .map(([k, n, per]) => `<div class="plano"><h3>${n}</h3><b class="valor">${reais(p[k].preco)}</b><span>${per}</span><p>${esc(p[k].texto || 'Todos os cursos do plano liberados enquanto a assinatura estiver ativa.')}</p><a class="btn" href="membros.html#assinatura">Assinar</a></div>`).join('');
  $('#listaPlanos').innerHTML = html;
  $('#planos').hidden = !html;
}).catch(console.error);
