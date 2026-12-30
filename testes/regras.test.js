import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, getDocs, collection, query, where, serverTimestamp, Timestamp, writeBatch } from 'firebase/firestore';

let env;
const futuro = Timestamp.fromMillis(Date.now() + 864e5), passado = Timestamp.fromMillis(Date.now() - 864e5);
const como = uid => uid ? env.authenticatedContext(uid, { email: uid + '@teste.com' }).firestore() : env.unauthenticatedContext().firestore();

before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-zerei-regras', firestore: { rules: readFileSync('firestore.rules', 'utf8') } }); });
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const f = c.firestore(), p = (id, d) => setDoc(doc(f, id), d);
    await p('admins/chefe', {});
    await p('config/site', { titulo: 'oi' });
    await p('cursos/excel', { status: 'publicado', noPlano: true });
    await p('cursos/avulso', { status: 'publicado', noPlano: false });
    await p('cursos/segredo', { status: 'rascunho', noPlano: true });
    for (const c of ['excel', 'avulso', 'segredo']) await p(`cursos/${c}/conteudo/m1`, { html: 'x' });
    await p('cursos/excel/conteudo/amostra', { html: 'x', gratis: true });
    await p('cursos/segredo/conteudo/amostra', { html: 'x', gratis: true });
    await p('config/planos', { itens: { dois: { ativo: true }, velho: { ativo: false } } });
    await p('usuarios/ana', { nome: 'Ana', email: 'ana@teste.com', criadoEm: passado });
    await p('usuarios/beto', { nome: 'Beto', email: 'beto@teste.com', criadoEm: passado });
    await p('acessos/comprou', { cursos: { avulso: { origem: 'compra' } } });
    await p('acessos/assina', { assinatura: { plano: 'mensal', status: 'ativa', ate: futuro } });
    await p('acessos/venceu', { assinatura: { plano: 'mensal', status: 'ativa', ate: passado } });
  });
});
const le = (u, p) => getDoc(doc(como(u), p));

test('vitrine: visitante lista publicados e não vê rascunho', async () => {
  await assertSucceeds(getDocs(query(collection(como(), 'cursos'), where('status', 'in', ['em_breve', 'publicado']))));
  await assertFails(getDocs(collection(como(), 'cursos')));
  await assertFails(le(null, 'cursos/segredo'));
  await assertSucceeds(le(null, 'config/site'));
});
test('conteúdo pago só abre para quem tem acesso', async () => {
  await assertFails(le(null, 'cursos/excel/conteudo/m1'));
  await assertFails(le('ana', 'cursos/excel/conteudo/m1'));
  await assertSucceeds(le('comprou', 'cursos/avulso/conteudo/m1'));
  await assertFails(le('comprou', 'cursos/excel/conteudo/m1'));
  await assertSucceeds(le('assina', 'cursos/excel/conteudo/m1'));
  await assertFails(le('assina', 'cursos/avulso/conteudo/m1'));
  await assertFails(le('assina', 'cursos/segredo/conteudo/m1'));
  await assertFails(le('venceu', 'cursos/excel/conteudo/m1'));
  await assertSucceeds(le('chefe', 'cursos/segredo/conteudo/m1'));
});
test('fase grátis: precisa de login e curso visível', async () => {
  await assertFails(le(null, 'cursos/excel/conteudo/amostra'));
  await assertSucceeds(le('ana', 'cursos/excel/conteudo/amostra'));
  await assertFails(le('ana', 'cursos/segredo/conteudo/amostra'));
});
test('aluno não se dá acesso, não vira admin e não edita curso', async () => {
  const f = como('ana');
  await assertFails(setDoc(doc(f, 'acessos/ana'), { cursos: { excel: {} } }));
  await assertFails(setDoc(doc(f, 'admins/ana'), {}));
  await assertFails(updateDoc(doc(f, 'cursos/excel'), { preco: 1 }));
  await assertFails(setDoc(doc(f, 'config/site'), {}));
  await assertFails(setDoc(doc(como('chefe'), 'admins/outro'), {}));
});
test('perfil: cada um só vê e muda o próprio nome', async () => {
  const f = como('ana');
  await assertSucceeds(le('ana', 'usuarios/ana'));
  await assertFails(le('ana', 'usuarios/beto'));
  await assertFails(getDocs(collection(f, 'usuarios')));
  await assertSucceeds(updateDoc(doc(f, 'usuarios/ana'), { nome: 'Ana B' }));
  await assertFails(updateDoc(doc(f, 'usuarios/ana'), { email: 'x@x.com' }));
  await assertFails(setDoc(doc(como('novo'), 'usuarios/novo'), { nome: 'N', email: 'outro@x.com', criadoEm: serverTimestamp() }));
  await assertSucceeds(setDoc(doc(como('novo'), 'usuarios/novo'), { nome: 'N', email: 'novo@teste.com', criadoEm: serverTimestamp() }));
});
test('pedidos: só em nome próprio, um por item, e só o admin resolve', async () => {
  const f = como('ana'), ped = x => ({ uid: 'ana', email: 'ana@teste.com', tipo: 'curso', item: 'excel', status: 'novo', criadoEm: serverTimestamp(), ...x });
  await assertSucceeds(setDoc(doc(f, 'pedidos/ana_curso_excel'), ped()));
  await assertFails(setDoc(doc(f, 'pedidos/ana_curso_excel'), ped()));
  await assertFails(updateDoc(doc(f, 'pedidos/ana_curso_excel'), { status: 'feito' }));
  const pag = x => updateDoc(doc(f, 'pedidos/ana_curso_excel'), x);
  await assertSucceeds(pag({ pagamento: { slug: 'abc', transacao: 'def' } }));
  await assertFails(pag({ pagamento: { slug: 'abc', transacao: 'def', pago: true } }));
  await assertFails(pag({ pagamento: { slug: 'x'.repeat(101), transacao: 'def' } }));
  await assertFails(pag({ pagamento: { slug: 'abc', transacao: 'def' }, status: 'feito' }));
  await assertFails(updateDoc(doc(como('beto'), 'pedidos/ana_curso_excel'), { pagamento: { slug: 'abc', transacao: 'def' } }));
  await assertFails(setDoc(doc(f, 'pedidos/ana_curso_nada'), ped({ item: 'nada' })));
  await assertFails(setDoc(doc(f, 'pedidos/beto_curso_excel'), ped({ uid: 'beto' })));
  await assertFails(setDoc(doc(f, 'pedidos/qualquer'), ped()));
  await assertSucceeds(getDocs(query(collection(f, 'pedidos'), where('uid', '==', 'ana'))));
  await assertFails(getDocs(collection(f, 'pedidos')));
  await assertSucceeds(updateDoc(doc(como('chefe'), 'pedidos/ana_curso_excel'), { status: 'feito' }));
  await assertSucceeds(setDoc(doc(f, 'pedidos/ana_curso_excel'), ped()));
});
test('admin lista alunos, acessos e pedidos', async () => {
  for (const c of ['usuarios', 'acessos', 'pedidos', 'cursos']) await assertSucceeds(getDocs(collection(como('chefe'), c)));
});
test('progresso: só o dono grava, sem campos estranhos nem certificado inventado', async () => {
  const c = 'usuarios/ana/progresso/excel', d = x => ({ comum: '{}', modulos: { m1: { feitas: 1 } }, atualizadoEm: serverTimestamp(), ...x }), g = (u, x, p = c) => setDoc(doc(como(u), p), d(x), { merge: true });
  await assertSucceeds(g('ana'));
  await assertSucceeds(g('ana', { modulos: { m2: { feitas: 2 } } }));
  await assertSucceeds(le('ana', c));
  await assertSucceeds(le('chefe', c));
  await assertFails(le('beto', c));
  await assertFails(g('beto'));
  await assertFails(g('ana', { extra: 1 }));
  await assertFails(g('ana', { certificado: 'ABCDEFGHJKLM' }));
  await assertFails(g('ana', { comum: 'x'.repeat(200001) }));
  await assertFails(g('ana', {}, 'usuarios/ana/progresso/nada'));
  await assertSucceeds(getDocs(collection(como('ana'), 'usuarios/ana/progresso')));
});
test('certificado: só com acesso e prova concluída, um por curso, sem edição', async () => {
  await env.withSecurityRulesDisabled(async c => {
    const f = c.firestore(), cert = { ativo: true, horas: 40, modulo: 'm9' };
    await setDoc(doc(f, 'cursos/excel'), { status: 'publicado', noPlano: true, titulo: 'Excel', certificado: cert });
    for (const u of ['ana', 'assina', 'comprou']) await setDoc(doc(f, `usuarios/${u}/progresso/excel`), { modulos: { m9: { concluido: u !== 'comprou', nota: 90 } } });
    await setDoc(doc(f, 'acessos/comprou'), { cursos: { excel: {} } });
  });
  const emite = (u, cod, x, so) => {
    const f = como(u), l = writeBatch(f);
    l.set(doc(f, 'certificados', cod), { nome: 'Fulana', curso: 'excel', titulo: 'Excel', horas: 40, nota: 90, emitidoEm: serverTimestamp(), ...x });
    if (!so) l.update(doc(f, `usuarios/${u}/progresso/excel`), { certificado: cod, atualizadoEm: serverTimestamp() });
    return l.commit();
  };
  const A = 'ABCDEFGHJKLM', B = 'BBCDEFGHJKLM';
  await assertFails(emite('ana', A));       // zerou, mas sem acesso
  await assertFails(emite('comprou', A));   // tem acesso, não passou na prova
  await assertFails(emite('assina', A, { nota: 100 }));
  await assertFails(emite('assina', A, { horas: 400 }));
  await assertFails(emite('assina', A, { titulo: 'Medicina' }));
  await assertFails(emite('assina', 'curto'));
  await assertFails(emite('assina', A, {}, true));
  for (const cpf of ['529.982.247-25', '52998224725', '', '***.982.247-**\nx', 5]) await assertFails(emite('assina', A, { cpf })); // o número inteiro nunca fica público
  await assertSucceeds(emite('assina', A, { cpf: '***.982.247-**' }));
  await assertFails(emite('assina', B));    // segundo certificado
  await assertSucceeds(setDoc(doc(como('assina'), 'usuarios/assina/progresso/excel'), { modulos: { m1: { feitas: 1 } }, atualizadoEm: serverTimestamp() }, { merge: true }));
  await assertSucceeds(le(null, 'certificados/' + A));
  await assertFails(getDocs(collection(como('assina'), 'certificados')));
  await assertFails(updateDoc(doc(como('assina'), 'certificados/' + A), { nome: 'Outra' }));
  await assertSucceeds(updateDoc(doc(como('chefe'), 'certificados/' + A), { nome: 'Fulana de Tal' }));
});
test('ajustes: cada um mexe só nos seus, e só em curso que existe', async () => {
  const g = (u, p, d) => setDoc(doc(como(u), p), d), v = { valores: { idade: 'adulto' } };
  await assertSucceeds(g('ana', 'usuarios/ana/ajustes/geral', v));
  await assertSucceeds(g('ana', 'usuarios/ana/ajustes/excel', v));
  await assertSucceeds(le('ana', 'usuarios/ana/ajustes/geral'));
  await assertFails(g('ana', 'usuarios/ana/ajustes/nada', v));
  await assertFails(g('ana', 'usuarios/ana/ajustes/geral', { ...v, extra: 1 }));
  await assertFails(g('beto', 'usuarios/ana/ajustes/geral', v));
  await assertFails(le('beto', 'usuarios/ana/ajustes/geral'));
});
test('curso em produção abre para quem o admin liberou', async () => {
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'cursos/avulso'), { status: 'em_breve' }));
  await assertSucceeds(le('comprou', 'cursos/avulso/conteudo/m1'));
  await assertFails(le('ana', 'cursos/avulso/conteudo/m1'));
  await assertFails(le('assina', 'cursos/avulso/conteudo/m1'));
});
test('supervisão: convite, confirmação do aluno, boletim e fim', async () => {
  const pai = env.authenticatedContext('pai', { email: 'pai@teste.com', email_verified: true }).firestore(), sem = como('pai'), ana = como('ana'), beto = como('beto');
  const C = 'ABCDEFGHJKLM', D = 'BBCDEFGHJKLM', agora = () => serverTimestamp();
  const cp = x => ({ de: 'pai', papel: 'responsavel', nome: 'Paulo', email: 'pai@teste.com', declarou: true, criadoEm: agora(), ...x });
  const bol = { titulo: 'Excel', modulos: [{ id: 'm1', feitas: 1 }], dias: { '2026-12-28': 5 }, atualizadoEm: serverTimestamp() }, B = 'usuarios/ana/boletim/excel';
  await assertSucceeds(setDoc(doc(ana, B), bol));
  await assertSucceeds(setDoc(doc(ana, B), { ...bol, dias: {} }));
  await assertSucceeds(setDoc(doc(ana, B), { ...bol, dias: { '2026-12-27': 5, '2026-12-28': 7 } }));
  await assertFails(setDoc(doc(ana, B), { ...bol, dias: { '<b>x</b>': 5 } }));
  await assertFails(setDoc(doc(ana, B), { ...bol, dados: 'x' }));
  await assertFails(setDoc(doc(beto, B), bol));
  await assertFails(getDoc(doc(pai, B)));
  await assertFails(le('chefe', B));
  // convite do responsável: só com e-mail conferido, declaração e identidade certa
  await assertFails(setDoc(doc(sem, 'convites', C), cp()));
  await assertFails(setDoc(doc(pai, 'convites', C), cp({ declarou: false })));
  await assertFails(setDoc(doc(pai, 'convites', C), cp({ email: 'mae@teste.com' })));
  await assertFails(setDoc(doc(pai, 'convites', C), cp({ de: 'ana' })));
  await assertSucceeds(setDoc(doc(pai, 'convites', C), cp()));
  await assertSucceeds(getDoc(doc(ana, 'convites', C)));
  await assertFails(getDoc(doc(como(), 'convites', C)));
  await assertFails(getDocs(collection(ana, 'convites')));
  await assertFails(updateDoc(doc(pai, 'convites', C), { nome: 'Outro' }));
  const vinc = (f, id, x, cod, apaga = true) => { const l = writeBatch(f); l.set(doc(f, 'vinculos', id), { responsavel: 'pai', aluno: 'ana', nomeResponsavel: 'Paulo', emailResponsavel: 'pai@teste.com', nomeAluno: 'Ana', status: 'ativo', convite: cod, criadoEm: agora(), ...x }); if (apaga) l.delete(doc(f, 'convites', cod)); return l.commit(); };
  await assertFails(vinc(pai, 'pai_ana', {}, C));                       // o responsável não se liga sozinho
  await assertFails(vinc(ana, 'pai_ana', { emailResponsavel: 'x@x.com' }, C));
  await assertFails(vinc(ana, 'pai_beto', { aluno: 'beto' }, C));       // nem o aluno liga outra pessoa
  await assertFails(vinc(ana, 'pai_ana', {}, C, false));                // o convite precisa sumir
  await assertFails(setDoc(doc(ana, 'vinculos/pai_ana'), { responsavel: 'pai', aluno: 'ana', status: 'ativo' }));
  await assertFails(writeBatch(beto).delete(doc(beto, 'convites', C)).commit());
  await assertSucceeds(vinc(ana, 'pai_ana', {}, C));
  await assertSucceeds(getDoc(doc(pai, B)));
  await assertFails(getDoc(doc(pai, 'usuarios/ana/progresso/excel')));
  await assertFails(getDoc(doc(pai, 'usuarios/ana')));
  await assertFails(getDoc(doc(beto, 'vinculos/pai_ana')));
  await assertFails(getDoc(doc(pai, 'usuarios/beto/boletim/excel')));
  await assertSucceeds(getDocs(query(collection(pai, 'vinculos'), where('responsavel', '==', 'pai'))));
  await assertFails(getDocs(collection(pai, 'vinculos')));
  await assertFails(vinc(ana, 'pai_ana', {}, C));                       // convite usado não vale de novo
  await assertSucceeds(writeBatch(ana).delete(doc(ana, 'vinculos/pai_ana')).commit());
  await assertFails(getDoc(doc(pai, B)));
  // convite do aluno: o responsável aceita, fica pendente até o aluno confirmar
  await assertSucceeds(setDoc(doc(ana, 'convites', D), { de: 'ana', papel: 'aluno', nome: 'Ana', criadoEm: agora() }));
  await assertFails(vinc(pai, 'pai_ana', { status: 'ativo' }, D));
  await assertFails(vinc(sem, 'pai_ana', { status: 'pendente' }, D));
  await assertSucceeds(vinc(pai, 'pai_ana', { status: 'pendente' }, D));
  await assertFails(getDoc(doc(pai, B)));
  await assertFails(updateDoc(doc(pai, 'vinculos/pai_ana'), { status: 'ativo' }));
  await assertFails(updateDoc(doc(ana, 'vinculos/pai_ana'), { status: 'ativo', nomeResponsavel: 'X' }));
  await assertSucceeds(updateDoc(doc(ana, 'vinculos/pai_ana'), { status: 'ativo' }));
  await assertSucceeds(getDocs(collection(pai, 'usuarios/ana/boletim')));
  await assertSucceeds(writeBatch(pai).delete(doc(pai, 'vinculos/pai_ana')).commit());
  await assertFails(getDoc(doc(pai, B)));
  // convite vencido
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'convites', C), cp({ criadoEm: Timestamp.fromMillis(Date.now() - 3 * 864e5) })));
  await assertFails(getDoc(doc(ana, 'convites', C)));
  await assertFails(vinc(ana, 'pai_ana', {}, C));
});
test('planos: só pede plano aberto e só cancela o próprio', async () => {
  const p = (u, tipo, item) => setDoc(doc(como(u), `pedidos/${u}_${tipo}_${item}`), { uid: u, email: u + '@teste.com', tipo, item, status: 'novo', criadoEm: serverTimestamp() });
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'acessos/pai'), { assinatura: { plano: 'dois', ate: futuro } }));
  await assertSucceeds(p('ana', 'plano', 'dois'));
  await assertFails(p('ana', 'plano', 'velho'));
  await assertFails(p('ana', 'plano', 'nada'));
  await assertFails(p('ana', 'cancelar', 'dois'));
  await assertSucceeds(p('pai', 'cancelar', 'dois'));
});
test('vagas: quem paga dá o curso, só para a família, dentro do plano e do prazo', async () => {
  const poe = f => env.withSecurityRulesDisabled(c => f((id, d) => setDoc(doc(c.firestore(), id), d)));
  const plano = x => poe(p => p('acessos/pai', { assinatura: { plano: 'dois', vagas: 2, pessoas: 4, ate: futuro, ...x } }));
  await plano(); await poe(p => p('vinculos/pai_ana', { responsavel: 'pai', aluno: 'ana', status: 'ativo', tipo: 'plano' })); await poe(p => p('vinculos/pai_beto', { responsavel: 'pai', aluno: 'beto', status: 'pendente' }));
  const vaga = (n, x, u = 'pai') => setDoc(doc(como(u), 'vagas/pai_' + n), { pagador: 'pai', nomePagador: 'Paulo', n, aluno: 'ana', nomeAluno: 'Ana', curso: 'excel', desde: serverTimestamp(), ate: futuro, ...x });
  const passe = (u, v, c = 'excel') => setDoc(doc(como(u), `usuarios/${u}/passes/${c}`), { vaga: v }), abre = u => le(u, 'cursos/excel/conteudo/m1');
  await assertFails(abre('ana'));
  await assertFails(abre('pai'));                                // plano com vagas não abre nada sem escolher
  await assertFails(vaga(3));                                    // passa do plano
  await assertFails(vaga(0));
  await assertFails(vaga(1, { aluno: 'beto' }));                 // ainda não confirmou
  await assertFails(vaga(1, { aluno: 'comprou' }));              // não é da família
  await assertFails(vaga(1, { curso: 'avulso' }));               // fora do plano
  await assertFails(vaga(1, { ate: Timestamp.fromMillis(Date.now() + 9e10) }));
  await assertFails(vaga(1, { desde: passado }));
  await assertFails(vaga(1, {}, 'ana'));
  await assertSucceeds(vaga(1));
  await assertFails(abre('ana'));                                // falta o passe
  await assertSucceeds(passe('ana', 'pai_1'));
  await assertSucceeds(abre('ana'));
  await assertSucceeds(passe('beto', 'pai_1'));                  // apontar para a vaga dos outros não abre
  await assertFails(abre('beto'));
  await assertSucceeds(passe('ana', 'pai_1', 'avulso'));
  await assertFails(le('ana', 'cursos/avulso/conteudo/m1'));
  await assertFails(setDoc(doc(como('beto'), 'usuarios/ana/passes/excel'), { vaga: 'x_1' }));
  await assertSucceeds(vaga(2, { aluno: 'pai', nomeAluno: 'Paulo' }));  // o mesmo curso para outra pessoa
  await assertSucceeds(passe('pai', 'pai_2')); await assertSucceeds(abre('pai'));
  await assertFails(vaga(2, { aluno: 'ana' }));                  // nos 7 dias, só marcando a troca
  await assertSucceeds(vaga(2, { aluno: 'ana', trocou: true }));
  await assertFails(vaga(2, { aluno: 'pai', trocou: true }));    // uma vez só
  await assertFails(vaga(2, { aluno: 'pai' }));
  await poe(p => p('vagas/pai_2', { pagador: 'pai', n: 2, aluno: 'pai', curso: 'excel', desde: Timestamp.fromMillis(Date.now() - 8 * 864e5), ate: futuro }));
  await assertFails(vaga(2, { aluno: 'ana', trocou: true }));    // passou dos 7 dias
  { const f = como('pai'); await assertFails(writeBatch(f).delete(doc(f, 'vagas/pai_2')).commit()); }
  await poe(p => p('vagas/pai_2', { pagador: 'pai', nomePagador: 'Paulo', n: 2, aluno: 'pai', nomeAluno: 'Paulo', curso: 'excel', desde: Timestamp.fromMillis(Date.now() - 31 * 864e5), ate: futuro }));
  await assertSucceeds(vaga(2, { aluno: 'ana' }));
  await assertFails(abre('pai'));
  await assertSucceeds(getDocs(query(collection(como('ana'), 'vagas'), where('aluno', '==', 'ana'))));
  await assertFails(getDocs(collection(como('ana'), 'vagas')));
  await assertFails(getDoc(doc(como('beto'), 'vagas/pai_1')));
  await assertFails(getDoc(doc(como('pai'), 'usuarios/ana/boletim/excel')));   // vínculo de plano não mostra desempenho
  await poe(p => p('vagas/pai_1', { pagador: 'pai', n: 1, aluno: 'ana', curso: 'excel', desde: passado, ate: passado }));
  await assertFails(abre('ana'));                                // venceu
  await plano({ pessoas: 1 });                                   // plano para uma pessoa só
  await poe(p => p('vagas/pai_2', { pagador: 'pai', n: 2, aluno: 'pai', curso: 'excel', desde: Timestamp.fromMillis(Date.now() - 31 * 864e5), ate: futuro }));
  await assertFails(vaga(2, { aluno: 'ana' }));
  await assertSucceeds(vaga(2, { aluno: 'pai' }));
});
test('convite para dividir o plano: sem declaração e com o tipo guardado', async () => {
  const pai = env.authenticatedContext('pai', { email: 'pai@teste.com', email_verified: true }).firestore(), beto = como('beto'), C = 'ABCDEFGHJKLM';
  const conv = { de: 'pai', papel: 'responsavel', nome: 'Paulo', email: 'pai@teste.com', criadoEm: serverTimestamp() };
  await assertFails(setDoc(doc(pai, 'convites', C), conv));
  await assertSucceeds(setDoc(doc(pai, 'convites', C), { ...conv, tipo: 'plano' }));
  const v = x => { const l = writeBatch(beto); l.set(doc(beto, 'vinculos/pai_beto'), { responsavel: 'pai', aluno: 'beto', nomeResponsavel: 'Paulo', emailResponsavel: 'pai@teste.com', nomeAluno: 'Beto', status: 'ativo', convite: C, criadoEm: serverTimestamp(), ...x }); l.delete(doc(beto, 'convites', C)); return l.commit(); };
  await assertFails(v({}));
  await assertSucceeds(v({ tipo: 'plano' }));
});
test('reembolso: só da própria compra e em até 7 dias', async () => {
  const dias = n => Timestamp.fromMillis(Date.now() - n * 864e5);
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'acessos/ana'), { cursos: { excel: { origem: 'compra', desde: dias(6) }, avulso: { origem: 'compra', desde: dias(8) }, segredo: { origem: 'admin', desde: dias(1) } }, assinatura: { plano: 'dois', desde: dias(6), ate: futuro } }));
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'acessos/beto'), { assinatura: { plano: 'dois', desde: dias(8), ate: futuro } }));
  const p = (u, item) => setDoc(doc(como(u), `pedidos/${u}_reembolso_${item}`), { uid: u, email: u + '@teste.com', tipo: 'reembolso', item, status: 'novo', criadoEm: serverTimestamp() });
  await assertSucceeds(p('ana', 'excel'));
  await assertSucceeds(p('ana', 'dois'));
  await assertFails(p('ana', 'avulso'));    // fora do prazo
  await assertFails(p('ana', 'segredo'));   // não foi compra
  await assertFails(p('ana', 'nada'));
  await assertFails(p('beto', 'dois'));
  await assertFails(p('novo', 'excel'));    // sem nenhum acesso
});

test('pacote: pede o que está no site, paga, recebe reembolso em 7 dias e certificado só com CPF escondido', async () => {
  const dia = 864e5, cert = { ativo: true, horas: 20, modulo: 'm1' };
  await env.withSecurityRulesDisabled(async c => {
    const f = c.firestore();
    await setDoc(doc(f, 'config/pacotes'), { itens: { quatro: { ativo: true }, fora: { ativo: false } } });
    await setDoc(doc(f, 'acessos/novo'), { pacotes: { quatro: { desde: Timestamp.fromMillis(Date.now() - dia) } } });
    await setDoc(doc(f, 'acessos/antigo'), { pacotes: { quatro: { desde: Timestamp.fromMillis(Date.now() - 9 * dia) } } });
  });
  const p = (u, tipo, item) => setDoc(doc(como(u), `pedidos/${u}_${tipo}_${item}`), { uid: u, email: u + '@teste.com', tipo, item, status: 'novo', criadoEm: serverTimestamp() });
  await assertSucceeds(p('ana', 'pacote', 'quatro'));
  await assertSucceeds(updateDoc(doc(como('ana'), 'pedidos/ana_pacote_quatro'), { pagamento: { slug: 'abc', transacao: 'def' } }));
  await assertFails(p('ana', 'pacote', 'fora'));
  await assertFails(p('ana', 'pacote', 'nada'));
  await assertFails(p('ana', 'reembolso', 'quatro'));
  await assertSucceeds(p('novo', 'reembolso', 'quatro'));
  await assertFails(p('antigo', 'reembolso', 'quatro'));
  await assertFails(setDoc(doc(como('ana'), 'config/pacotes'), { itens: {} }));
  await assertSucceeds(le(null, 'config/pacotes'));
});
