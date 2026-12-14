# OpsPilot — Intelligent Cloud Operations & Reliability Workspace

> **Detect. Understand. Resolve. Prevent.**

OpsPilot is a MERN application where engineers investigate production problems in one workspace. They register services and their dependencies, compare expected and actual configuration, upload server logs, and track incidents from detection to the post-incident report.

What makes it different is the **connected investigation**. A config change, the errors it caused and the services it affects are linked into **one incident**. A rule-based engine then explains the likely root cause and suggests the next steps.

> ⚠️ This is an **application-level simulation**. Data is uploaded or entered manually. OpsPilot is **not** connected to real cloud infrastructure.

---

## 1. Problem it solves

When software runs in the cloud, several things can go wrong:

- a server configuration changes unexpectedly,
- an application starts producing errors,
- a service becomes unavailable,
- one failing service affects other connected services,
- engineers struggle to find the root cause,
- the investigation and its fix are poorly documented.

Usually each of these lives in a different tool. OpsPilot brings them together and **connects** them.

## 2. Features

| # | Section | What you can do |
|---|---|---|
| 01 | **Operations Dashboard** | See total, healthy, unhealthy and at-risk services, active incidents, config changes found, deployments in the last 7 days, a 7-day error trend chart and recent activity |
| 02 | **Infrastructure Explorer** | Register services, link them with "depends on" connections, view the dependency graph (SVG), see the blast radius of any service, and open a detail panel with deployment history. An unhealthy service marks everything that depends on it as *potentially affected* |
| 03 | **Configuration Intelligence** | Paste or upload an expected and an actual config (JSON, YAML or .env). The app shows added, removed and changed keys with a severity for each, masks secrets, gives a risk score from 0 to 100 and saves every comparison to history |
| 04 | **Log Intelligence** | Upload `.log` / `.txt` files. Each line is read for time, level and message, similar errors are grouped by fingerprint, and you can filter by severity, see how often each group happens and get a suggested cause with steps |
| 05 | **Incident Center** | Create incidents from your findings, link config comparisons and error groups, assign an engineer, move the status Open → Investigating → Resolved, keep a timeline of notes, record the resolution and produce a post-incident report (Markdown download or print) |
| 06 | **Intelligence & Recommendations** | Rule-based root-cause ranking, correlation between config changes and errors, troubleshooting steps, preventive actions, suspicious patterns nobody is tracking yet, and lessons from resolved incidents |
| — | **Auth & roles** | Email/password login with JWT. **Admin** manages users, roles and the demo reset. **Engineer** can do all investigation work. **Reviewer** is read-only, and the server enforces this, not just the UI |
| — | **Activity history** | An audit log of every important action: who did what, and when |
| — | **Optional AI summary** | A plain-language incident summary. Everything else works without it |

## 3. Technologies

- **MongoDB** with **Mongoose** for schemas, relations (`ref`), indexes and aggregations (error trend)
- **Express 5** for the REST API (native async error handling), **zod** for validation, **multer** for uploads, **jsonwebtoken** and **bcryptjs** for auth, **js-yaml** for YAML parsing
- **React 19** with React Router 7, Tailwind CSS, shadcn/ui (Radix), Recharts, axios, sonner, lucide-react
- **Node.js 20+**, with the built-in `node:test` runner for unit tests

## 4. Architecture

```
React (frontend/)                         Node.js + Express (backend/src)
┌──────────────────────────────┐  REST   ┌────────────────────────────────────────────┐
│ pages/  Dashboard, Infra,    │ ──────▶ │ routes/ ─▶ middleware/ ─▶ controllers/     │
│   Config, Logs, Incidents,   │  JSON   │   (auth, role check, zod validation)       │
│   Recommendations, Users     │ ◀────── │                       │                    │
│ components/ feature folders  │         │                       ▼                    │
│ hooks/ useAuth, useFetch     │         │ services/  ◀── processing engine           │
│ services/api.js (axios)      │         │   logParser · configDiff · riskEngine      │
└──────────────────────────────┘         │   impactAnalyzer · incidentAnalyzer        │
                                         │   reportGenerator · aiService (optional)   │
                                         │                       │                    │
                                         │ models/ (Mongoose) ───▶ MongoDB            │
                                         │ Users · Services · Deployments · Config    │
                                         │ Comparisons · LogUploads · Incidents ·     │
                                         │ Activity                                   │
                                         └────────────────────────────────────────────┘
```

### Backend structure

```
backend/
├── src/
│   ├── config/         env.js (fails fast on missing vars), db.js, constants.js
│   ├── models/         User, Service, Deployment, ConfigComparison, LogUpload, Incident, Activity
│   ├── controllers/    auth, user, service, config, log, incident, dashboard, demo
│   ├── routes/         index.js (one readable route table)
│   ├── middleware/     auth (authenticate / authorize), validate (zod), upload (multer), errorHandler
│   ├── validators/     schemas.js (all request schemas)
│   ├── services/       logParser, configDiff, riskEngine, impactAnalyzer, incidentAnalyzer,
│   │                   knowledgeBase, reportGenerator, aiService, seedService, demoData, activityService
│   ├── utils/          ApiError.js
│   ├── app.js          Express app (no listen, so it is testable)
│   └── server.js       connect DB → seed demo users → listen
├── tests/              unit tests for parser, diff, risk, impact and analysis (node:test)
└── server.py           hosting glue for the Emergent preview only (see "Hosting note")
```

### Key design decisions

- **Deterministic analysis first.** Root-cause suggestions come from documented rules, so the app works even when no AI API is available.
- **One error format.** Every failure returns `{ "error": { "code", "message", "details?" } }`. `details` lists field-level validation errors, which the UI shows next to each input.
- **Authorization on the server.** `canWrite` / `adminOnly` middleware protects every mutating route. The UI only mirrors those rules (locked buttons, read-only banner).
- **Pure processing services.** `logParser`, `configDiff`, `riskEngine`, `impactAnalyzer` and `incidentAnalyzer` are plain functions with no database access, which makes them easy to unit-test.

### How the "intelligence" works

| Engine | Rule |
|---|---|
| **Log fingerprint** | Replace the parts that change (UUIDs, IPs, hex, hashes, `id=…`, quoted strings, numbers, mixed IDs) with placeholders. Lines with the same level and fingerprint form one group |
| **Error knowledge base** | Regex rules map messages to categories (connectivity, timeout, dns, auth, memory, pool, tls, disk, application), each with a cause and steps |
| **Config severity** | Secrets, host, port, URL and DB keys are **high**. Security, capacity, timeout and pool keys are **medium** (raised to high if set to `0`, `false` or `*`). Everything else is **low** (a removed key is at least medium) |
| **Config risk** | Σ(high 30, medium 12, low 4), capped at 100. Levels: ≥70 critical, ≥40 high, ≥15 medium |
| **Impact** | Breadth-first search over reverse dependency edges from every unhealthy service |
| **Correlation** | A config change is linked to an error group if (a) the **new value appears in the error message** (e.g. `5433`) or (b) the change category matches the error category (connection → connectivity, timeout, dns, pool) |
| **Incident risk** | Severity base + 25% of config risk + log₂(errors) × 4 (max 20) + 5 per affected service (max 15) + 10 if strongly correlated |

## 5. Setup & installation

Prerequisites: **Node.js 20+**, **Yarn**, and **MongoDB** (local or Atlas).

```bash
git clone <your-repo-url> opspilot && cd opspilot

# Backend
cd backend
yarn install
cp .env.example .env    # then edit the values
```

`backend/.env`:

```
MONGO_URL=mongodb://localhost:27017
DB_NAME=opspilot
NODE_PORT=8002
CORS_ORIGINS=*
JWT_SECRET=change-me-to-a-long-random-string
JWT_EXPIRES_IN=12h
ADMIN_EMAIL=admin@opspilot.dev
ADMIN_PASSWORD=Admin@12345
ENGINEER_EMAIL=engineer@opspilot.dev
ENGINEER_PASSWORD=Engineer@12345
REVIEWER_EMAIL=reviewer@opspilot.dev
REVIEWER_PASSWORD=Reviewer@12345
# Optional, AI summary only:
# LLM_BRIDGE_URL=...   BRIDGE_SECRET=...
```

```bash
# Frontend
cd ../frontend
yarn install
echo "REACT_APP_BACKEND_URL=http://localhost:8002" > .env
```

## 6. Running

```bash
# terminal 1
cd backend && yarn dev        # node --watch src/server.js → http://localhost:8002/api/health

# terminal 2
cd frontend && yarn start     # http://localhost:3000

# unit tests
cd backend && yarn test
```

On first start the API creates the three demo accounts and seeds a sample workspace: 6 services, deployments, a past log and a resolved incident. Admins can restore this state at any time with **Reset demo**.

## 7. Demo walkthrough: "database port changed"

1. Sign in as **Engineer** (`engineer@opspilot.dev` / `Engineer@12345`).
2. **Infrastructure → Register service**: `orders-api`, depends on `orders-db`, used by `api-gateway`.
3. **Config Intelligence → Load sample → Compare**. `database.port` 5432 → 5433 is flagged **high**.
4. **Log Intelligence → Upload sample log**. 24 × `ECONNREFUSED orders-db:<num>` collapse into **one group**, with the suggested cause *"target dependency unreachable — wrong host/port"*.
5. **Infrastructure → orders-db → status: down**. `orders-api` and `api-gateway` become **potentially affected**.
6. **Create incident from this group**, then also link the config comparison. The analysis shows a **high-confidence** cause: *"Configuration change to database.port (5432 → 5433) is causing …"*, plus restore steps and affected services.
7. Move the status to Investigating, add notes, then **Resolve** ("Restored database.port to 5432") → **Report** → download.
8. Sign in as **Reviewer**. Everything is visible, edit buttons are locked, and direct API calls return `403 FORBIDDEN`.

## 8. Main API endpoints

| Method | Path | Role |
|---|---|---|
| POST | `/api/auth/register`, `/api/auth/login` | public |
| GET | `/api/auth/me`, `/api/dashboard`, `/api/activity`, `/api/insights` | any signed-in user |
| GET/POST/PATCH/DELETE | `/api/services[/:id]`, POST `/api/services/:id/deployments` | read: all · write: engineer/admin |
| POST | `/api/configs/compare` · GET/DELETE `/api/configs[/:id]` | read: all · write: engineer/admin |
| POST (multipart `file`) | `/api/logs` · GET/DELETE `/api/logs[/:id]` | read: all · write: engineer/admin |
| GET/POST/PATCH | `/api/incidents[/:id]`, `/notes`, `/resolve`, `/report`, `/ai-summary` | read: all · write: engineer/admin |
| GET/PATCH | `/api/users`, `/api/users/:id/role`, POST `/api/demo/reset` | admin |

## 9. Testing

- **Unit tests** (`backend/tests`, `yarn test`): log parsing and grouping, fingerprinting, config diff and severity, secret masking, invalid input (422), risk scoring, impact propagation, cycle detection, and the end-to-end correlation in the "port change" scenario.
- **API checks**: validation errors (400 + field details), invalid ids, duplicates (409), reviewer write attempts (403), unauthenticated access (401), lockout after 5 failed logins (429).
- **UI flows**: the demo walkthrough above, run end-to-end.

## 10. Known limitations

- No live monitoring. Health status, deployments and logs are entered or uploaded by hand.
- Analysis is rule-based (regex and weighted rules), not machine learning. Unusual log formats end up as "unparsed" lines.
- Supported log line formats: `ISO-timestamp LEVEL message`, `[timestamp] [level] message`, and JSON lines with `level` and `message`.
- At most 2,000 parsed lines are stored per upload (all lines are still counted and grouped). Max file size is 2 MB.
- The dependency graph uses a simple layered layout, which is best for a few dozen services.
- Raw config text is stored as uploaded. Secrets are masked only in the diff output.
- Single team / organisation. JWTs are kept in `localStorage`, which is fine for a demo; production should use httpOnly cookies.
- The AI summary needs an LLM bridge and is disabled elsewhere.

## 11. Future enhancements

Saved filters and search, CSV export, notifications to the assignee, comparing whole environments (staging vs production), live health checks, real cloud and log-source integrations, and multi-tenant organisations.

## 12. Screenshots / demo

> _Add screenshots of each section and a short demo video (Loom/YouTube) here._

## 13. AI development experience: Code0

> _To be completed by the developer. Document 3–5 real activities where you used the Code0 VS Code extension. Use this template for each one._

### Activity 1: _title_
- **Task:** _what you asked Code0 to do_
- **How it helped:** _…_
- **What I verified independently:** _tests run, manual checks, code reviewed…_
- **Outcome:** _…_

### Activity 2: _title_
- **Task:** …
- **How it helped:** …
- **What I verified independently:** …
- **Outcome:** …

### Activity 3: _title_
- **Task:** …
- **How it helped:** …
- **What I verified independently:** …
- **Outcome:** …

---

### Hosting note
This repo was also run on a hosted preview whose process manager starts a Python entry point. `backend/server.py` is a small launcher there: it starts `node src/server.js` and proxies `/api` to it. It also provides the optional AI bridge. **All application logic is in the Node/Express code.** When running locally, use `yarn dev` and ignore `server.py`.
