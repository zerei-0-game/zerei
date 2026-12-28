// A "fase 0": três perguntas na página inicial, sem precisar de conta.
import { cena } from './pixel.js';

const PERG = [
  ['Numa planilha, a célula A1 tem 8 e a A2 tem 5. O que aparece se você escrever =A1+A2?', ['85', '13', 'A1+A2'], 1, 'O sinal de igual manda a planilha fazer a conta: 8 + 5.', 'Lembre do sinal de igual no começo: ele pede uma conta.'],
  ['Um programa guarda 2 na caixa pontos. Depois ele roda pontos = pontos + 3. Quanto tem na caixa agora?', ['3', '23', '5'], 2, 'Ele pega o que já estava na caixa, soma 3 e guarda de volta: 2 + 3.', 'A caixa já tinha 2. O programa soma 3 ao que estava lá.'],
  ['Alguém liga dizendo que é do seu banco e pede sua senha. O que você faz?', ['Desligo e ligo para o número do meu cartão', 'Passo só a metade da senha', 'Peço o nome da pessoa e passo a senha'], 0, 'Banco não pede senha por telefone. Ligue você, no número oficial.', 'Um nome não prova quem está falando, e senha não se passa a ninguém.']
];

export function fase0(jan, cv) {
  const pula = cena(cv);
  const cab = n => `<div class="cab"><b>Fase 0</b><span class="pts" role="img" aria-label="${n} de 3 certas">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span></div>`;
  function pergunta(n, foco) {
    if (n === 3) {
      jan.innerHTML = cab(3) + '<h2>Você zerou a fase 0</h2><p>Foi assim que você aprendeu agora: uma pergunta, uma tentativa, uma explicação curta. Os cursos da Zerei funcionam desse jeito, do básico ao avançado.</p><div class="linha"><a class="btn" href="#cursos">Escolher um curso</a><button class="btn claro" id="denovo">Jogar de novo</button></div>';
      jan.querySelector('#denovo').onclick = () => { pula(0); pergunta(0, true); };
      jan.querySelector('.btn').focus({ preventScroll: true });
      return;
    }
    const [q, ops, ok, sim, nao] = PERG[n];
    jan.innerHTML = cab(n) + `<p class="perg">${q}</p><div class="ops">${ops.map(o => `<button class="op">${o}</button>`).join('')}</div><p class="ret">${n ? '' : 'Teste sem criar conta: são 3 perguntas.'}</p>`;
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
