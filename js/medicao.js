// Medição dos anúncios (pixel do Meta). Só liga para quem abriu a página do anúncio, disse ter 18 anos ou mais e aceitou.
// Nunca vai nome, e-mail nem progresso: só o evento, o curso e o valor.
import { PIXEL } from './config.js';
const CHAVE = 'zerei:medicao'; // 'sim' ou 'nao', neste aparelho
const lido = () => { try { return localStorage.getItem(CHAVE); } catch { return 'nao'; } };
export const responder = sim => { try { localStorage.setItem(CHAVE, sim ? 'sim' : 'nao'); } catch {} };
export const faltaResponder = () => !!PIXEL && !lido();
const pode = () => /^\d+$/.test(PIXEL) && lido() === 'sim';

let pronto;
function ligar() {
  return pronto ||= new Promise(ok => {
    const f = window.fbq = function () { f.callMethod ? f.callMethod(...arguments) : f.queue.push(arguments); };
    window._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
    f('set', 'autoConfig', false, PIXEL); // sem isso, o Meta lê sozinho botões e campos da página
    f('init', PIXEL);
    const s = document.createElement('script');
    s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    s.onload = s.onerror = ok;
    document.head.append(s);
    setTimeout(ok, 1500);
  });
}
// Espera no máximo uns 2 segundos, para nunca prender a pessoa.
export async function medir(evento, dados) {
  if (!pode()) return;
  try { const p = ligar(); window.fbq('track', evento, dados); await p; await new Promise(r => setTimeout(r, 300)); }
  catch (e) { console.warn('medição', e.message); }
}
