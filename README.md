# Zerei

Site da Zerei: vitrine, área de membros e admin. É um site estático (GitHub Pages) que usa o Firebase para login e dados.

| Página | O que é |
| --- | --- |
| `index.html` | Vitrine pública |
| `entrar.html` | Login com Google ou e-mail e senha |
| `membros.html` | Meus cursos, vitrine, assinatura, conta e o jogo |
| `certificado.html` | Certificado para imprimir e conferir pelo código |
| `admin.html` | Só abre para admin (`js/pagina.js` confere). Cursos, alunos, pedidos, textos do site e planos |

## Como os dados funcionam

- `cursos/{id}` guarda o que aparece na vitrine. O jogo de cada módulo fica em `cursos/{id}/conteudo/{modulo}` e só abre para quem tem acesso.
- **Nunca coloque conteúdo pago neste repositório**: ele é público. Envie os jogos pelo admin.
- `acessos/{uid}` diz quais cursos e qual assinatura cada aluno tem. Só admin escreve.
- `pedidos` guarda compras, assinaturas, cancelamentos e lista de espera. O admin confere e libera ou, com `config/site.automatico` ligado, `servidor/worker.js` (Cloudflare Workers) faz isso sozinho. A regra de liberar existe nos dois: mudou em `js/admin.js`, mude no servidor. As chaves ficam só no painel da Cloudflare.
- `usuarios/{uid}/progresso/{curso}` guarda o progresso, escrito pelo próprio aluno. O jogo conversa com o site por mensagens; o formato está no começo de `js/progresso.js`.
- `certificados/{codigo}` é público para quem tem o código. O progresso vem do navegador do aluno, então alguém com conhecimento técnico pode forjar a conclusão: impedir isso exigiria um servidor.
- Para tornar alguém admin, crie no console do Firebase o documento `admins/{uid}` (pode ser vazio), com o UID que aparece em Authentication.

As regras ficam em `firestore.rules`. Depois de mudar, publique no console do Firebase (Firestore > Regras).

## Desenvolvimento

```
npm install
npm run vendor      # recria js/firebase.js
npm test            # regras de segurança
npm run test:servidor # liberação automática, contra o emulador
npm run test:fluxo  # site inteiro num navegador, contra os emuladores
```

Em `localhost`, o site usa os emuladores, nunca os dados reais.
