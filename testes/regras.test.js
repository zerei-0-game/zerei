import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, getDocs, collection, query, where, serverTimestamp, Timestamp } from 'firebase/firestore';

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
