import { $, fb, auth, usuario, aviso, acao } from './base.js';

const q = new URLSearchParams(location.search);
// Só volta para páginas do próprio site.
const destino = /^(membros|admin)\.html(\?[\w%&=.:\/~+-]*)?(#[\w\/-]*)?$/.test(q.get('depois') || '') ? q.get('depois') : 'membros.html';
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
$('#google').onclick = e => acao(e.currentTarget, async () => {
  await fb.signInWithPopup(auth, new fb.GoogleAuthProvider());
  ir();
});
$('#form').onsubmit = e => {
  e.preventDefault();
  acao($('#enviar'), async () => {
    const m = $('#email').value.trim(), s = $('#senha').value;
    if (novo) {
      const c = await fb.createUserWithEmailAndPassword(auth, m, s);
      await fb.updateProfile(c.user, { displayName: $('#nome').value.trim() });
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
