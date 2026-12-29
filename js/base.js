import * as fb from './firebase.js';
import { firebaseConfig } from './config.js';
import { capaPixel } from './pixel.js';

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
// Cada curso tem o nome do jogo e, em c.pro, o da versão profissional (nome, frase e descrição); o módulo tem m.tituloPro.
// A versão é a escolhida para o curso (opção "estilo"); no automático, segue o visual do site.
let estilos = {};
export const lerEstilos = async u => { estilos = Object.fromEntries((await lista(fb.collection(db, 'usuarios', u.uid, 'ajustes'))).map(d => [d.id, d.valores?.estilo])); };
export const guardarEstilo = (id, v) => { estilos[id] = v; };
export const estiloDe = id => ['pro', 'pixel'].includes(estilos[id]) ? estilos[id] : document.documentElement.dataset.tema === 'pro' ? 'pro' : 'pixel';
export function vestir(c) {
  if (!c || estiloDe(c.id) !== 'pro') return c;
  const p = c.pro || {};
  return { ...c, oficial: c.titulo, titulo: p.titulo || c.titulo, resumo: p.resumo || c.resumo, descricao: p.descricao || c.descricao, modulos: (c.modulos || []).map(m => m.tituloPro ? { ...m, titulo: m.tituloPro } : m) };
}
export const lerCurso = async id => vestir(await ler('cursos', id));
export const cursosDaVitrine = async () =>
  (await lista(fb.query(fb.collection(db, 'cursos'), fb.where('status', 'in', ['em_breve', 'publicado']))))
    .sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99)).map(vestir);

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

export const quemVende = s => s?.vendedor ? [s.vendedor, s.documento, s.endereco].filter(Boolean).join(', ') : '';
export function perguntar(titulo, texto, sim, termos) {
  return new Promise(ok => {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog"><h2>${esc(titulo)}</h2><p>${esc(texto)}</p>${termos ? '<p class="fino">Ao continuar, você aceita os <a href="termos.html" target="_blank">termos de compra</a>. Quem tem menos de 18 anos precisa que o responsável faça a compra.</p>' : ''}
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

export function capa(c) {
  if (/^data:image\/(webp|jpeg|png);base64,/.test(c.capa || '')) return `<div class="capa"><img src="${esc(c.capa)}" alt=""></div>`;
  return capaPixel(c.cor, c.desenho);
}
// Parcelamento do curso avulso. Só aparece com as vendas abertas; o número de parcelas fica em admin > Site e planos.
export const parcelas = (c, site) => site?.vendas && site.semJuros > 1 && c.status === 'publicado' && temPreco(c.preco)
  ? `ou ${site.semJuros}x de ${reais(Math.ceil(c.preco * 100 / site.semJuros) / 100)} sem juros. De ${site.semJuros + 1}x em diante, com juros.` : '';
export function preco(c) {
  return temPreco(c.preco) ? reais(c.preco) : c.status === 'em_breve' ? 'Em produção' : 'Preço em definição';
}
