// Personagens da Festa Boa, os mesmos do jogo.
const boca={
  feliz:'<path d="M44 73q8 10 16 0z" fill="#7a1631"/>',
  normal:'<path d="M45 75q7 4 14 0" fill="none" stroke="#7a1631" stroke-width="2.5" stroke-linecap="round"/>',
  susto:'<ellipse cx="52" cy="76" rx="5" ry="6" fill="#7a1631"/>',
  bravo:'<path d="M45 78q7-6 14 0" fill="none" stroke="#7a1631" stroke-width="2.5" stroke-linecap="round"/>'};
const sobr={feliz:[45,45,45,45],normal:[47,47,47,47],susto:[42,40,40,42],bravo:[45,50,50,45]};
export function pessoa(q,h){
  const c=q==='celia',p=c?'#c98458':'#8a5230',ps=c?'#b06d43':'#6f3f22',cb=c?'#d9d5de':'#2b1712',r=c?'#d81e5b':'#1f5fbf',rs=c?'#a81245':'#17478f',s=sobr[h];
  return `<svg width="104" height="128" viewBox="0 0 104 128" role="img" aria-label="${c?'Dona Célia':'Beto'}">
  ${c?`<circle cx="52" cy="14" r="12" fill="${cb}"/><path d="M24 60q-4-42 28-42t28 42z" fill="${cb}"/>`
     :`<g fill="${cb}"><circle cx="30" cy="36" r="11"/><circle cx="40" cy="25" r="12"/><circle cx="55" cy="22" r="13"/><circle cx="69" cy="28" r="11"/><circle cx="75" cy="40" r="9"/></g>`}
  <path d="M8 128q0-32 30-34h28q30 2 30 34z" fill="${r}"/><path d="M66 94q30 2 30 34H74q4-20-8-34z" fill="${rs}"/>
  <path d="M42 80h20v14q-10 12-20 0z" fill="${ps}"/>
  ${c?'<path d="M38 94l14 16 14-16 5 3-19 25-19-25z" fill="#fff"/>':'<path d="M40 93l12 12 12-12 6 5-13 14-5-6-5 6-13-14z" fill="#ffcb2e"/>'}
  <path d="M29 50q0-24 23-24t23 24q0 36-23 38-23-2-23-38z" fill="${p}"/><path d="M66 31q9 7 9 19 0 36-23 38 18-10 18-36 0-13-4-21z" fill="${ps}" opacity=".55"/>
  <circle cx="28" cy="57" r="5" fill="${p}"/><circle cx="76" cy="57" r="5" fill="${ps}"/>
  ${c?`<path d="M29 48q6-20 28-18 14 2 18 16-20-2-26-9-6 9-20 11z" fill="${cb}"/>`:`<path d="M29 58q2 28 23 32 21-4 23-32-3 14-10 12-13-5-26 0-7 2-10-12z" fill="${cb}"/>`}
  <ellipse cx="42" cy="56" rx="3.2" ry="${h==='susto'?5:4}" fill="#1c0f14"/><ellipse cx="62" cy="56" rx="3.2" ry="${h==='susto'?5:4}" fill="#1c0f14"/><circle cx="43" cy="54.500" r="1.100" fill="#fff"/><circle cx="63" cy="54.500" r="1.100" fill="#fff"/>
  <path d="M36 ${s[0]}L47 ${s[1]}M57 ${s[2]}L68 ${s[3]}" stroke="${c?'#8c8494':cb}" stroke-width="3" stroke-linecap="round"/>
  ${c?'<g fill="none" stroke="#2c1838" stroke-width="2.200"><circle cx="42" cy="56" r="8.500"/><circle cx="62" cy="56" r="8.500"/><path d="M50.500 55q1.500-1.500 3 0"/></g>':''}
  <path d="M52 60q4 6-1 7" fill="none" stroke="${ps}" stroke-width="2" stroke-linecap="round"/>
  <g>${c?boca[h]:boca[h].replaceAll('#7a1631','#ffd9c9')}</g></svg>`}

const estrela = (x, y, r) => `<path transform="translate(${x} ${y}) scale(${r / 11}) translate(-12 -12)" d="M12 1.8l3.1 6.6 7.2.9-5.300 5 1.400 7.200L12 18l-6.400 3.500L7 14.300l-5.300-5 7.200-.9z" fill="#fff" stroke="#2c1838" stroke-width="1.600" stroke-linejoin="round"/>`;

// A planilha vira fase: as barras do gráfico são as plataformas.
export function fase() {
  const cw = 104, x0 = 40, base = 520, alt = [92, 164, 132, 238, 304];
  const cores = ['#1f5fbf', '#1f5fbf', '#1f5fbf', '#1f5fbf', '#d81e5b'], som = ['#17478f', '#17478f', '#17478f', '#17478f', '#a81245'];
  const val = ['120', '215', '172', '310', '=SOMA'];
  let g = '';
  for (let c = 0; c <= 6; c++) g += `M${x0 + c * cw} 40V${base}`;
  for (let r = 0; r <= 8; r++) g += `M0 ${40 + r * 60}H680`;
  return `<svg viewBox="0 0 680 560" role="img" aria-label="Beto pula de barra em barra num gráfico de planilha, juntando estrelas até a bandeira, enquanto Dona Célia espera no começo">
  <path d="M0 0h680v560H0z" fill="#fff"/><path d="M0 0h680v40H0zM0 40h40v480H0z" fill="#f0e9f4"/><path d="${g}" stroke="#d9d3df" stroke-width="2"/>
  <g font-family="Nunito Sans,sans-serif" font-weight="800" font-size="17" fill="#2c1838" text-anchor="middle">
    ${'ABCDEF'.split('').map((l, i) => `<text x="${x0 + i * cw + 52}" y="26">${l}</text>`).join('')}
    ${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<text x="20" y="${76 + (n - 1) * 60}">${n}</text>`).join('')}</g>
  <path d="M0 520h680v40H0z" fill="#2c1838"/>
  ${alt.map((h, i) => { const x = x0 + (i + 1) * cw + 6, y = base - h, w = cw - 12;
    return `<path d="M${x} ${y}h${w}v${h}h-${w}z" fill="${cores[i]}"/><path d="M${x + w - 22} ${y}h22v${h}h-22z" fill="${som[i]}"/><path d="M${x - 5} ${y}h${w + 10}v14h-${w + 10}z" fill="#ffcb2e" stroke="#2c1838" stroke-width="3"/>
    <text x="${x + w / 2}" y="${base - 18}" font-family="Baloo 2,sans-serif" font-weight="800" font-size="${i === 4 ? 20 : 24}" fill="#fff" text-anchor="middle">${val[i]}</text>`; }).join('')}
  <path d="M196 370Q240 270 306 262" fill="none" stroke="#2c1838" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/>
  ${estrela(304, 330, 17)}${estrela(512, 244, 17)}
  <path d="M612 216V72" stroke="#2c1838" stroke-width="7" stroke-linecap="round"/><path d="M609 74q-34-14-62 4t-54 2v56q28 14 54-4t62 0z" fill="#d81e5b" stroke="#2c1838" stroke-width="3" stroke-linejoin="round"/>
  <text x="552" y="116" font-family="Baloo 2,sans-serif" font-weight="800" font-size="24" fill="#fff" text-anchor="middle">Zerei!</text>
  <g transform="translate(36 392)">${pessoa('celia', 'feliz')}</g>
  <g transform="translate(322 92) rotate(8 52 64)"><path d="M30 122l-22 34M66 122l10 26 26 8" fill="none" stroke="#2c1838" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 156l-14 6M102 156l4-14" stroke="#d81e5b" stroke-width="15" stroke-linecap="round"/><path d="M14 112l-26-22M90 112l24-30" stroke="#1f5fbf" stroke-width="17" stroke-linecap="round"/><circle cx="-14" cy="88" r="9" fill="#8a5230"/><circle cx="116" cy="80" r="9" fill="#8a5230"/>${pessoa('beto', 'feliz')}</g></svg>`;
}
