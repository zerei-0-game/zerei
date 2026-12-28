import { $, usuario, ehAdmin } from './base.js';

const u = await usuario;
if (await ehAdmin(u).catch(() => false)) {
  document.title = 'Painel da Zerei';
  $('.topo > div').insertAdjacentHTML('beforeend', `<nav class="abas" id="abas"><a href="#cursos">Cursos</a><a href="#alunos">Alunos</a><a href="#pedidos">Pedidos</a><a href="#site">Site e planos</a></nav>
  <nav><a href="membros.html">Ver como aluno</a></nav>`);
  await import('./admin.js');
} else {
  // A mesma tela de 404.html. É só discrição: quem protege os dados são as regras do banco.
  document.title = 'Página não encontrada';
  $('#tela').innerHTML = '<div class="painel"><h1>Página não encontrada</h1><p>O endereço pode ter mudado ou estar errado.</p><a class="btn" style="justify-self:start" href="./">Ir para o início</a></div>';
}
