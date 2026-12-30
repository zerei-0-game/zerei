import { $, $$, esc, quemVende, ler, cursosDaVitrine, lerEstilos, usuario, capa, preco, parcelas } from './base.js';
import { desenho } from './pixel.js';
import { pacotesAbertos, cartaoPacote } from './pacotes.js';
import { fase0 } from './fase0.js';
import { usarTema } from './ajustes.js';
import { planosAbertos, cartaoPlano, VENDAS, REEMBOLSO } from './plano.js';

fase0($('#fase'), $('#cena'));
$$('[data-d]').forEach(e => e.innerHTML = desenho(e.dataset.d));

$('#tema').onclick = () => { usarTema(document.documentElement.dataset.tema === 'pro' ? 'pixel' : 'pro'); location.reload(); };

usuario.then(u => {
  if (!u) return;
  $('#tema').hidden = true; // com conta, a escolha fica em Configurações
  $('#entrar').textContent = 'Minha área';
  $('#entrar').href = 'membros.html';
  for (const b of [$('#criar'), $('#criar2')]) { b.textContent = 'Ir para minha área'; b.href = 'membros.html'; }
});

ler('config', 'site').then(s => {
  if (s?.titulo) $('#titulo').textContent = s.titulo.replace(/\. /g, '.\n');
  if (s?.subtitulo) $('#subtitulo').textContent = s.subtitulo;
  if (s?.contato) { $('#contato').href = 'mailto:' + s.contato; $('#contato').hidden = false; }
  if (quemVende(s)) { $('#vendedor').textContent = 'Vendido por ' + quemVende(s) + '.'; $('#vendedor').hidden = false; }
}).catch(console.error);

usuario.then(u => u && lerEstilos(u).catch(console.error)).then(() => Promise.all([cursosDaVitrine(), ler('config', 'site').catch(() => null), ler('config', 'pacotes').catch(() => null)])).then(([cs, site, pac]) => {
  $('#lista').innerHTML = pacotesAbertos(pac, cs).map(x => cartaoPacote(x, cs, 'membros.html', 'Conhecer', site?.vendas ? '' : `<span class="fino">${VENDAS}</span>`)).join('') + cs.map(c => `<a class="curso" href="membros.html#curso/${esc(c.id)}">${capa(c)}
    <div class="corpo"><h3>${esc(c.titulo)}</h3><p>${esc(c.resumo)}</p>
    ${c.modulos?.length ? `<span class="fino">${c.modulos.length} módulos${c.modulos[0].gratis ? ', o primeiro é grátis' : ''}</span>` : ''}<div class="pe"><b class="valor">${esc(preco(c))}</b><span class="btn peq">${c.status === 'em_breve' ? 'Quero saber quando sair' : 'Conhecer'}</span></div>${c.status === 'em_breve' ? `<span class="fino">${VENDAS}</span>` : ''}${parcelas(c, site) ? `<span class="fino">No cartão, ${parcelas(c, site).replace('ou ', 'em ')}</span>` : ''}</div></a>`).join('')
    || '<p>Os primeiros cursos estão chegando.</p>';
}).catch(e => { console.error(e); $('#lista').innerHTML = '<p>Não deu para carregar os cursos. Atualize a página.</p>'; });

Promise.all([ler('config', 'planos'), ler('config', 'site')]).then(([p, s]) => {
  const html = planosAbertos(p).map(x => cartaoPlano(x, s?.vendas ? '<a class="btn" href="membros.html#assinatura">Assinar</a>' : '')).join('');
  $('#listaPlanos').innerHTML = html;
  $('#planos').hidden = !html;
  $('#devolve').textContent = REEMBOLSO;
  $('#fechado').hidden = !!s?.vendas;
  $('#fechado').textContent = VENDAS + ' Estes são os preços previstos. Com a conta grátis, você entra na lista de cada curso.';
}).catch(console.error);
