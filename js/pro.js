// Desenhos do visual profissional: a mesma jornada, numa trilha de montanha.
const traco = (d, cor = 'currentColor') => `<svg viewBox="0 0 24 24" fill="none" stroke="${cor}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONES = {
  cartucho: '<path d="M4 5.500A2.500 2.500 0 0 1 6.500 3H20v15H6.500A2.500 2.500 0 0 0 4 20.500z"/><path d="M4 20.500A2.500 2.500 0 0 0 6.500 21H20v-3M8.500 7.500H15M8.500 11H13"/>',
  bloco: '<path d="M4 20l5-6 4 3 7-10"/><circle cx="20" cy="5" r="1.800"/><circle cx="9" cy="14" r="1.200"/>',
  trofeu: '<path d="M6 21V4M6 4.500c4-2.500 7 2 12 0v8c-5 2-8-2.500-12 0"/>',
  cadeado: '<rect x="5" y="10.500" width="14" height="10" rx="2"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3"/>'
};
export const desenhoPro = nome => traco(ICONES[nome] || ICONES.bloco);

const FUNDO = { amarelo: ['#e8b93c', '#c78f1c'], rosa: ['#a92a57', '#741738'], azul: ['#2a6190', '#173e61'], roxo: ['#4b2f66', '#2a1a3d'], preto: ['#24313d', '#121a22'] };
const texto = (x, y, t, cor, extra = '') => `<text x="${x}" y="${y}" fill="${cor}" ${extra}>${t}</text>`;
const CAPA = {
  planilha() {
    const col = [0, 46, 216, 306, 420], L = [['Produto', 'Qtd', 'Total'], ['Balão', '12', '102,00'], ['Vela', '30', '60,00'], ['Copo', '25', '160,00'], ['Prato', '20', '158,00'], ['Chapéu', '40', '60,00']];
    let s = '<path fill="#000" fill-opacity=".22" d="M122 74h436v300H122z"/><path fill="#fff" d="M110 58h436v310H110z"/><path fill="#1c7a45" d="M110 58h436v34H110z"/>' + texto(126, 81, 'Vendas', '#fff', 'font-weight="600" font-size="17"');
    s += '<path fill="#edf0ee" d="M110 92h436v26H110zM110 118h46v250h-46z"/><path fill="#ffe2a0" d="M156 118h390v42H156z"/>' + ['A', 'B', 'C'].map((t, i) => texto(110 + (col[i + 1] + col[i + 2]) / 2, 111, t, '#55605a', 'text-anchor="middle" font-size="15"')).join('');
    L.forEach((l, i) => { const y = 145 + i * 42; s += texto(133, y, i + 1, '#55605a', 'text-anchor="middle" font-size="15"') + texto(170, y, l[0], '#1b2420', `font-size="18" ${i ? '' : 'font-weight="600"'}`) + texto(402, y, l[1], '#1b2420', `text-anchor="end" font-size="18" ${i ? '' : 'font-weight="600"'}`) + texto(532, y, l[2], '#1b2420', `text-anchor="end" font-size="18" ${i ? '' : 'font-weight="600"'}`); });
    s += '<path stroke="#d5dbd8" fill="none" d="M156 92v276M326 92v276M416 92v276' + L.map((_, i) => `M110 ${118 + i * 42}h436`).join('') + '"/><path fill="none" stroke="#1c7a45" stroke-width="3" d="M416 160h130v42H416z"/><path fill="#1c7a45" d="M541 197h9v9h-9z"/>';
    return s;
  },
  terminal() {
    const C = { k: '#ff9d5c', s: '#8fd694', n: '#e7ecf0', f: '#7cc4ff', c: '#8795a3' }, L = [[['k', 'def '], ['f', 'proteger'], ['n', '(senha):']], [['n', '    erros = '], ['f', '0']], [['k', '    while '], ['n', 'erros &lt; '], ['f', '3'], ['n', ':']], [['n', '        teste = '], ['f', 'input'], ['n', '('], ['s', '"Senha: "'], ['n', ')']], [['k', '        if '], ['n', 'teste == senha:']], [['k', '            return '], ['f', 'True']], [['n', '        erros += '], ['f', '1']]];
    return '<path fill="#000" fill-opacity=".3" d="M112 74h452v300H112z"/><path fill="#0f161d" d="M100 58h452v310H100z"/><path fill="#2c3945" d="M100 58h452v34H100z"/>' + texto(116, 81, 'cofre.py', '#e7ecf0', 'font-size="16"')
      + L.map((l, i) => texto(120, 134 + i * 34, i + 1, C.c, 'font-size="18" font-family="\'IBM Plex Mono\',Consolas,monospace"') + `<text x="154" y="${134 + i * 34}" xml:space="preserve" font-size="18" font-family="'IBM Plex Mono',Consolas,monospace">${l.map(([c, t]) => `<tspan fill="${C[c]}">${t}</tspan>`).join('')}</text>`).join('');
  },
  documento() {
    const linhas = (x, y, l) => l.map((w, i) => `M${x} ${y + i * 20}h${w}`).join('');
    return '<path fill="#000" fill-opacity=".25" d="M182 46h300v330H182z"/><path fill="#fff" d="M170 30h252l48 48v290H170z"/><path fill="#ccd8e4" d="M422 30v48h48z"/>'
      + texto(198, 92, 'A Última Edição', '#1b2a3a', 'font-weight="600" font-size="27"') + '<path fill="#2a6190" d="M198 106h244v4H198z"/><path fill="#dbe7f2" d="M198 128h112v84H198z"/><path fill="#2a6190" fill-opacity=".55" d="M198 212l34-44 26 28 18-18 34 34z"/><circle cx="286" cy="150" r="9" fill="#e8b93c"/>'
      + `<path stroke="#9aa7b4" stroke-width="5" stroke-linecap="round" d="${linhas(330, 134, [110, 104, 110, 92, 60])}${linhas(200, 240, [240, 228, 240, 216, 236, 130])}"/>`;
  },
  slide: () => '<path fill="#000" fill-opacity=".25" d="M112 62h440v262H112z"/><path fill="#fff" d="M100 48h440v262H100z"/>' + texto(130, 100, 'Resultados do ano', '#1b2a3a', 'font-weight="600" font-size="28"')
    + '<path fill="#2a6190" d="M130 116h90v5h-90z"/><path stroke="#9aa7b4" stroke-width="6" stroke-linecap="round" d="M134 160h130M134 186h112M134 212h124M134 238h80"/><path fill="#2a6190" d="M320 226h36v54h-36z"/><path fill="#5b93c4" d="M368 200h36v80h-36z"/><path fill="#e8b93c" d="M416 172h36v108h-36z"/><path fill="#c2492f" d="M464 136h36v144h-36z"/><path fill="#1b2a3a" d="M308 280h204v3H308z"/>',
  computador: () => '<path fill="#000" fill-opacity=".25" d="M152 58h360v230H152z"/><path fill="#1b2a3a" d="M140 44h360v230H140z"/><path fill="#dbe7f2" d="M152 56h336v206H152z"/><path fill="#fff" d="M196 86h200v130H196z"/><path fill="#2a6190" d="M196 86h200v24H196z"/><path stroke="#9aa7b4" stroke-width="6" stroke-linecap="round" d="M214 134h120M214 158h150M214 182h90"/><path fill="#1b2a3a" d="M152 242h336v20H152zM290 274h60v34h-60zM240 308h160v12H240z"/><path fill="#e8b93c" d="M162 246h12v12h-12z"/><path fill="#5b93c4" d="M182 246h12v12h-12zM202 246h12v12h-12z"/><path fill="#fff" stroke="#1b2a3a" stroke-width="3" d="M382 176l0 46 11-10 8 18 9-4-8-18h15z"/>',
  bandeira: () => '<path fill="#fff" fill-opacity=".12" d="M0 250C90 190 160 220 250 160s190 10 390-70v270H0z"/><path fill="#fff" fill-opacity=".16" d="M0 310c120-60 200-20 300-90s170-70 340-40v180H0z"/><path fill="#000" fill-opacity=".28" d="M0 360c150-30 250-90 400-190 40 50 130 120 240 160v30z"/><path stroke="#fff" stroke-width="5" stroke-linecap="round" d="M400 172V84"/><path fill="#fff" d="M403 86c26-14 44 12 74 0v36c-30 12-48-14-74 0z"/>'
};
export function capaPro(cor, tema) {
  const nome = CAPA[tema] ? tema : 'bandeira', [a, b] = FUNDO[cor] || FUNDO.azul;
  return `<div class="capa" style="background:linear-gradient(160deg,${a},${b})"><svg viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" font-family="'IBM Plex Sans',sans-serif" aria-hidden="true">${CAPA[nome]()}</svg></div>`;
}

// Serras no fim da tarde, com a trilha até a bandeira. Devolve pula(n), como a cena em pixel.
export function cenaPro(cv, casa = 0) {
  const g = cv.getContext('2d'), calmo = matchMedia('(prefers-reduced-motion:reduce)');
  let W = 0, H = 0, em = casa / 3, anim;
  const ruido = (x, s) => Math.sin(x * 1.7 + s) + .5 * Math.sin(x * 3.9 + s * 2.3) + .24 * Math.sin(x * 8.3 + s * 4.1);
  const perto = x => { const t = x / W, baixa = H < 260, sobe = t < .84 ? Math.pow(t / .84, 1.5) : 1 - Math.pow((t - .84) / .3, 2) * .42; return H - (baixa ? 24 : 46) - sobe * (baixa ? 62 : 104) - ruido(t * 5, 2) * (baixa ? 3 : 5); };
  const ponto = k => { const x = W * (.1 + .74 * k); return [x, perto(x)]; };
  function pinta() {
    if (!W) return;
    const q = Math.min(2, devicePixelRatio || 1);
    g.setTransform(q, 0, 0, q, 0, 0);
    const ceu = g.createLinearGradient(0, 0, 0, H);
    [[0, '#221433'], [.42, '#4a2850'], [.68, '#9a4c62'], [.86, '#e09a78'], [1, '#f3c596']].forEach(([p, c]) => ceu.addColorStop(p, c));
    g.fillStyle = ceu; g.fillRect(0, 0, W, H);
    const alto = Math.min(H, 330), sx = W * .5, sy = H - alto * .38, luz = g.createRadialGradient(sx, sy, 0, sx, sy, alto * 1.1);
    luz.addColorStop(0, 'rgba(255,226,178,.75)'); luz.addColorStop(.25, 'rgba(255,196,140,.3)'); luz.addColorStop(1, 'rgba(255,190,140,0)');
    g.fillStyle = luz; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffeecb'; g.beginPath(); g.arc(sx, sy, alto * .07, 0, 7); g.fill();
    [['#a8627a', '#c98a86', .36, .075, 1.1], ['#7d4568', '#a5647a', .28, .07, 3.4], ['#553057', '#7d4a6b', .2, .06, 5.2]].forEach(([c, nevoa, base, amp, s], i) => {
      const f = g.createLinearGradient(0, H - alto * (base + amp), 0, H); f.addColorStop(0, c); f.addColorStop(1, nevoa);
      g.fillStyle = f; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W + 4; x += 4) g.lineTo(x, H - alto * (base + amp * ruido(x / (300 - i * 40), s)));
      g.lineTo(W, H); g.fill();
    });
    const f = g.createLinearGradient(0, H - 170, 0, H); f.addColorStop(0, '#372145'); f.addColorStop(1, '#1d1229');
    g.fillStyle = f; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 3; x += 3) g.lineTo(x, perto(x)); g.lineTo(W, H); g.fill();
    g.strokeStyle = 'rgba(255,205,160,.55)'; g.lineWidth = 1.5; g.beginPath(); for (let x = 0; x <= W + 3; x += 3) g.lineTo(x, perto(x)); g.stroke();
    // trilha: o que já foi andado fica aceso
    const risca = (a, b, cor, tr) => { g.strokeStyle = cor; g.setLineDash(tr); g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); for (let k = a; k <= b + .001; k += .01) { const [x, y] = ponto(k); g.lineTo(x, y + 13); } g.stroke(); g.setLineDash([]); };
    risca(0, 1, 'rgba(255,255,255,.42)', [1, 9]);
    if (em > 0) risca(0, em, '#ffd27a', []);
    for (let i = 0; i < 4; i++) { const [x, y] = ponto(i / 3); g.beginPath(); g.arc(x, y + 13, 6, 0, 7); g.fillStyle = em >= i / 3 - .001 ? '#ffd27a' : '#2a1a38'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); }
    const [bx, by] = ponto(1), m = H < 260 ? 34 : 50;
    g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(bx, by + 5); g.lineTo(bx, by - m); g.stroke();
    g.fillStyle = em > .999 ? '#ffd27a' : '#e0486f'; g.beginPath(); g.moveTo(bx + 1, by - m); g.bezierCurveTo(bx + 12, by - m - 7, bx + 20, by - m + 7, bx + 32, by - m + 1); g.lineTo(bx + 32, by - m + 18); g.bezierCurveTo(bx + 20, by - m + 24, bx + 12, by - m + 10, bx + 1, by - m + 17); g.fill();
    const [px, py] = ponto(em); g.beginPath(); g.arc(px, py + 13, 10, 0, 7); g.fillStyle = 'rgba(255,210,122,.35)'; g.fill(); g.beginPath(); g.arc(px, py + 13, 6, 0, 7); g.fillStyle = '#fff'; g.fill();
  }
  const mede = () => { const q = Math.min(2, devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * q; cv.height = H * q; pinta(); };
  new ResizeObserver(mede).observe(cv);
  return n => {
    const de = em, para = Math.max(0, Math.min(3, n)) / 3, t0 = performance.now();
    cancelAnimationFrame(anim);
    if (calmo.matches) { em = para; return pinta(); }
    const anda = t => { const k = Math.min(1, Math.max(0, (t - t0) / 700)); em = de + (para - de) * (1 - (1 - k) ** 3); pinta(); if (k < 1) anim = requestAnimationFrame(anda); };
    anim = requestAnimationFrame(anda);
  };
}
