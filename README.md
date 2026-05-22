# 📚 StudyBuddyHub

StudyBuddyHub was created with a simple goal: to bring together everything needed to organize study routines, academic tasks, and daily commitments into a single platform. The idea behind the project is to help my girlfriend have one centralized place to manage subjects, tasks, summaries, reviews, and events without depending on multiple separate tools.

The frontend was initially built with Lovable and later evolved locally using React. The backend was developed with .NET Web API, Entity Framework Core, SQL Server, JWT authentication, and AI-powered study material generation support.

---

## 📖 Overview

The system combines essential academic organization tools into a single application:

- dashboard with a quick overview of the environment
- subject management and tracking
- task management by subject
- calendar for exams, classes, and events
- summary creation and editing
- flashcard decks for review
- AI-assisted flashcard and study question generation based on summaries
- authentication with protected frontend and backend routes

---

## 🛠️ Stack

### Frontend

- Lovable as the initial interface generation base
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
- Integration with Ollama and remote AI providers

---

## 📁 Repository Structure

```text
StudyBuddyHub.Domain/       Domain rules and entities
StudyBuddyHub.Infra.Data/   Context, mappings, migrations, and repositories
StudyBuddyHub.WebApi/       API, authentication, seeds, configurations, and services
StudyBuddyHub.Front/        Frontend application built with Lovable + React
```

---

## 🚀 Main Features

### 1. Dashboard

Home screen with a quick overview of:

- active subjects
- completed and pending tasks
- number of summaries
- upcoming events

---

### 2. Subjects

Each subject can contain:

- name
- semester/period
- professor
- description
- identification color

---

### 3. Tasks

Allows study organization with:

- title and description
- due date
- priority
- task type
- completion tracking

---

### 4. Summaries

Summaries are the core of the study workflow:

- linked to a subject
- includes title, short summary, full content, tags, and template
- used as a base for AI-generated complementary study material

---

### 5. Flashcards and Study Questions

Based on a summary, the API can:

- automatically generate a deck
- create review flashcards
- generate suggested study questions
- create a related study task

This workflow was designed to transform written content into practical review material with minimal manual effort.

---

### 6. Calendar

Allows users to register events such as:

- exams
- classes
- assignments
- academic commitments

---

### 7. Authentication

The system includes JWT-based authentication with protected routes on both frontend and backend.

---

## 🔌 Main API Endpoints

Available routes in the Web API:

- `POST /api/auth/login`
- `GET|POST|PUT|DELETE /api/subjects`
- `GET|POST|PUT|PATCH|DELETE /api/tasks`
- `GET|POST|PUT|DELETE /api/events`
- `GET|POST|PUT|DELETE /api/summaries`
- `POST /api/summaries/{id}/study-material`
- `GET|POST|PUT|DELETE /api/decks`
- `GET|POST|PUT|DELETE /api/flashcards`

Swagger documentation available at:

```text
/swagger
```

---

## 💾 Running Locally

### Requirements

- .NET SDK
- Node.js + npm
- SQL Server
- Optional: Ollama running locally for AI generation

---

### 1. Backend

Navigate to the API folder:

```powershell
cd StudyBuddyHub.WebApi
```

Configure `appsettings.json` or `appsettings.Development.json` with:

- SQL Server connection string
- JWT configuration
- optional admin seed configuration
- Ollama or remote provider configuration

Run the API:

```powershell
dotnet run
```

When the application starts, it will:

- automatically apply migrations
- create default roles
- create a seed administrator user only if the password is configured
- populate initial data if the database is empty

Example configuration:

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
    "FullName": "Default Administrator"
  }
}
```

To create the seed admin user, configure the password outside the versioned `appsettings.json`, for example in `appsettings.Development.json`:

```json
{
  "SeedAdmin": {
    "Password": "YourStrongPasswordHere"
  }
}
```

---

### 2. Frontend

Navigate to the frontend folder:

```powershell
cd StudyBuddyHub.Front
npm install
```

If necessary, define the API URL:

```powershell
$env:VITE_API_BASE_URL="https://localhost:xxxx"
```

Start the frontend:

```powershell
npm run dev
```

---

## 🤖 AI Features

StudyBuddyHub includes a study material generation layer that can work with:

- local Ollama
- remote providers
- hybrid mode

The goal of this module is to transform summaries into more actionable study material, such as short reviews, flashcards, and guided study questions.

---

## ⚠️ Important Notes

- the current frontend was initially generated with Lovable, but it is now part of the project architecture as an independent React application
- the backend centralizes authentication, persistence, and core business rules
- before deploying the project, review credentials and secrets stored in `appsettings`
- never upload real database credentials, JWT secrets, or administrator accounts to the repository
- generated folders such as `bin`, `obj`, `node_modules`, `dist`, and `.codex-build` should not be versioned

---

## 🔮 Natural Next Steps

Some improvements that fit the project vision:

- multi-user support with isolated account data
- task and event notifications
- spaced repetition for flashcards
- stronger global search across subjects, summaries, and tasks
- integrated frontend and backend deployment

---

## ❤️ Motivation

More than just a study system, this project is an attempt to simplify the routine of someone who needs to manage multiple responsibilities at the same time. The purpose of StudyBuddyHub is to be a single, practical, and personal hub for organizing what truly matters.
