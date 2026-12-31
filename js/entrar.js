import { $, fb, auth, usuario, aviso, acao } from './base.js';
import { medir } from './medicao.js';

const q = new URLSearchParams(location.search);
// Só volta para páginas do próprio site.
const destino = /^membros(\.html)?(\?[\w%&=.:\/~+-]*)?(#[\w\/-]*)?$/.test(q.get('depois') || '') ? q.get('depois') : 'membros';
const ir = () => location.replace(destino);
let novo = q.has('novo');

function pinta() {
  $('#tit').textContent = novo ? 'Criar conta' : 'Entrar';
  $('#enviar').textContent = novo ? 'Criar conta' : 'Entrar';
  $('#troca').textContent = novo ? 'Já tenho conta' : 'Ainda não tenho conta';
  $('#lnome').hidden = $('#esqueci').hidden = false;
  $('#lnome').hidden = !novo;
  $('#nome').required = novo;
  $('#esqueci').hidden = novo;
  $('#senha').autocomplete = novo ? 'new-password' : 'current-password';
}
pinta();
usuario.then(u => u && ir());
$('#troca').onclick = () => { novo = !novo; pinta(); };
$('#olho').onclick = () => {
  const ver = $('#senha').type === 'password';
  $('#senha').type = ver ? 'text' : 'password';
  $('#olho').setAttribute('aria-pressed', ver);
  $('#olho').setAttribute('aria-label', ver ? 'Esconder senha' : 'Mostrar senha');
};
// Adianta o que demora enquanto a pessoa ainda lê a tela: a ligação com o Google (sem isso, a janela só abre
// depois de baixar tudo no clique) e os arquivos da área do aluno. Se falhar, o clique faz do jeito normal.
auth.authStateReady().then(() => auth._popupRedirectResolver?._initialize(auth)).catch(() => {});
fetch('membros').then(r => r.text()).then(t => new DOMParser().parseFromString(t, 'text/html').querySelectorAll('link[rel=modulepreload]').forEach(l => {
  if (!document.querySelector(`link[href="${l.getAttribute('href')}"]`)) document.head.append(document.importNode(l));
})).catch(() => {});
$('#google').onclick = e => { const b = e.currentTarget, dito = $('#gdito'), antes = dito.textContent; acao(b, async () => {
  dito.textContent = 'Abrindo o Google…';
  try {
    const { user } = await fb.signInWithPopup(auth, new fb.GoogleAuthProvider());
    dito.textContent = 'Entrando…';
    if (user.metadata.creationTime === user.metadata.lastSignInTime) await medir('CompleteRegistration');
    ir();
    await new Promise(() => {}); // a página está mudando: o botão fica travado, com o aviso
  } finally { dito.textContent = antes; }
}); };
$('#form').onsubmit = e => {
  e.preventDefault();
  acao($('#enviar'), async () => {
    const m = $('#email').value.trim(), s = $('#senha').value;
    if (novo) {
      const c = await fb.createUserWithEmailAndPassword(auth, m, s);
      await fb.updateProfile(c.user, { displayName: $('#nome').value.trim() });
      await medir('CompleteRegistration');
    } else await fb.signInWithEmailAndPassword(auth, m, s);
    ir();
  });
};
$('#esqueci').onclick = e => {
  const m = $('#email').value.trim();
  if (!m) { $('#email').focus(); return aviso('Escreva seu e-mail primeiro.', true); }
  acao(e.currentTarget, async () => {
    await fb.sendPasswordResetEmail(auth, m);
    aviso('Se existir uma conta com esse e-mail, a mensagem para trocar a senha chega em instantes.');
  });
};
