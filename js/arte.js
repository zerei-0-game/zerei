// O mapa do mundo da Zerei: cada ilha é um curso, e o caminho leva até a bandeira.
const T = '#2c1838', TR = `stroke="${T}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

function ilha(x, y, r, feita) {
  const h = r * .36;
  return `<ellipse cx="${x}" cy="${y + 34}" rx="${r + 16}" ry="${h + 10}" fill="#4f8be0"/>
  <path d="M${x - r} ${y}v22a${r} ${h} 0 0 0 ${2 * r} 0v-22z" fill="#d99a1c"/><path d="M${x + r * .35} ${y + h * .9}v24a${r} ${h} 0 0 0 ${r * .65} -${h * .9 + 2}v-22z" fill="#b87b0c"/>
  <ellipse cx="${x}" cy="${y}" rx="${r}" ry="${h}" fill="#ffe48f"/><ellipse cx="${x - 3}" cy="${y - 3}" rx="${r - 13}" ry="${h - 7}" fill="${feita ? '#ffcb2e' : '#fff3c8'}"/>`;
}
const em = (x, y, s, d) => `<g transform="translate(${x} ${y}) scale(${s})">${d}</g>`;

// Objetos desenhados com a base no ponto 0,0.
const notebook = `<path d="M-46-70h92v58h-92z" fill="${T}" ${TR}/><path d="M-38-62h76v43h-76z" fill="#fff"/><path d="M-14-52l-12 11 12 11M14-52l12 11-12 11M5-55l-10 28" fill="none" stroke="#d81e5b" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/><path d="M-60-12h120l-7 13h-106z" fill="#c9bfd2" ${TR}/>`;
const socorro = `<path d="M-18-62v-13h36v13" fill="none" stroke="${T}" stroke-width="9" stroke-linejoin="round"/><rect x="-48" y="-62" width="96" height="64" rx="10" fill="#d81e5b" ${TR}/><path d="M28-60h10q8 0 8 8v44q0 8-8 8h-10z" fill="#a81245"/><circle cy="-30" r="21" fill="#fff"/><path d="M-5-44h10v9h9v10h-9v9h-10v-9h-9v-10h9z" fill="#d81e5b"/>`;
const livro = `<path d="M0-56q-26-15-56-7v56q30-8 56 7 26-15 56-7v-56q-30-8-56 7z" fill="#fff" ${TR}/><path d="M0-56q26-15 56-7v56q-30-8-56 7z" fill="#efe7f4" ${TR}/><path d="M-43-46q16-2 30 5M-43-32q16-2 30 5M13-41q14-7 30-5M13-27q14-7 30-5" fill="none" stroke="#1f5fbf" stroke-width="5" stroke-linecap="round"/>`;
const moeda = (x, y) => `<path d="M${x - 24} ${y - 9}v9a24 9 0 0 0 48 0v-9z" fill="#e8a500" ${TR}/><ellipse cx="${x}" cy="${y - 9}" rx="24" ry="9" fill="#ffcb2e" ${TR}/>`;
const moedas = [0, 1].map(i => moeda(27, -4 - i * 13)).join('') + [0, 1, 2, 3].map(i => moeda(-22, -2 - i * 13)).join('');
const grafico = `<rect x="-52" y="-78" width="104" height="78" rx="9" fill="#fff" ${TR}/><path d="M-36-12v-20M-12-12v-34M12-12v-26M36-12v-50" stroke="#1f5fbf" stroke-width="14"/><path d="M36-12v-50" stroke="#d81e5b" stroke-width="14"/>`;
const trofeu = `<path d="M-30-88h-24q0 36 32 38M30-88h24q0 36-32 38" fill="none" stroke="${T}" stroke-width="13" stroke-linecap="round"/><path d="M-30-88h-24q0 36 32 38M30-88h24q0 36-32 38" fill="none" stroke="#ffcb2e" stroke-width="5" stroke-linecap="round"/><path d="M-9-40h18v24h-18z" fill="#e8a500" ${TR}/><path d="M-34-102h68q4 66-34 68-38-2-34-68z" fill="#ffcb2e" ${TR}/><path d="M12-100h20q3 58-26 64 12-24 6-64z" fill="#e8a500"/><path d="M-28-18h56v18h-56z" fill="${T}" ${TR}/><path d="M0-88l5.500 11 12 1.700-8.700 8.500 2 12L0-60.500l-10.800 5.700 2-12-8.700-8.500 12-1.700z" fill="#fff"/>`;
const peao = `<ellipse cy="2" rx="32" ry="9" fill="${T}" opacity=".25"/><path d="M-27 0q0-13 11-19 9-12 8-27h16q-1 15 8 27 11 6 11 19 0 7-27 7t-27-7z" fill="#d81e5b" ${TR}/><path d="M8-44q-1 14 8 25 9 6 9 18 0 4-13 5 5-24-12-48z" fill="#a81245"/><circle cy="-66" r="27" fill="#d81e5b" ${TR}/><path d="M12-88a25 25 0 0 1-8 47 34 34 0 0 0 8-47z" fill="#a81245"/><path d="M-9-72v7M7-72v7" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M-9-57q8 8 16 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`;
const bandeira = `<path d="M0 0v-128" stroke="${T}" stroke-width="7" stroke-linecap="round"/><path d="M3-126q30-13 56 3t54 2v50q-28 14-54-2t-56-3z" fill="#d81e5b" ${TR}/><text x="58" y="-88" font-family="Baloo 2,sans-serif" font-weight="800" font-size="25" fill="#fff" text-anchor="middle">Zerei!</text>`;
const onda = (x, y) => `<path d="M${x} ${y}q10-9 20 0t20 0" fill="none" stroke="#7fb0f2" stroke-width="4" stroke-linecap="round"/>`;

export function mapa() {
  return `<svg viewBox="0 0 680 580" role="img" aria-label="Mapa de um jogo: um caminho liga ilhas com um notebook, uma maleta de primeiros socorros, um livro, moedas e um gráfico até um troféu com a bandeira Zerei">
  <path d="M0 0h680v580H0z" fill="#1f5fbf"/><path d="M0 0h680v190Q520 250 340 205T0 235z" fill="#2f70d2"/>
  ${[[40, 330], [250, 380], [600, 250], [470, 540], [30, 545], [230, 60], [60, 60], [440, 325], [612, 520]].map(p => onda(...p)).join('')}
  <path d="M128 470C230 540 300 520 362 482S520 470 562 392 470 300 340 300 150 310 118 222 300 110 500 178" fill="none" stroke="#fff" stroke-width="10" stroke-dasharray="1 22" stroke-linecap="round"/>
  ${ilha(500, 176, 122)}${em(462, 176, 1.080, trofeu)}${em(538, 184, .95, bandeira)}
  ${ilha(124, 214, 82)}${em(124, 220, 1, grafico)}
  ${ilha(328, 306, 78)}${em(326, 312, 1, moedas)}
  ${ilha(560, 390, 86)}${em(560, 396, 1.050, livro)}
  ${ilha(350, 490, 106, 1)}${em(312, 492, 1, socorro)}${em(404, 500, 1.050, peao)}
  ${ilha(124, 462, 92, 1)}${em(124, 470, 1.050, notebook)}
  </svg>`;
}
