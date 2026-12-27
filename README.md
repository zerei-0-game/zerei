# Zerei

Site da Zerei: vitrine, área de membros e admin. É um site estático (GitHub Pages) que usa o Firebase para login e dados.

| Página | O que é |
| --- | --- |
| `index.html` | Vitrine pública |
| `entrar.html` | Login com Google ou e-mail e senha |
| `membros.html` | Meus cursos, vitrine, assinatura, conta e o jogo |
| `admin.html` | Cursos, alunos, pedidos, textos do site e planos |

## Como os dados funcionam

- `cursos/{id}` guarda o que aparece na vitrine. O jogo de cada módulo fica em `cursos/{id}/conteudo/{modulo}` e só abre para quem tem acesso.
- **Nunca coloque conteúdo pago neste repositório**: ele é público. Envie os jogos pelo admin.
- `acessos/{uid}` diz quais cursos e qual assinatura cada aluno tem. Só admin escreve.
- `pedidos` guarda compras, assinaturas, cancelamentos e lista de espera. Ainda não há pagamento automático: o admin confere e libera.
- Para tornar alguém admin, crie no console do Firebase o documento `admins/{uid}` (pode ser vazio), com o UID que aparece em Authentication.

As regras ficam em `firestore.rules`. Depois de mudar, publique no console do Firebase (Firestore > Regras).

## Desenvolvimento

```
npm install
npm run vendor      # recria js/firebase.js
npm test            # regras de segurança
npm run test:fluxo  # site inteiro num navegador, contra os emuladores
```

Em `localhost`, o site usa os emuladores, nunca os dados reais.
