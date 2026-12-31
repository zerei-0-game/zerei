// Página de chegada dos anúncios: /comecar?curso=excel ou ?curso=python. Tudo vem do cadastro do curso no admin.
import { $, esc, quemVende, ler, cursosDaVitrine, usuario, preco, parcelas } from './base.js';
import { REEMBOLSO } from './plano.js';
import { faltaResponder, responder, medir } from './medicao.js';

const pedido = (new URLSearchParams(location.search).get('curso') || 'excel').toLowerCase();
$('#devolve').textContent = REEMBOLSO;
Promise.all([cursosDaVitrine(), ler('config', 'site').catch(() => null)]).then(([cs, site]) => {
  const c = cs.find(x => x.id === pedido || x.id.split('-')[0] === pedido) || cs[0];
  if (site?.contato) { $('#contato').href = 'mailto:' + site.contato; $('#contato').hidden = false; }
  if (quemVende(site)) { $('#vendedor').textContent = 'Vendido por ' + quemVende(site) + '.'; $('#vendedor').hidden = false; }
  if (!c) return;
  document.title = c.titulo + ' | Zerei';
  $('#titulo').textContent = c.titulo;
  $('#resumo').textContent = c.resumo;
  $('#descricao').textContent = c.descricao;
  $('#preco').textContent = preco(c);
  $('#parcela').textContent = parcelas(c, site);
  $('#modulos').innerHTML = (c.modulos || []).map((m, i) => `<li>${esc(m.titulo)}${i === 0 && m.gratis ? ' <b>(grátis)</b>' : ''}</li>`).join('');
  if (!c.modulos?.[0]?.gratis) $('#ir').textContent = 'Conhecer o curso';
  const curso = 'membros#curso/' + c.id;
  $('#ir').href = 'entrar?novo=1&depois=' + encodeURIComponent(curso);
  usuario.then(u => { if (u) $('#ir').href = curso; });
}).catch(e => { console.error(e); $('#resumo').textContent = 'Não deu para carregar o curso. Atualize a página.'; });

$('#medicao').hidden = !faltaResponder();
for (const [b, sim] of [['#msim', true], ['#mnao', false]]) $(b).onclick = () => { responder(sim); $('#medicao').hidden = true; medir('PageView'); };
medir('PageView');
