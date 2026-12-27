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
  const claro = cor === CORES.amarelo, t = claro ? '#2c1838' : '#fff', alvo = claro ? '#d81e5b' : '#ffcb2e';
  const nos = [[42, 138], [106, 96], [172, 126], [228, 70]];
  return `<div class="capa" style="background:${cor}"><svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <circle cx="262" cy="26" r="120" fill="${t}" fill-opacity=".09"/><circle cx="262" cy="26" r="74" fill="${t}" fill-opacity=".09"/>
    <path d="M${[...nos, [280, 88]].map(p => p.join(' ')).join('L')}" fill="none" stroke="${t}" stroke-width="7" stroke-dasharray="1 13" stroke-linecap="round"/>
    ${nos.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="17" fill="${i < 2 ? alvo : t}"/>${i < 2 ? `<path d="M${x - 7} ${y}l5 6 9-11" fill="none" stroke="${claro ? '#fff' : '#2c1838'}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` : ''}`).join('')}
    <path d="M280 92V34" stroke="${t}" stroke-width="6" stroke-linecap="round"/><path d="M280 34l-34 13 34 13z" fill="${alvo}" stroke="${alvo}" stroke-width="4" stroke-linejoin="round"/>
    </svg></div>`;
}
export function preco(c) {
  if (c.status === 'em_breve') return 'Em produção';
  return temPreco(c.preco) ? reais(c.preco) : 'Preço em definição';
}
