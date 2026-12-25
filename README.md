# EntreSinais

Plataforma educacional gratuita de extensão universitária que apoia escolas públicas e privadas na integração da **Língua Brasileira de Sinais (Libras)** às disciplinas da Educação Básica (Ensino Fundamental I e II e Ensino Médio).

O EntreSinais reúne biblioteca de conteúdos e videoaulas do YouTube, planos de aula, quizzes contextualizados, alfabeto manual (A–Z) e demonstrações visuais em 3D/2D.

> **Aviso importante sobre o intérprete 3D:** o avatar 3D/2D é um material visual de apoio ao estudo e **não substitui intérpretes humanos de Libras nem vídeos produzidos por pessoas surdas**. Sempre utilize as videoaulas de referência e, quando possível, conte com profissionais tradutores/intérpretes e docentes bilíngues.

## Como rodar localmente

### Pré-requisitos
- Node.js (versão 18 ou superior recomendada)
- npm (ou gerenciador equivalente)

### Passo a passo
1. Instale as dependências:
   ```bash
   npm install
   ```
2. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
3. Acesse no navegador: `http://localhost:3000`

### Outros comandos úteis
- **Gerar build de produção:** `npm run build`
- **Visualizar build localmente:** `npm run preview`
- **Checar tipos TypeScript:** `npm run lint`
- **Validar regras de segurança do Firestore (ESLint):** `npx eslint . --max-warnings=0`

## Como configurar o Firebase

O projeto utiliza **Firebase Authentication** (login com Google) e **Cloud Firestore** para controle de acesso por perfil, planos de aula, vídeos complementares e acompanhamento pedagógico.

1. Crie um projeto no [Console do Firebase](https://console.firebase.google.com/).
2. Ative **Authentication** → provedor **Google**.
3. Crie um banco de dados **Cloud Firestore**.
4. Crie (ou atualize) o arquivo `firebase-applet-config.json` na raiz do projeto com as credenciais públicas do seu app Web, usando **placeholders** como no exemplo abaixo (nunca publique chaves privadas nem credenciais de contas de serviço no repositório):
   ```json
   {
     "projectId": "SEU_PROJECT_ID",
     "appId": "SEU_APP_ID",
     "apiKey": "SUA_API_KEY",
     "authDomain": "SEU_PROJECT_ID.firebaseapp.com",
     "firestoreDatabaseId": "(default)",
     "storageBucket": "SEU_PROJECT_ID.firebasestorage.app",
     "messagingSenderId": "SEU_SENDER_ID"
   }
   ```
5. Publique as regras de segurança contidas em `firestore.rules` no seu projeto Firebase (por exemplo, via Firebase CLI com `firebase deploy --only firestore:rules`).
6. No primeiro acesso, garanta que o e-mail do gestor inicial esteja configurado em `BOOTSTRAPPED_GESTOR_EMAILS` (`src/lib/firebase.ts`) e nas regras do Firestore (`firestore.rules`).

Para variáveis de ambiente opcionais de hospedagem, consulte `.env.example` (não inclua chaves reais nesse arquivo).

## Perfis de usuário

O acesso às áreas internas é controlado pelo servidor via Firebase Auth e regras do Firestore, evitando que estudantes visualizem planos ou avaliações antes da liberação docente:

- **Gestor Escolar:** aprova, recusa ou suspende solicitações de acesso; designa quem é **Professor** e quem é **Estudante**; gerencia turmas e acompanha indicadores agregados da escola.
- **Professor:** cria e gerencia planos de aula, vincula vídeos complementares do YouTube na biblioteca e controla manualmente a liberação de planos, quizzes, prática de sinais e biblioteca para os estudantes.
- **Estudante:** acessa apenas os conteúdos e atividades expressamente liberados pelo professor (incluindo quiz, prática de identificação de sinais e alfabeto manual A–Z).

Além dos três perfis autenticados, há um **Modo Visitante** público com aula demonstrativa, questões de exemplo e catálogo completo de fontes, legislação e referências audiovisuais.

## Créditos e revisão

> Preencha esta seção com as informações da equipe e da revisão linguística/pedagógica.

- **Coordenação do projeto:** _[Preencher]_
- **Desenvolvimento:** _[Preencher]_
- **Instituição / Curso / Extensão:** _[Preencher]_
- **Revisão linguística em Libras:** _[Preencher]_
- **Revisão pedagógica / acessibilidade:** _[Preencher]_
- **Contato:** _[Preencher]_
