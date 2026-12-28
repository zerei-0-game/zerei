// A "fase 0": três perguntas na página inicial, sem precisar de conta.
import { cena } from './pixel.js';

// [curso, o que fica à vista, pergunta, respostas, a certa, explicação, dica]
const PERG = [
  ['Excel', '<table><thead><tr><th></th><th>A</th><th>B</th></tr></thead><tbody><tr><th>1</th><td>Ana</td><td>50</td></tr><tr><th>2</th><td>Beto</td><td>30</td></tr><tr><th>3</th><td>Ana</td><td>20</td></tr></tbody></table><pre>=SOMASE(A1:A3;"Ana";B1:B3)</pre>',
    'A planilha tem as vendas do dia. Essa fórmula soma só as vendas da Ana. Quanto ela mostra?', ['100', '70', '50'], 1,
    '50 + 20. Com 3 linhas dá para fazer de cabeça. Com 3 mil, a fórmula é a mesma.', 'Procure as linhas em que aparece Ana e some só os valores delas.'],
  ['Python', '<pre>vida = 10\nfor golpe in range(3):\n    vida = vida - 2\nprint(vida)</pre>',
    'O chefão começa com 10 de vida. O programa repete o golpe 3 vezes e mostra a vida que sobrou. Quanto aparece?', ['8', '6', '4'], 2,
    'Foram 3 golpes de 2. Você acabou de ler um laço de repetição, que existe em quase todo jogo.', 'Cada golpe tira 2, e o programa repete o golpe 3 vezes.'],
  ['Python', '<pre>0000, 0001 ... 9999</pre>',
    'Uma senha de 4 números tem 10 mil combinações. Um programa testa mil por segundo. Em quanto tempo ele testa todas?', ['10 segundos', '3 horas', '1 semana'], 0,
    'Por isso um bom sistema bloqueia depois de poucos erros. No curso de Python, você aprende a proteger senhas.', 'Divida 10 mil combinações por mil tentativas a cada segundo.']
];

export function fase0(jan, cv) {
  const pula = cena(cv);
  const cab = n => `<div class="cab"><b><span class="so-pixel">Fase 0</span><span class="so-pro">Experimente agora</span></b><span class="pts" role="img" aria-label="${n} de 3 certas">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span></div>`;
  function pergunta(n, foco) {
    if (n === 3) {
      jan.innerHTML = cab(3) + '<h2><span class="so-pixel">Você zerou a fase 0</span><span class="so-pro">Três de três</span></h2><p>Você leu uma fórmula do Excel, seguiu um programa em Python e descobriu por que senha curta é fraca. Os cursos funcionam desse jeito: você tenta, entende o porquê e passa de fase.</p><div class="linha"><a class="btn" href="#cursos">Escolher um curso</a><button class="btn claro" id="denovo">Jogar de novo</button></div>';
      jan.querySelector('#denovo').onclick = () => { pula(0); pergunta(0, true); };
      jan.querySelector('.btn').focus({ preventScroll: true });
      return;
    }
    const [curso, ve, q, ops, ok, sim, nao] = PERG[n];
    jan.innerHTML = cab(n) + `<p class="de">Do curso de ${curso}</p><div class="ve">${ve}</div><p class="perg">${q}</p><div class="ops">${ops.map(o => `<button class="op">${o}</button>`).join('')}</div><p class="ret">${n ? '' : 'Teste sem criar conta: são 3 perguntas.'}</p>`;
    const bs = [...jan.querySelectorAll('.op')], ret = jan.querySelector('.ret');
    if (foco) bs[0].focus({ preventScroll: true });
    bs.forEach((b, i) => b.onclick = () => {
      if (i !== ok) { b.classList.add('nao'); b.disabled = true; ret.className = 'ret erro'; ret.innerHTML = '<b>Ainda não.</b> ' + nao; return; }
      b.classList.add('sim');
      bs.forEach(x => x.disabled = true);
      ret.className = 'ret'; ret.innerHTML = '<b>Certo!</b> ' + sim;
      jan.querySelector('.cab').outerHTML = cab(n + 1);
      pula(n + 1);
      const c = document.createElement('button');
      c.className = 'btn'; c.textContent = n < 2 ? 'Próxima pergunta' : 'Ver o resultado';
      c.onclick = () => pergunta(n + 1, true);
      jan.append(c); c.focus({ preventScroll: true });
    });
  }
  pergunta(0);
}
