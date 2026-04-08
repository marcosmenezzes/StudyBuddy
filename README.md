# StudyBuddyHub

O StudyBuddyHub nasceu com um objetivo simples: concentrar em um unico sistema o essencial para organizar rotina, estudos e compromissos. A ideia do projeto e ajudar minha namorada a ter um lugar unico para acompanhar materias, tarefas, resumos, revisoes e eventos sem depender de varias ferramentas separadas.

O frontend foi construido com Lovable e evoluido localmente com React. O backend foi desenvolvido em .NET com Web API, Entity Framework Core, SQL Server, autenticacao JWT e suporte a geracao de material de estudo com IA.

## Visao geral

O sistema reune os recursos basicos de organizacao academica em uma unica aplicacao:

- dashboard com resumo do ambiente
- cadastro e acompanhamento de materias
- gerenciamento de tarefas por materia
- calendario de provas, aulas e compromissos
- criacao e edicao de resumos
- decks de flashcards para revisao
- geracao assistida por IA de flashcards e perguntas de estudo a partir de um resumo
- autenticacao com login e areas protegidas

## Stack

### Frontend

- Lovable como base de geracao inicial da interface
- React 18
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- TanStack React Query
- React Router

### Backend

- .NET Web API
- ASP.NET Core Identity
- JWT Bearer Authentication
- Entity Framework Core
- SQL Server
- Swagger
- Integracao com Ollama e provider remoto para IA

## Estrutura do repositorio

```text
StudyBuddyHub.Domain/       Regras de dominio e entidades
StudyBuddyHub.Infra.Data/   Contexto, mapeamentos, migrations e repositorios
StudyBuddyHub.WebApi/       API, autenticacao, seeds, configuracoes e servicos
StudyBuddyHub.Front/        Aplicacao frontend feita com Lovable + React
```

## Funcionalidades principais

### 1. Dashboard

Tela inicial com visao rapida de:

- materias ativas
- tarefas concluidas e pendentes
- quantidade de resumos
- proximos eventos

### 2. Materias

Cada materia pode conter:

- nome
- periodo
- professor
- descricao
- cor de identificacao

### 3. Tarefas

Permite organizar estudos com:

- titulo e descricao
- data limite
- prioridade
- tipo de tarefa
- marcacao de concluida

### 4. Resumos

Os resumos sao o centro do fluxo de estudo:

- vinculados a uma materia
- com titulo, resumo curto, conteudo completo, tags e template
- usados como base para gerar material complementar com IA

### 5. Flashcards e perguntas de estudo

A partir de um resumo, a API pode:

- gerar um deck automaticamente
- criar flashcards de revisao
- montar perguntas sugeridas de estudo
- criar uma tarefa de estudo relacionada ao resumo

Esse fluxo foi pensado para transformar conteudo escrito em revisao pratica com menos trabalho manual.

### 6. Calendario

Permite registrar eventos como:

- provas
- aulas
- entregas
- compromissos academicos

### 7. Autenticacao

O sistema possui login com JWT e rotas protegidas no frontend e no backend.

## Endpoints principais da API

Rotas disponiveis na Web API:

- `POST /api/auth/login`
- `GET|POST|PUT|DELETE /api/subjects`
- `GET|POST|PUT|PATCH|DELETE /api/tasks`
- `GET|POST|PUT|DELETE /api/events`
- `GET|POST|PUT|DELETE /api/summaries`
- `POST /api/summaries/{id}/study-material`
- `GET|POST|PUT|DELETE /api/decks`
- `GET|POST|PUT|DELETE /api/flashcards`

Swagger disponivel em:

```text
/swagger
```

## Como rodar localmente

### Requisitos

- .NET SDK
- Node.js + npm
- SQL Server
- opcional: Ollama rodando localmente para a geracao por IA

### 1. Backend

Entre na pasta da API:

```powershell
cd StudyBuddyHub.WebApi
```

Configure o `appsettings.json` ou `appsettings.Development.json` com:

- string de conexao do SQL Server
- configuracao JWT
- configuracao opcional do usuario admin seed
- configuracao do Ollama ou provider remoto

Execute a API:

```powershell
dotnet run
```

Ao subir, a aplicacao:

- aplica migrations automaticamente
- cria roles padrao
- cria um usuario administrador seed somente se a senha estiver configurada
- popula dados iniciais se o banco estiver vazio

Exemplo de configuracao:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=localhost;Database=StudyBuddyHub;User ID=sa;Password=YourStrong@Passw0rd;TrustServerCertificate=true;Encrypt=True;"
  },
  "Jwt": {
    "Issuer": "StudyBuddyHub",
    "Audience": "StudyBuddyHub.Frontend",
    "Key": "ChangeThisJwtKeyBeforeDeploying_StudyBuddyHub_2026"
  },
  "SeedAdmin": {
    "Email": "admin@studybuddyhub.local",
    "FullName": "Administrador Padrao"
  }
}
```

Para criar o admin seed, configure a senha fora do `appsettings.json` versionado, por exemplo em `appsettings.Development.json`:

```json
{
  "SeedAdmin": {
    "Password": "SuaSenhaForteAqui"
  }
}
```

### 2. Frontend

Entre na pasta do frontend:

```powershell
cd StudyBuddyHub.Front
npm install
```

Se necessario, defina a URL da API:

```powershell
$env:VITE_API_BASE_URL="https://localhost:xxxx"
```

Inicie o frontend:

```powershell
npm run dev
```

## IA no projeto

O StudyBuddyHub possui uma camada de geracao de material de estudo que pode trabalhar com:

- Ollama local
- provider remoto
- modo hibrido

O objetivo dessa parte e transformar um resumo em material mais acionavel, como revisoes curtas, flashcards e perguntas guiadas.

## Observacoes importantes

- o frontend atual foi iniciado com Lovable, mas hoje faz parte da arquitetura do projeto como aplicacao React independente
- o backend concentra autenticacao, persistencia e regras principais
- antes de publicar o projeto, revise credenciais e segredos de `appsettings`
- nao suba credenciais reais de banco, JWT ou usuario administrador para o repositorio
- arquivos gerados como `bin`, `obj`, `node_modules`, `dist` e `.codex-build` nao devem ser versionados

## Proximo passo natural do projeto

Algumas evolucoes que combinam com a proposta:

- multiusuario com dados isolados por conta
- notificacoes de tarefas e eventos
- repeticao espacada para flashcards
- busca global mais forte por materia, resumo e tarefa
- deploy integrado do frontend e backend

## Motivacao

Mais do que um sistema de estudos, este projeto e uma tentativa de simplificar a rotina de quem precisa dar conta de varias frentes ao mesmo tempo. A proposta do StudyBuddyHub e ser um hub unico, pratico e pessoal para organizar o que importa.
