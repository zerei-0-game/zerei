import * as fb from './firebase.js';
import { firebaseConfig } from './config.js';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const app = fb.initializeApp(local ? { apiKey: 'demo', projectId: 'demo-zerei', authDomain: 'localhost' } : firebaseConfig);
export const auth = fb.getAuth(app);
export const db = fb.getFirestore(app);
auth.languageCode = 'pt-BR';
if (local) {
  fb.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  fb.connectFirestoreEmulator(db, '127.0.0.1', 8080);
}
export { fb };

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
export const reais = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const temPreco = n => typeof n === 'number' && n > 0;
export const data = t => t ? t.toDate().toLocaleDateString('pt-BR') : '';
export const linkSeguro = u => /^https:\/\//i.test(u || '') ? u : '';

export const ler = async (...p) => {
  const s = await fb.getDoc(fb.doc(db, ...p));
  return s.exists() ? { id: s.id, ...s.data() } : null;
};
export const lista = async q => (await fb.getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }));
export const cursosDaVitrine = async () =>
  (await lista(fb.query(fb.collection(db, 'cursos'), fb.where('status', 'in', ['em_breve', 'publicado']))))
    .sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99));

export const usuario = new Promise(ok => { const p = fb.onAuthStateChanged(auth, u => { p(); ok(u); }); });
export const ehAdmin = async u => !!u && !!(await ler('admins', u.uid));

let sumir;
export function aviso(texto, erro) {
  let el = $('#aviso');
  if (!el) {
    el = document.createElement('div');
    el.id = 'aviso';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = texto;
  el.className = erro ? 'on erro' : 'on';
  clearTimeout(sumir);
  sumir = setTimeout(() => el.className = '', 5000);
}

const ERROS = {
  'auth/invalid-credential': 'E-mail ou senha não conferem.',
  'auth/invalid-email': 'Esse e-mail não parece certo.',
  'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Tente entrar.',
  'auth/weak-password': 'A senha precisa de pelo menos 6 caracteres.',
  'auth/too-many-requests': 'Muitas tentativas seguidas. Espere uns minutos e tente de novo.',
  'auth/network-request-failed': 'Sem conexão com a internet.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere e tente de novo.',
  'permission-denied': 'Sua conta não tem permissão para isso.',
  'unavailable': 'Sem conexão com a internet.'
};
export const erroEmPortugues = e => ERROS[e.code] || 'Algo deu errado. Tente de novo.';

// Trava o botão enquanto a ação roda e mostra o erro em português, se houver.
export async function acao(botao, fn) {
  if (botao) botao.disabled = true;
  try { return await fn(); }
  catch (e) {
    if (['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) return;
    console.error(e);
    aviso(erroEmPortugues(e), true);
  } finally { if (botao) botao.disabled = false; }
}

export function perguntar(titulo, texto, sim) {
  return new Promise(ok => {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog"><h2>${esc(titulo)}</h2><p>${esc(texto)}</p>
      <div class="acoes"><button class="btn claro" value="nao">Voltar</button><button class="btn" value="sim">${esc(sim)}</button></div></form>`;
    d.onclose = () => { ok(d.returnValue === 'sim'); d.remove(); };
    document.body.append(d);
    d.showModal();
  });
}

export async function pedir(u, tipo, item) {
  const ref = fb.doc(db, 'pedidos', `${u.uid}_${tipo}_${item}`);
  const atual = await fb.getDocs(fb.query(fb.collection(db, 'pedidos'), fb.where('uid', '==', u.uid)));
  if (atual.docs.some(d => d.id === ref.id && d.data().status === 'novo')) return false;
  await fb.setDoc(ref, { uid: u.uid, email: u.email, tipo, item, status: 'novo', criadoEm: fb.serverTimestamp() });
  return true;
}

export const CORES = { amarelo: '#ffcb2e', rosa: '#d81e5b', azul: '#1f5fbf', roxo: '#2c1838' };
export function capa(c) {
  const cor = CORES[c.cor] || CORES.azul;
  if (/^data:image\/(webp|jpeg|png);base64,/.test(c.capa || '')) return `<div class="capa"><img src="${esc(c.capa)}" alt=""></div>`;
  const claro = cor === CORES.amarelo, t = claro ? '#2c1838' : '#fff';
  const alt = [96, 64, 118, 82, 138];
  return `<div class="capa" style="background:${cor}"><svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g fill="none" stroke="${t}" stroke-opacity=".22" stroke-width="2"><path d="M0 36H320M0 72H320M0 108H320M0 144H320M64 0V180M128 0V180M192 0V180M256 0V180"/></g>
    ${alt.map((h, i) => `<rect x="${i * 64 + 8}" y="${180 - h}" width="48" height="${h}" rx="6" fill="${i === 4 ? '#ffcb2e' : t}" ${i === 4 && claro ? 'style="fill:#d81e5b"' : ''} fill-opacity="${i === 4 ? 1 : .9 - i * .06}"/>`).join('')}
    </svg></div>`;
}
export function preco(c) {
  if (c.status === 'em_breve') return 'Em produção';
  return temPreco(c.preco) ? reais(c.preco) : 'Preço em definição';
}
