# StudyLoop

**An AI study companion that explains, quizzes and tracks understanding, and shows the sentence in your own lecture that proves it.**

<p align="center">
  <img src="docs/screenshots/02-library.png" alt="The library: each course is a book on a shelf, with a mastery ring and a bookmark when concepts are due for review" width="900">
</p>

A student adds a lecture (pasted text, or a PDF read in the browser). StudyLoop extracts the key concepts, each with a **verbatim quote** as proof, explains them in several styles, builds quizzes, measures **how well each concept is understood**, and schedules reviews for what has not stuck yet.

The interface is Arabic (RTL) and handles lectures that mix Arabic with English technical terms.

> This project is as much about **making small local language models trustworthy** as it is about the app. Everything the models produce passes through deterministic checks and an independent verification stage, and the numbers below come from small labelled sets and from audits that live in the repository.

## Demo

- **No public demo yet.** The AI runs on local models, which a hosted site cannot call. A demo mode with pre-generated content is on the roadmap.
- <!-- TODO: add the demo video link here -->

## A tour

**Add a course and its first lecture on one page.** Paste text or drop a PDF. The PDF is read in the browser, with a page range and an editable preview, so noisy pages can be removed before saving.

<p align="center">
  <img src="docs/screenshots/03-new-course.png" alt="New course page with PDF import" width="800">
</p>

**Read the lecture like a book.** The right page is the passage from the lecture with the concept's proof highlighted. The left page is the explanation, with an "I didn't understand" button that moves to another style. The page turn follows Arabic reading order.

<p align="center">
  <img src="docs/screenshots/05-book-concept.png" alt="A spread: the lecture passage with the proof highlighted on the right, the explanation on the left" width="900">
</p>

**See the whole lecture at a glance.** Under the book: the quiz panel with understanding per concept, and a constellation of concepts (star size follows the source passage, colour follows understanding, and a star fades as its review approaches).

<p align="center">
  <img src="docs/screenshots/05-lecture-page.png" alt="Lecture page with the book, the quiz panel and the concept constellation" width="900">
</p>

**Answer, then see the proof.** After each answer the lecture opens at the sentence that settles it.

<p align="center">
  <img src="docs/screenshots/06-quiz-evidence.png" alt="Quiz question answered, with the evidence lens showing the proof in the lecture" width="800">
</p>

**Close the loop.** Results show how understanding moved per concept, and weak concepts come back first in review sessions.

<p align="center">
  <img src="docs/screenshots/07-results.png" alt="Quiz results with understanding change per concept" width="800">
</p>

<details>
<summary>More screens</summary>

<p align="center">
  <img src="docs/screenshots/04-book-cover.png" alt="Book cover and table of contents" width="800">
  <img src="docs/screenshots/01-landing.png" alt="Landing page" width="800">
  <img src="docs/screenshots/08-about.png" alt="About page" width="800">
</p>

</details>

## Features

- **Courses and lectures** with token authentication (Laravel Sanctum) and strict per-user isolation.
- **PDF import in the browser** (pdf.js): page range, editable preview, detection of scanned PDFs, Arabic text normalisation. The file never leaves the browser, only the text the student saves.
- **Concept extraction.** Every concept carries a quote that must exist verbatim in the lecture, otherwise it is rejected.
- **Explanations in four styles** (simple, with an example, analogy, step by step). Text grounded in the lecture is kept apart from the model's own examples, which are always labelled. If no trustworthy explanation can be produced, the app falls back to a verified paraphrase, then to the lecture text itself, and says so.
- **Quizzes** (multiple choice and true/false). Each question has an evidence sentence from the lecture, shown after the answer.
- **Understanding score** per concept and per lecture, weighted towards the most recent answers.
- **Spaced-repetition review.** Concepts come back after an interval that depends on the score (immediately below 40%, then 1, 3 and 7 days). Review sessions put the weakest concepts first and prefer the question the student last got wrong.
- **"Report a problem"** on any question removes it from quizzes and from scoring.
- **Background processing** with queues. The UI polls progress.
- **Resilient UI.** Clear errors when the server is down, redirect to login when a session expires, an error boundary, a 404 page, keyboard shortcuts in the quiz and the book, visible focus rings, a skip link and per-page titles.

## How the AI is kept honest

| Principle | How it is applied |
|---|---|
| Prove it with the source | Concepts and quiz evidence must be copied verbatim from the lecture. Matching is done in code, sentence by sentence and in order. |
| Do not generate what you can copy | "True" statements are lecture sentences. "False" statements are minimal-pair edits of a real sentence, accepted only if a verifier finds that they contradict the lecture. |
| Only real statements become questions | A deterministic filter rejects list items, exercises, questions, code, fragments and truncated lines before any question is built. |
| Choose in code, let the model write | Code picks the target sentence for each question, shuffles the options and rejects duplicates. The model only writes the question and the options. |
| The evidence must support the answer | For multiple choice, the sentence shown to the student must support the correct option on its own, checked by an extra verifier call. |
| Structure beats instructions | Field order in the JSON schema forces evidence before conclusions. Examples live in their own field and are labelled by the UI. |
| An independent verification stage | Generation and verification run as separate stages with different prompts, at temperature 0 for the verifier, and can be assigned different models. |
| Log every rejection | The reason and the rejected draft are stored, so failures can be diagnosed instead of guessed. |
| Audit what is stored | `php artisan quiz:audit` re-checks stored questions and excludes the ones that fail. |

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
  E --> V1{"Quote verbatim in the chunk?"}
  V1 -- no --> R1[Reject]
  V1 -- yes --> S[(Concepts)]
  S --> G[Generate explanation]
  G --> K{"Complete and well-formed?"}
  K -- no --> R2[Retry with feedback]
  K -- yes --> V2{"Verifier: claims supported by the lecture?"}
  V2 -- "unsupported or contradicted" --> R3[Prune, retry, or fall back]
  V2 -- supported --> U[Shown to the student, labelled as AI]
```

```mermaid
flowchart TD
  P[Passage around the concept] --> SP[Split into sentences]
  SP --> F{"Declarative statement? Not code, exercise, question or fragment"}
  F -- no --> X[Skip]
  F -- yes --> T[Target sentence chosen in code]
  T --> M[Model writes the question and options]
  M --> A{"Answer key verified against the passage"}
  A -- no --> RJ[Reject and log the reason]
  A -- yes --> B{"Displayed sentence alone supports the key"}
  B -- no --> RJ
  B -- yes --> QQ[(Question with its evidence)]
```

### Where to look

| Area | Files |
|---|---|
| Concept extraction | `backend/app/Services/ConceptExtractor.php`, `LlmClient.php` |
| Explanations and fallbacks | `ConceptExplainer.php`, `ExplanationBuilder.php`, `PassageLocator.php` |
| Verification | `GroundingChecker.php`, `backend/app/Support/ArabicText.php` |
| Question generation and the statement filter | `QuestionGenerator.php`, `QuizBuilder.php` |
| Understanding and review scheduling | `MasteryCalculator.php`, `ReviewPlanner.php` |
| Question-bank tools | `backend/app/Console/Commands/` (`quiz:*`, `grounding:test`) |
| Book reader and page turn | `frontend/src/components/Book.tsx`, `LectureBook.tsx`, `ExplanationPanel.tsx` |
| Evidence lens and constellation | `frontend/src/lib/evidence.ts`, `constellation.ts`, `components/Constellation.tsx` |
| PDF import | `frontend/src/lib/pdf.ts`, `components/PdfImport.tsx` |

## Evaluation

Small labelled sets and audits, so treat them as signals, not benchmarks. Held-out cases were written before the prompts were changed and were never used for tuning.

| Check | Cases | Result |
|---|---|---|
| Grounding verifier (claims and examples), `grounding:test` | 7 tuning, 4 held-out | 6/7 tuning, 4/4 held-out |
| Answer-key verifier (multiple choice), `quiz:eval-options` | 3 tuning, 2 held-out | 2/3 tuning, 2/2 held-out |
| Concept extraction, one 2.2k-character Arabic/English lecture | 8 concepts | all quotes verbatim |
| Quiz bank for that lecture | 8 concepts | 16 questions in about 15 minutes (before the evidence check was added, which adds one verifier call per multiple-choice question) |

### Quality follows the quality of the source text

Three real lectures, after the statement filter and the audit:

| Lecture | Source text | Concepts with at least one question | Active questions |
|---|---|---|---|
| Introduction to REST | clean prose | 5 / 5 | 10 |
| Heap sort (university slides as a PDF) | scrambled reading order, code, Persian-variant letters | 5 / 10 | 9 |
| React exercises | code slides and fill-in-the-blank lines | 0 / 13 | 0 |

When a lecture offers no declarative sentences, StudyLoop **builds no questions rather than inventing weak ones**.

<!-- verify: replace with your own manual review of the REST bank -->
A manual read of the clean-prose bank found no flawed question. Three true/false statements were weak: two start with a connective ("and", "so") and read as cut from their context, and one is a compound that is half true.

### What the audit found

The first generated bank (59 questions over the author's first real lectures) contained **20 questions (34%) whose proof was not a declarative statement**: a numbered exercise line ("4- explain useEffect ..."), code lines, number tables and scrambled PDF text. Seventeen came from the two code-heavy or scrambled lectures. The cause was a design gap: "true" statements were copied sentences filtered only by length. A statement filter now runs before any question is built, a stricter second pass found 4 more fragments in 55 questions, and `quiz:audit` is kept as a tool so the check can be repeated at any time.

### Other findings from the iteration log

- Using the **generator model as its own verifier** missed a contradicting example that a different verifier model caught.
- Grounding explanations on the **surrounding paragraphs** instead of a single quote raised the share of accepted attempts sharply (from about 12% to most concepts passing within two attempts), because the model no longer filled gaps from its own memory.
- For multiple choice, the answer key was verified against the whole passage while the student saw only the target sentence as proof, so some questions showed proof that did not support the key. The shown sentence must now support the key on its own.

## Known limitations

- **The verifier is a filter, not a guarantee.** It let through a conflation between an initial and a current value, a misleading example, and a garbled question stem. This is why every AI example is labelled and why students can report questions.
- **Quality follows the source.** Code slides give no questions, and scrambled PDFs give fewer and weaker ones.
- **True/false statements are judged against the lecture, not the world.** The UI says so ("according to the lecture"). An opinion text is quizzed on what the text claims.
- **Some true/false statements lack context** (they start with a connective such as "and" or "so") or are compounds that are half true.
- **Domain synonyms** (for example "loaded for the first time" versus "after the first render") are not reliably detected, so a distractor can occasionally be equivalent to the correct answer.
- **Questions are mostly recall-level**, and the bank is small (one or two questions per concept), so repeated reviews measure memorisation as well as understanding.
- **One sentence can yield two concepts**, which produces near-duplicate questions.
- **Scanned PDFs are not supported** (no OCR). Text extraction varies between Arabic PDFs, so the import preview is editable.
- **Local models are slow.** Roughly 8 tokens per second for an 8B model on a laptop with 4 GB of VRAM, about one to two minutes per quiz question. Everything runs in background jobs.
- With JSON-schema output, the 12B model sometimes ends a field early. A completeness guard catches it, and the cause has not been identified.
- **No automated test suite yet**, and the app was tested on a handful of lectures only.
- Bearer tokens are stored in `localStorage`. This is simple but exposed to XSS, an accepted trade-off for this project.

## Tech stack

- **Backend:** Laravel 12 (PHP 8.2+), PostgreSQL, Sanctum, database queue
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, Motion, pdf.js (Arabic, RTL)
- **AI:** Ollama with any OpenAI-compatible endpoint. Defaults: `aya-expanse:8b` for concept extraction and `gemma3:12b` for generation and verification. Roles are configured separately, so each can be swapped.
- **Type:** Cairo (headings) and IBM Plex Sans Arabic (text), via Fontsource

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
| `LLM_VERIFIER_MODEL` | Model for the verification stage |
| `LLM_TIMEOUT` | Request timeout in seconds |
| `DB_QUEUE_RETRY_AFTER` | Must exceed the longest job (quiz building can take an hour) |

Restart `queue:work` after changing code or configuration, because the worker keeps the old code in memory.

### Developer commands

```bash
php artisan lecture:extract 1         # extract concepts for a lecture
php artisan explanation:build 23 simple
php artisan quiz:build 3              # build the question bank (synchronous)
php artisan quiz:show 3 --active      # review the active questions and answer keys
php artisan quiz:stats 3              # answers recorded per concept
php artisan quiz:audit                # list stored questions whose proof is not a declarative statement
php artisan quiz:audit --fix          # exclude them, then re-run quiz:build to fill the gaps
php artisan grounding:test            # run the verifier evaluation
php artisan quiz:eval-options         # run the answer-key evaluation
```

## API overview

| Method and path | Purpose |
|---|---|
| `GET /api/health` | Health check |
| `POST /api/register`, `/api/login`, `/api/logout` | Authentication |
| `/api/courses` (resource) | Courses, with a per-course mastery ring and due count in the list |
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

- Automated tests, starting with the statement filter, the verification logic, the mastery calculator and the quiz API
- Demo mode with pre-generated content (a live site cannot call a local model)
- "Complete the code" questions for code-heavy lectures, which currently get no questions
- Self-contained rewrites of context-dependent true/false statements, checked for equivalence
- OCR for scanned PDFs, and renaming a lecture from the UI
- An optional hosted-model verifier, and a larger evaluation set
- An Arabic version of this README

## Licence and credits

Code: MIT. The models have their own licences: Aya Expanse is non-commercial (CC-BY-NC) and Gemma has its own terms. Swap them through `.env` if you need different terms. PDF reading uses [pdf.js](https://github.com/mozilla/pdf.js) (Apache-2.0). Cairo and IBM Plex Sans Arabic are under the SIL Open Font License.

Built by [Pierre Salameh](https://github.com/pierre-salameh) as a full-stack portfolio project.