// Desenhos em pixel: uma letra por pixel, ponto é transparente. No visual profissional, quem desenha é pro.js.
import { desenhoPro, capaPro, cenaPro } from './pro.js';

const ehPro = () => document.documentElement.dataset.tema === 'pro';
const COR = { k: '#2c1838', w: '#ffffff', y: '#ffcb2e', o: '#e09f12', r: '#d81e5b', p: '#ff6f9c', b: '#1f5fbf', l: '#9fdcff', g: '#5fb548', v: '#38802c', d: '#b9b0c2', n: '#0b1a12', m: '#3dff8b', q: '#17452c' };
const ART = {
  bloco: '..kkkkkkkkkk..|.kyyyyyyyyyyk.|kywwyyyyyyyyok|kywyyyyyyyyyok|kyykkyyyykkyok|kyykwyyyykwyok|kyykkyyyykkyok|kyyyyyyyyyyyok|kyppykkkkyppok|kyyyyykkyyyyok|kyyyyyyyyyyook|.koooooooooook|..kkkkkkkkkkk.|...kk....kk...|..kkk...kkk...',
  cartucho: '..kkkkkkkkkk..|.kbbbbbbbbbbk.|.kbbbbbbbbbbk.|.kbbbbbbbbbbk.|.kbkkkkkkkkbk.|.kbkwwwwwwkbk.|.kbkwyyyywkbk.|.kbkwwwyywkbk.|.kbkwwyywwkbk.|.kbkwyywwwkbk.|.kbkwyyyywkbk.|.kbkkkkkkkkbk.|.kbbbbbbbbbbk.|..kkooooookk..|..kkkkkkkkkk..',
  trofeu: '..kkkkkkkkkk..|.kkyyyyyyyokk.|k.kywyyyyyok.k|k.kywyyyyyok.k|k.kywyyyyyok.k|.kkywyyyyyokk.|...kyyyyyok...|...kyyyyyok...|....kyyok.....|.....kyok.....|.....kyok.....|....kkkkkk....|...krrrrrrk...|...krrrrrrk...|...kkkkkkkk...',
  cadeado: '....kkkk....|...kddddk...|..kdkkkkdk..|..kdk..kdk..|..kdk..kdk..|.kkkkkkkkkk.|.kddddddddk.|.kdddkkdddk.|.kdddkkdddk.|.kddddddddk.|.kddddddddk.|.kkkkkkkkkk.',
  moeda: '.kkkk.|kyyyok|kywyok|kywyok|kyyyok|.kkkk.',
  planilha: 'kkkkkkkkkkkkkkkkkkkkkkkkk|kvvvvkggggggkggggggkggggk|kvvvvkggggggkggggggkggggk|kkkkkkkkkkkkkkkkkkkkkkkkk|kddddkwwwwwwkwwwwwwkwwwwk|kddddkwkkkkwkwwkkkwkwwwwk|kddddkwwwwwwkwwwwwwkwwwwk|kkkkkkkkkkkkkkkkkkkkkkkkk|kddddkwwwwwwkwwwwwwkwwwwk|kddddkwkkkwwkwwwkkwkwwwwk|kddddkwwwwwwkwwwwwwkwwwwk|kkkkkkkkkkkkkkkkkkkkkkkkk|kddddkwwwwwwkyyyyyykwwwwk|kddddkwkkkkwkykkkkykwwwwk|kddddkwwwwwwkyyyyyykwwwwk|kkkkkkkkkkkkkkkkkkkkkkkkk',
  terminal: 'kkkkkkkkkkkkkkkkkkkkkkkk|kddddddddddddddddddddddk|kdrdydgddddddddddddddddk|kkkkkkkkkkkkkkkkkkkkkkkk|knnnnnnnnnnnnnnnnnnnnnnk|knmnnnnnnnnnnnnnnnnnnnnk|knnmnnmmmnmmnnmmmmnnnnnk|knmnnnnnnnnnnnnnnnnnnnnk|knnnnnnnnnnnnnnnnnnnnnnk|knnnnqqqqnqqqnnnnnnnnnnk|knnnnqqnqqqqnqqnnnnnnnnk|knnnnnnnnnnnnnnnnnnnnnnk|knmnnnnnnnnnnnnnnnnnnnnk|knnmnnmmnnnnnnnnnnnnnnnk|knmnnnmmnnnnnnnnnnnnnnnk|knnnnnnnnnnnnnnnnnnnnnnk|kkkkkkkkkkkkkkkkkkkkkkkk',
  documento: 'kkkkkkkkkkkkkkk|kwwwwwwwwwwwwwkk|kwwwwwwwwwwwwwkdk|kwwwwwwwwwwwwwkddk|kwwwwwwwwwwwwwkkkkk|kwwwwwwwwwwwwwwwwwk|kwwbbbbbbbbbbbbbwwk|kwwbbbbbbbbbbbbbwwk|kwwwwwwwwwwwwwwwwwk|kwwyyyyyywwkkkkkwwk|kwwyyooyywwwwwwwwwk|kwwyoooyywwkkkkwwwk|kwwoooooowwwwwwwwwk|kwwoooooowwkkkkkwwk|kwwwwwwwwwwwwwwwwwk|kwwkkkkkkkkkkkkkwwk|kwwwwwwwwwwwwwwwwwk|kwwkkkkkkkkkkkwwwwk|kwwwwwwwwwwwwwwwwwk|kwwkkkkkkkkwwwwwwwk|kwwwwwwwwwwwwwwwwwk|kkkkkkkkkkkkkkkkkkk',
  slide: 'kkkkkkkkkkkkkkkkkkkkkkkkkkk|krrrrrrrrrrrrrrrrrrrrrrrrrk|krryrrryrrryrrryrrryrrryrrk|krprrdddddddddddddddddrrprk|krprrdkkkkkkkkkkkkkkkdrrprk|krprrdkwwwwwwwwwwwwwkdrrprk|krprrdkwkkkkkkkwwwwwkdrrprk|krprrdkwwwwwwwwwwggwkdrrprk|krprrdkwwwwwwwrrwggwkdrrprk|krprrdkwwwwyywrrwggwkdrrprk|krprrdkwbbwyywrrwggwkdrrprk|krprrdkwbbwyywrrwggwkdrrprk|krprrdkwwwwwwwwwwwwwkdrrprk|krprrdkkkkkkkkkkkkkkkdrrprk|krprrdddddddddddddddddrrprk|kyyyyyyyyyyyyyyyyyyyyyyyyyk|koooooooooooooooooooooooook|kkkkkkkkkkkkkkkkkkkkkkkkkkk',
  computador: '.kkkkkkkkkkkkkkkkkkkk.|.kwwwwwwwwwwwwwwwwwwk.|.kwkkkkkkkkkkkkkkkkwk.|.kwkbbbbbbyybbbbbbkwk.|.kwkbbbbbbyybbbbbbkwk.|.kwkbbbyyyyyyyybbbkwk.|.kwkbbbbyyyyyybbbbkwk.|.kwkbbbbyyyyyybbbbkwk.|.kwkbbbbyybbyybbbbkwk.|.kwkbbbbbbbbbbbbbbkwk.|.kwkkkkkkkkkkkkkkkkwk.|.kwwwwwwwwwwwwwwwwwwk.|.kwwwwwwwwwwwwwwwgwwk.|.kkkkkkkkkkkkkkkkkkkk.|........kkkkkk........|kkkkkkkkkkkkkkkkkkkkkk|kwkwkwkwkwkwkwkwkwkwwk|kwwkwkwkwkwkwkwkwkkwwk|kwwwwwkkkkkkkkkkwwwwwk|kkkkkkkkkkkkkkkkkkkkkk',
  bandeira: '..kk............|..kyk...........|..kkkkkkk.......|..kkrrrrrkkkk...|..kkrprrrrrrrkk.|..kkrpprrrrrrrrk|..kkrrrrrrrrrkk.|..kkrrrrrkkkk...|..kkkkkkk.......|..kk............|..kk............|..kk............|..kk............|.kkkk...........|kkkkkk..........'
};
const cada = (nome, f) => ART[nome].split('|').forEach((l, y) => [...l].forEach((p, x) => { if (p !== '.') f(p, x, y); }));

// Junta os pixels vizinhos da mesma cor para o SVG ficar pequeno.
function trilhas(nome, dx = 0, dy = 0) {
  return ART[nome].split('|').map((l, y) => { let h = ''; for (let x = 0; x < l.length;) { let n = 1; while (l[x + n] === l[x]) n++; if (l[x] !== '.') h += `<path fill="${COR[l[x]]}" d="M${x + dx} ${y + dy}h${n}v1h-${n}z"/>`; x += n; } return h; }).join('');
}
export const desenho = nome => { if (ehPro()) return desenhoPro(nome); const l = ART[nome].split('|'); return `<svg viewBox="0 0 ${Math.max(...l.map(x => x.length))} ${l.length}" shape-rendering="crispEdges" aria-hidden="true">${trilhas(nome)}</svg>`; };

export const CORES = { amarelo: '#ffcb2e', rosa: '#d81e5b', azul: '#1f5fbf', roxo: '#2c1838', preto: '#07120c' };
export const DESENHOS = { bandeira: 'Bandeira', planilha: 'Planilha', documento: 'Folha de texto', terminal: 'Terminal de código', slide: 'Slide no palco', computador: 'Computador' };
// Capa de curso sem imagem própria: 64 x 36 pixels, com o desenho no meio.
export function capaPixel(cor, tema) {
  if (ehPro()) return capaPro(cor, tema);
  const nome = DESENHOS[tema] ? tema : 'bandeira', fundo = CORES[cor] || CORES.azul, l = ART[nome].split('|');
  const x = Math.round((64 - Math.max(...l.map(t => t.length))) / 2), y = Math.round((36 - l.length) / 2), base = l.at(-1).replace(/\./g, '').length, hacker = tema === 'terminal';
  let atras = '';
  for (let i = 0; i < 46; i++) { const a = (i * 37 + 11) % 64, b = (i * 23 + 5) % 36; atras += hacker ? `<path fill="${i % 3 ? COR.q : COR.m}" fill-opacity="${i % 3 ? 1 : .55}" d="M${a} ${b}h1v${1 + i % 3}h-1z"/>` : `<path fill="${cor === 'amarelo' ? COR.o : '#fff'}" fill-opacity="${cor === 'amarelo' ? .6 : .16}" d="M${a} ${b}h${1 + i % 2}v1h-${1 + i % 2}z"/>`; }
  return `<div class="capa" style="background:${fundo}"><svg viewBox="0 0 64 36" preserveAspectRatio="xMidYMid slice" shape-rendering="crispEdges" aria-hidden="true">${atras}<path fill="#000" fill-opacity=".25" d="M${x + 2} ${y + l.length}h${base}v2h-${base}z"/>${trilhas(nome, x, y)}</svg></div>`;
}

// Cena com degraus até a bandeira. Devolve pula(n), que leva o bloco ao degrau n (0 a 3).
export function cena(cv, casa = 0) {
  if (ehPro()) return cenaPro(cv, casa);
  const g = cv.getContext('2d'), calmo = matchMedia('(prefers-reduced-motion:reduce)'), fundo = document.createElement('canvas'), f = fundo.getContext('2d');
  let W, H, salto = null, quadro = 0, chao = [];
  const R = (c, cor, x, y, w, h) => { c.fillStyle = cor; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const acaso = n => { const v = Math.sin(n * 127.1) * 43758.5; return v - Math.floor(v); };
  const pinta = (nome, x, y, pisca) => cada(nome, (p, i, j) => { if (pisca && j > 3 && j < 7 && 'kw'.includes(p) && i > 1 && i < 12) p = j === 5 ? 'k' : 'y'; g.fillStyle = COR[p]; g.fillRect(x + i, y + j, 1, 1); });
  function monta() {
    const L = cv.clientWidth, A = cv.clientHeight, q = L > 860 ? 4 : 3;
    if (!L || !A) return;
    W = fundo.width = cv.width = Math.ceil(L / q); H = fundo.height = cv.height = Math.ceil(A / q);
    const ceu = ['#2c1838', '#45204f', '#74285f', '#b03565', '#e85f62', '#ff9a56', '#ffcb6b'], ini = [0, H - 92, H - 78, H - 65, H - 53, H - 42, H - 32];
    ceu.forEach((c, i) => { R(f, c, 0, ini[i], W, H + 99); if (i) for (let x = 0; x < W; x += 2) R(f, c, x, ini[i] - 2, 1, 1); });
    if (H > 110) for (let i = 0; i < W / 16; i++) R(f, i % 4 ? '#b79ac6' : '#fff', acaso(i) * W, acaso(i + 99) * (W > 210 ? 22 : 14), 1, 1);
    const sx = W * .5, r = H > 60 ? 17 : 13; for (let y = -r; y < r; y++) { const m = Math.floor(Math.sqrt(r * r - y * y)); R(f, y > 2 && y % 4 === 0 ? '#ff9a56' : '#fff0b0', sx - m, H - (H > 60 ? 40 : 25) + y, m * 2, 1); }
    const morro = (cor, luz, base, alt, seg, s) => { for (let x = 0; x < W; x++) { const h = Math.round(base + alt * (Math.sin(x / seg + s) + .5 * Math.sin(x / seg * 2.3 + s * 3))); R(f, cor, x, H - h, 1, h); R(f, luz, x, H - h, 1, 1); } };
    morro('#a8436f', '#d8657a', H > 60 ? 27 : 18, 5, 23, 1); morro('#6b2b63', '#94406f', H > 60 ? 18 : 13, 4, 15, 4);
    const n = 4, larg = Math.min(W, 310), lg = Math.min(46, Math.floor(W / 4.6)), x0 = Math.floor((W - larg) / 2), passo = larg / n, sobe = H > 60 ? 5 : 2; chao = [];
    R(f, '#38802c', 0, H - 6, W, 6); R(f, '#5fb548', 0, H - 6, W, 2);
    for (let i = 0; i < n; i++) {
      const h = 9 + i * sobe, x = Math.floor(x0 + passo * i + (passo - lg) / 2), y = H - h; chao.push({ x: x + Math.floor(lg / 2) - 7, y });
      R(f, '#2c1838', x - 1, y - 1, lg + 2, h + 1); R(f, '#8a5a2b', x, y, lg, h); R(f, '#5fb548', x, y, lg, 4); R(f, '#a5e58c', x, y, lg, 1);
      for (let k = 0; k < lg; k += 4) R(f, '#5fb548', x + k, y + 4, 2, 1);
      for (let k = 0; k < h * 1.2; k++) R(f, k % 2 ? '#6b4320' : '#a8733c', x + 1 + acaso(k + i * 40) * (lg - 4), y + 7 + acaso(k + i * 40 + 7) * h, 2, 1);
      R(f, '#6b4320', x + lg - 2, y + 4, 2, h);
    }
    pintaTudo();
  }
  function pintaTudo() {
    if (!chao.length) return;
    g.clearRect(0, 0, W, H); g.drawImage(fundo, 0, 0);
    const sobe = calmo.matches || quadro % 8 < 4 ? 0 : 1, b = chao[3], mx = b.x + 17, alto = H > 60 ? 27 : 22;
    for (let i = 1; i < 3; i++) if (casa < i) pinta('moeda', chao[i].x + 4, chao[i].y - 12 - sobe);
    R(g, COR.k, mx, b.y - alto, 2, alto); R(g, COR.y, mx - 1, b.y - alto - 2, 4, 3);
    const cor = casa > 2 && !salto ? COR.g : COR.r; for (let i = 0; i < 12; i++) R(g, cor, mx - 1 - i, b.y - alto + 2 + Math.floor(i / 3) + (sobe && i > 5 ? 1 : 0), 1, 9 - 2 * Math.floor(i / 3));
    let { x, y } = chao[casa];
    if (salto) { const a = chao[salto.de], t = salto.t; x = Math.round(a.x + (x - a.x) * t); y = Math.round(a.y + (y - a.y) * t - Math.sin(Math.PI * t) * 20); }
    if (casa === 3 && !salto) x -= 6;
    pinta('bloco', x, y - 15, quadro % 26 === 0 && !salto && !calmo.matches && quadro > 0);
  }
  const relogio = setInterval(() => {
    if (!cv.isConnected) { clearInterval(relogio); obs.disconnect(); return; }
    if (calmo.matches || document.hidden || cv.getBoundingClientRect().bottom < 0) return;
    quadro++; if (!salto) pintaTudo();
  }, 125);
  const obs = new ResizeObserver(monta); obs.observe(cv);
  return para => {
    const de = casa; casa = Math.max(0, Math.min(3, para));
    if (calmo.matches || casa <= de) { salto = null; return pintaTudo(); }
    const t0 = performance.now(), anda = t => { const k = Math.min(1, (t - t0) / 620); salto = k < 1 ? { de, t: Math.max(0, k) } : null; pintaTudo(); if (salto) requestAnimationFrame(anda); };
    requestAnimationFrame(anda);
  };
}
