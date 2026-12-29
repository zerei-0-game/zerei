import { $, esc, ler } from './base.js';

const tela = $('#tela'), limpa = t => (t || '').toUpperCase().replace(/[^A-Z2-9]/g, ''), codigo = limpa(new URLSearchParams(location.search).get('c'));
const busca = erro => {
  tela.innerHTML = `<h1>Conferir certificado</h1>${erro ? `<p class="erro-txt">${erro}</p>` : ''}<form class="pilha" id="f" style="max-width:460px"><label>Código do certificado<input id="c" required autocapitalize="characters" placeholder="ABCD-EFGH-JKLM" value="${esc(codigo)}"></label><div><button class="btn">Conferir</button></div></form>`;
  $('#f').onsubmit = e => { e.preventDefault(); location.search = '?c=' + limpa($('#c').value); };
};
if (codigo.length !== 12) busca(codigo && 'O código tem 12 letras e números.');
else try {
  const [c, s] = await Promise.all([ler('certificados', codigo), ler('config', 'site')]);
  if (!c) busca('Nenhum certificado com esse código.');
  else {
    // No papel vale o nome profissional do curso, quando existe.
    const nome = (await ler('cursos', c.curso).catch(() => null))?.pro?.titulo || c.titulo;
    const dito = codigo.match(/.{4}/g).join('-'), end = location.origin + location.pathname;
    document.title = 'Certificado de ' + c.nome;
    tela.innerHTML = `<div class="linha entre nao-imprime"><p><span class="selo on">Certificado válido</span></p><button class="btn" id="imp">Imprimir ou salvar em PDF</button></div>
    <article class="certificado"><header><b>Zerei</b><span>Certificado de conclusão</span></header>
      <div><p>Certificamos que</p><h1>${esc(c.nome)}</h1><p>zerou o curso livre <strong>${esc(nome)}</strong>${c.horas ? `, com carga horária de ${esc(c.horas)} horas` : ''}${c.nota != null ? ` e nota final ${esc(c.nota)} de 100` : ''}.</p></div>
      <footer><span>${c.emitidoEm.toDate().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}<br>${esc(s?.emissor || 'Zerei')}</span><span>Código ${dito}<br>Confira em ${esc(end)}</span></footer></article>`;
    $('#imp').onclick = () => print();
  }
} catch (e) { console.error(e); busca('Não deu para conferir agora. Tente de novo.'); }
