# StudyLoop

**An AI study companion that explains, quizzes and tracks understanding, grounded in the student's own lectures.**

A student pastes a lecture. StudyLoop extracts its key concepts (each with a **verbatim quote** from the lecture as proof), explains them in several styles, builds quizzes, measures **how well the student understands each concept**, and schedules reviews for the concepts they have not understood yet.

The interface is Arabic (RTL) and handles lectures that mix Arabic with English technical terms.

> This project is as much about **making a small local language model trustworthy** as it is about the app. Everything the model produces passes through deterministic checks and an independent verifier model, and the numbers below come from small labelled evaluation sets that live in the repository.

## Features

- **Courses and lectures** with token authentication (Laravel Sanctum) and strict per-user isolation.
- **Concept extraction.** Every concept carries a quote that must exist verbatim in the lecture, otherwise it is rejected.
- **Explanations in four styles** (simple, with an example, analogy, step by step), with a "I didn't understand" button that moves to the next style. Text grounded in the lecture is kept separate from the model's own examples, which are always labelled.
- **Quizzes** (multiple choice and true/false). Each question has an evidence sentence from the lecture, shown after the student answers.
- **Understanding score** per concept and per lecture, weighted towards the most recent answers.
- **Spaced-repetition review mode.** Concepts become due again after an interval that depends on the student's score. The weakest concepts come first, and the question the student last got wrong is preferred.
- **"Report a problem"** on any question removes it from quizzes and from scoring.
- **Background processing** with queues. The UI polls progress.

## How the AI is kept honest

| Principle | How it is applied |
|---|---|
| Prove it with the source | Concepts and quiz evidence must be copied verbatim from the lecture. Matching is done in code, sentence by sentence and in order. |
| Do not generate what you can copy | "True" statements are lecture sentences. "False" statements are minimal-pair edits of a real sentence, accepted only if a verifier finds that they contradict the lecture. |
| Choose in code, let the model write | Code picks the target sentence for each question, shuffles the answer options and rejects duplicates. The model only writes the question and the options. |
| Structure beats instructions | Field order in the JSON schema forces evidence before conclusions. Examples live in their own field and are labelled by the UI, not by the model. |
| An independent verifier | Generation and verification use different models. The verifier runs at temperature 0 and judges claim by claim against the lecture text. |
| Log every rejection | The reason and the rejected draft are stored, so failures can be diagnosed instead of guessed. |

## Architecture

```mermaid
flowchart LR
  UI[React SPA] -->|REST and bearer token| API[Laravel API]
  API --> DB[(PostgreSQL)]
  API -->|dispatch jobs| Q[Database queue]
  Q --> W[Queue worker]
  W -->|OpenAI-compatible API| O[Ollama - local models]
```

```mermaid
flowchart TD
  L[Lecture text] --> C[Split into chunks]
  C --> E[Model extracts concepts and quotes]
  E --> V1{Quote verbatim in the chunk?}
  V1 -- no --> R1[Reject]
  V1 -- yes --> S[(Concepts)]
  S --> G[Generate explanation or question]
  G --> K{Complete and well-formed?}
  K -- no --> R2[Retry with feedback]
  K -- yes --> V2{Independent verifier}
  V2 -- unsupported or contradicted --> R3[Prune, retry or reject]
  V2 -- supported --> U[Shown to the student, labelled as AI]
```

## Evaluation

All numbers come from small labelled sets (`php artisan grounding:test`, `php artisan quiz:eval-options`). Treat them as signals, not benchmarks. Held-out cases were written before the prompts were changed and were never used for tuning.

| Check | Cases | Result |
|---|---|---|
| Grounding verifier (claims and examples) | 7 tuning, 4 held-out | 6/7 tuning, 4/4 held-out |
| Answer-key verifier (multiple choice) | 3 tuning, 2 held-out | 2/3 tuning, 2/2 held-out |
| Concept extraction, one 2.2k-character Arabic/English lecture | 8 concepts | 8 of 8 quotes verbatim |
| Quiz bank for that lecture | 8 concepts | 16 questions generated in about 15 minutes |

Other findings from the iteration log:

- Using the **generator model as its own verifier** missed a contradicting example that a different verifier model caught.
- Grounding explanations on the **surrounding paragraphs** instead of a single quote raised the share of accepted attempts sharply (from about 12% to most concepts passing within two attempts), because the model no longer filled gaps from its own memory.
- Manual review of generated questions found about **1 flawed multiple-choice stem in 6** in a small sample.

## Known limitations

- **The verifier is a filter, not a guarantee.** It let through a conflation between an initial and a current value, a misleading example, and a garbled question stem. This is why every AI example is labelled and why students can report questions.
- **Domain synonyms** (for example "loaded for the first time" versus "after the first render") are not reliably detected, so a distractor can occasionally be equivalent to the correct answer.
- **Questions are mostly recall-level.** True statements are copied sentences, and false ones are easy to spot.
- **Small question bank.** One or two questions per concept, so repeated reviews measure memorisation as well as understanding.
- **Some lecture sentences depend on earlier context** (for example a pronoun). The UI shows the concept title with every question to reduce this.
- **Local models are slow.** Roughly 8 tokens per second for an 8B model on a laptop with 4 GB of VRAM, about one to two minutes per quiz question. Everything runs in background jobs.
- With JSON-schema output, the 12B model sometimes ends a field early. A completeness guard catches it, and the cause has not been identified.
- Tested on a limited set of lectures, mainly one React Hooks lecture. Text input only (no PDF upload yet).
- Bearer tokens are stored in `localStorage`. This is simple but exposed to XSS, which is an accepted trade-off for this project.

## Tech stack

- **Backend:** Laravel 12 (PHP 8.2+), PostgreSQL, Sanctum, database queue
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router (Arabic, RTL)
- **AI:** Ollama with any OpenAI-compatible endpoint. Defaults: `aya-expanse:8b` for concept extraction and `gemma3:12b` for generation and verification. Roles are configured separately, so each can be swapped.

## Getting started

Requirements: PHP 8.2+, Composer, Node 20.19+, PostgreSQL, [Ollama](https://ollama.com). About 16 GB of RAM is recommended. A GPU helps but is optional.

```bash
git clone https://github.com/pierre-salameh/StudyLoop.git
cd StudyLoop

# Backend
cd backend
composer install
cp .env.example .env            # PowerShell: copy .env.example .env
php artisan key:generate
# create a PostgreSQL database named study_platform, then set DB_* in .env
php artisan migrate
php artisan serve               # http://localhost:8000
php artisan queue:work --tries=1   # second terminal

# Models
ollama pull aya-expanse:8b
ollama pull gemma3:12b

# Frontend
cd ../frontend
npm install
npm run dev                     # http://localhost:5173
```

### Configuration (`backend/.env`)

| Variable | Purpose |
|---|---|
| `DB_CONNECTION=pgsql`, `DB_*` | PostgreSQL connection |
| `LLM_BASE_URL` | OpenAI-compatible endpoint, default `http://localhost:11434/v1` |
| `LLM_API_KEY` | Any value for Ollama, a real key for hosted providers |
| `LLM_MODEL` | Model for concept extraction |
| `LLM_EXPLAINER_MODEL` | Model for explanations and quiz generation |
| `LLM_VERIFIER_MODEL` | Independent verifier model |
| `LLM_TIMEOUT` | Request timeout in seconds |
| `DB_QUEUE_RETRY_AFTER` | Must exceed the longest job (quiz building can take an hour) |

Restart `queue:work` after changing code or configuration, because the worker keeps the old code in memory.

### Developer commands

```bash
php artisan lecture:extract 1       # list lectures / extract concepts
php artisan explanation:build 23 simple
php artisan quiz:build 3            # build the question bank (synchronous)
php artisan quiz:show 3             # review generated questions and answer keys
php artisan quiz:stats 3            # answers recorded per concept
php artisan grounding:test          # run the verifier evaluation
php artisan quiz:eval-options       # run the answer-key evaluation
```

## API overview

| Method and path | Purpose |
|---|---|
| `POST /api/register`, `/api/login`, `/api/logout` | Authentication |
| `/api/courses` (resource) | Courses |
| `GET, POST /api/courses/{id}/lectures` | List and add lectures |
| `GET, PUT, DELETE /api/lectures/{id}` | One lecture, with concepts and explanations |
| `POST /api/lectures/{id}/reprocess` | Re-extract concepts |
| `POST /api/concepts/{id}/explanations` | Request an explanation in a given style |
| `POST /api/lectures/{id}/quiz` | Build the question bank in the background |
| `POST /api/lectures/{id}/attempts` | Start a quiz (`mode`: `full` or `review`) |
| `GET /api/attempts/{id}` | Attempt, score and review of answers |
| `POST /api/attempts/{id}/answers` | Answer a question and get feedback with evidence |
| `POST /api/questions/{id}/report` | Report a problematic question |
| `GET /api/lectures/{id}/mastery` | Understanding score and review schedule |

Answers and evidence are never returned with a question. They are revealed only in the response to the student's answer.

## Roadmap

- Automated tests for the verification logic, the mastery calculator and the quiz API
- Demo mode with pre-generated content (a live site cannot call a local model)
- PDF and slide upload
- More question types (fill in the blank, short answer) and harder questions
- Optional hosted-model verifier, and a larger evaluation set

## Licence

Code: MIT. The models have their own licences: Aya Expanse is non-commercial (CC-BY-NC) and Gemma has its own terms. Swap them through `.env` if you need different terms.