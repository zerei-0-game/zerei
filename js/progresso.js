// Progresso do aluno e certificado.
// Conversa com o jogo por postMessage, sempre com zerei: 1:
//   jogo -> site  { tipo: 'pronto' }
//   site -> jogo  { tipo: 'estado', nome, dados, comum, admin: true (só para admin), config: { geral: { idade, letra, animacoes }, curso: { ... } } }
//   site -> jogo  { tipo: 'config', config }         quando a pessoa muda uma configuração com o jogo aberto
//   jogo -> site  { tipo: 'configurar', curso: {} }  quando muda uma configuração do curso dentro do jogo
//   jogo -> site  { tipo: 'salvar', dados, comum, resumo: { feitas, total, estrelas, concluido, nota, liberado } }
//     liberado: true = passou no teste (80%) que abre este módulo e os anteriores. Não conta como concluído.
//     O arquivo que tem esse teste traz <meta name="zerei:teste" content="1">.
//   site -> jogo  { tipo: 'salvo' } ou { tipo: 'erro' }
import { fb, db, ler, estiloDe } from './base.js';

// Um documento do Firestore cabe 1 MB: 9 módulos de 80 mil + 200 mil do que é comum.
const LIMITE = 80_000, LIMITE_COMUM = 200_000, ESPERA = 3000;
const inteiro = (v, max) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
const le = t => { try { return JSON.parse(t); } catch { return null; } };

// Junta os envios e guarda uma cópia no aparelho até o Firebase confirmar.
export async function abrirProgresso(u, curso, mod) {
  const ref = fb.doc(db, 'usuarios', u.uid, 'progresso', curso), chave = `zerei:${u.uid}:${curso}`;
  const nuvem = await ler('usuarios', u.uid, 'progresso', curso);
  let sobra = null;
  try { sobra = le(localStorage.getItem(chave)); } catch {}
  if (sobra && sobra.em < (nuvem?.atualizadoEm?.toMillis() || 0)) sobra = null;
  let pend = sobra ? { comum: sobra.comum, modulos: sobra.modulos } : null, relogio, indo = null;
  const marca = k => !!(nuvem?.modulos?.[mod]?.[k] || sobra?.modulos?.[mod]?.[k]);
  let concluido = marca('concluido'), liberado = marca('liberado');
  const guardar = () => { try { pend ? localStorage.setItem(chave, JSON.stringify({ ...pend, em: Date.now() })) : localStorage.removeItem(chave); } catch {} };
  let contar = () => {};

  async function enviar() {
    clearTimeout(relogio);
    if (indo) await indo;
    if (!pend) return;
    const vai = pend;
    pend = null;
    indo = fb.setDoc(ref, { ...(vai.comum != null ? { comum: vai.comum } : {}), modulos: vai.modulos, atualizadoEm: fb.serverTimestamp() }, { merge: true })
      .then(() => { guardar(); contar(!pend); })
      .catch(e => { console.error(e); pend = { comum: pend?.comum ?? vai.comum, modulos: { ...vai.modulos, ...pend?.modulos } }; guardar(); contar(false, e); })
      .finally(() => { indo = null; });
    return indo;
  }
  if (pend) enviar();
  return {
    dados: le(pend?.modulos?.[mod]?.dados ?? nuvem?.modulos?.[mod]?.dados ?? 'null'),
    comum: le(pend?.comum ?? nuvem?.comum ?? 'null'),
    enviar,
    aoGravar: f => { contar = f; },
    salvar({ dados, comum, resumo = {} }) {
      const d = JSON.stringify(dados ?? null), c = comum == null ? null : JSON.stringify(comum);
      if (d.length > LIMITE || (c && c.length > LIMITE_COMUM)) throw new Error('progresso grande demais');
      concluido ||= resumo.concluido === true;
      const passou = !liberado && resumo.liberado === true;
      liberado ||= passou;
      const total = inteiro(resumo.total, 9999);
      pend = { comum: c ?? pend?.comum, modulos: { ...pend?.modulos, [mod]: {
        dados: d, total, feitas: Math.min(total, inteiro(resumo.feitas, 9999)), estrelas: inteiro(resumo.estrelas, 99999),
        concluido, ...(liberado ? { liberado } : {}), nota: resumo.nota == null ? null : inteiro(resumo.nota, 100)
      } } };
      guardar();
      clearTimeout(relogio);
      relogio = setTimeout(enviar, resumo.concluido || passou ? 0 : ESPERA);
    }
  };
}

export function ligarJogo(quadro, prog, nome, dizer, cfg, configurar, usou, admin, id) {
  const manda = m => quadro.contentWindow?.postMessage({ zerei: 1, ...m }, '*');
  const config = () => { const { modulos, tema, ...geral } = cfg.geral; return { geral, curso: cfg.curso.estilo ? { ...cfg.curso, estilo: estiloDe(id) } : cfg.curso }; };
  const ouve = e => {
    if (e.source !== quadro.contentWindow || e.data?.zerei !== 1) return;
    usou?.();
    if (e.data.tipo === 'pronto') manda({ tipo: 'estado', nome, dados: prog.dados, comum: prog.comum, ...(admin ? { admin: true } : {}), config: config() });
    if (e.data.tipo === 'configurar' && e.data.curso) { configurar(e.data.curso); manda({ tipo: 'config', config: config() }); }
    if (e.data.tipo === 'salvar') {
      try { prog.salvar(e.data); prog.dados = e.data.dados; prog.comum = e.data.comum ?? prog.comum; dizer('Salvando…'); }
      catch (x) { console.error(x); dizer('Não salvou'); manda({ tipo: 'erro' }); }
    }
  };
  prog.aoGravar((ok, erro) => { if (ok) { dizer('Salvo'); manda({ tipo: 'salvo' }); } else if (erro) { dizer('Não salvou'); manda({ tipo: 'erro' }); } });
  const some = () => { if (document.visibilityState === 'hidden') prog.enviar(); };
  addEventListener('message', ouve);
  addEventListener('visibilitychange', some);
  const sair = () => {
    removeEventListener('message', ouve);
    removeEventListener('visibilitychange', some);
    // Sem internet a gravação fica esperando; não prende a pessoa na tela (a cópia está no aparelho).
    return Promise.race([prog.enviar(), new Promise(r => setTimeout(r, 2500))]);
  };
  return { sair, mudou: () => manda({ tipo: 'config', config: config() }) };
}

// Um módulo abre quando o anterior foi zerado, quando a pessoa passou no teste dele (ou de um mais adiante) ou quando ela já tinha começado.
export function abertos(c, p) {
  const ms = c.modulos || [], f = m => p?.modulos?.[m.id], ate = ms.findLastIndex(m => f(m)?.liberado);
  return ms.map((m, i) => i <= ate || !i || m.gratis || !!f(ms[i - 1])?.concluido || !!f(m)?.concluido || f(m)?.feitas > 0);
}
// Fase onde a pessoa parou. Quem pulou pelo teste continua dali, e depois volta ao que ficou para trás.
export function proxima(c, p, serve = m => m.temConteudo) {
  const ms = c.modulos || [], f = m => p?.modulos?.[m.id], falta = m => serve(m) && !f(m)?.concluido, ab = abertos(c, p);
  const ate = Math.max(0, ms.findLastIndex(m => f(m)?.liberado));
  return ms.find((m, i) => i >= ate && ab[i] && falta(m)) || ms.find((m, i) => ab[i] && falta(m));
}

export function resumoDoCurso(c, p) {
  const ms = c.modulos || [], zerados = ms.filter(m => p?.modulos?.[m.id]?.concluido).length;
  const parte = ms.length ? ms.reduce((s, m) => { const f = p?.modulos?.[m.id]; return s + (f?.concluido ? 1 : f?.total ? f.feitas / f.total : 0); }, 0) / ms.length : 0;
  return { parte, zerado: ms.length > 0 && zerados === ms.length && ms.some(m => m.id === c.certificado?.modulo), dito: `${zerados} de ${ms.length} ${ms.length === 1 ? 'módulo zerado' : 'módulos zerados'}` };
}

export async function emitirCertificado(u, c, p, nome, cpf) {
  const AZ = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', codigo = [...crypto.getRandomValues(new Uint8Array(12))].map(b => AZ[b % 32]).join('');
  const l = fb.writeBatch(db);
  l.set(fb.doc(db, 'certificados', codigo), { nome, ...(cpf ? { cpf } : {}), curso: c.id, titulo: c.oficial || c.titulo, horas: c.certificado.horas, nota: p.modulos[c.certificado.modulo].nota, emitidoEm: fb.serverTimestamp() });
  l.update(fb.doc(db, 'usuarios', u.uid, 'progresso', c.id), { certificado: codigo, atualizadoEm: fb.serverTimestamp() });
  await l.commit();
  return codigo;
}
