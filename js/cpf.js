// O CPF completo nunca sai do navegador: só a versão com as pontas escondidas vai para o certificado.
const so = v => String(v).replace(/\D/g, '');
export function cpfValido(v) {
  const d = so(v);
  if (d.length !== 11 || /^(\d)\1+$/.test(d) || /[^\d.\-\s]/.test(v)) return false;
  const digito = n => { let s = 0; for (let i = 0; i < n; i++) s += d[i] * (n + 1 - i); return s * 10 % 11 % 10; };
  return digito(9) === +d[9] && digito(10) === +d[10];
}
export const mascararCpf = v => { const d = so(v); return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`; };
