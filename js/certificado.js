import { $, esc, ler, usuario } from './base.js';

const q = new URLSearchParams(location.search), tela = $('#tela'), limpa = t => (t || '').toUpperCase().replace(/[^A-Z2-9]/g, ''), codigo = limpa(q.get('c')), modelo = q.get('modelo');
const busca = erro => {
  tela.innerHTML = `<h1>Conferir certificado</h1>${erro ? `<p class="erro-txt">${erro}</p>` : ''}<form class="pilha" id="f" style="max-width:460px"><label>Código do certificado<input id="c" required autocapitalize="characters" placeholder="ABCD-EFGH-JKLM" value="${esc(codigo)}"></label><div><button class="btn">Conferir</button></div></form>`;
  $('#f').onsubmit = e => { e.preventDefault(); location.search = '?c=' + limpa($('#c').value); };
};
function mostrar(c, curso, s) {
  // No papel vale o nome profissional do curso, quando existe.
  const nome = curso?.pro?.titulo || c.titulo, dito = modelo ? 'MODELO' : codigo.match(/.{4}/g).join('-'), dia = modelo ? new Date() : c.emitidoEm.toDate();
  document.title = 'Certificado de ' + c.nome;
  tela.innerHTML = `<div class="linha entre nao-imprime"><p><span class="selo ${modelo ? 'breve' : 'on'}">${modelo ? 'Modelo, sem validade' : 'Certificado válido'}</span></p><button class="btn" id="imp">Imprimir ou salvar em PDF</button></div>
    <article class="certificado"><header><b>Zerei</b><span>${modelo ? 'Modelo sem validade' : 'Certificado de conclusão'}</span></header>
      <div><p>Certificamos que</p><h1>${esc(c.nome)}</h1><p>${c.cpf ? `CPF ${esc(c.cpf)}, ` : ''}concluiu o curso livre <strong>${esc(nome)}</strong>${c.horas ? `, com carga horária de ${esc(c.horas)} horas` : ''}${c.nota != null ? ` e nota final ${esc(c.nota)} de 100` : ''}.</p>
      ${curso?.modulos?.length ? `<p class="grade"><b>Conteúdo:</b> ${esc(curso.modulos.map(m => m.tituloPro || m.titulo).join('; '))}.</p>` : ''}</div>
      <footer><span>${dia.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}<br>${esc(s?.emissor || 'Zerei')}</span><span>Código ${dito}<br>Confira em ${esc(location.origin + location.pathname)}</span></footer></article>`;
  $('#imp').onclick = () => print();
}
try {
  // O modelo mostra como o certificado do curso vai ficar, antes de a emissão ser ligada.
  if (modelo) {
    const u = await usuario, [c, s] = await Promise.all([ler('cursos', modelo).catch(() => null), ler('config', 'site')]);
    c && u ? mostrar({ nome: 'Nome Completo do Aluno', cpf: '***.000.000-**', titulo: c.titulo, horas: c.certificado?.horas, nota: 90 }, c, s) : busca('Entre na sua conta para ver o modelo.');
  } else if (codigo.length !== 12) busca(codigo && 'O código tem 12 letras e números.');
  else {
    const [c, s] = await Promise.all([ler('certificados', codigo), ler('config', 'site')]);
    if (!c) busca('Nenhum certificado com esse código.');
    else mostrar(c, await ler('cursos', c.curso).catch(() => null), s);
  }
} catch (e) { console.error(e); busca('Não deu para conferir agora. Tente de novo.'); }
