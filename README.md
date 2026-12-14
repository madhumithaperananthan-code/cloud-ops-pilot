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

Prerequisites: **Node.js 20+**, **Yarn 1.22**, and a MongoDB Atlas cluster (or another MongoDB deployment).

```bash
git clone <your-repo-url> opspilot
cd opspilot/backend
yarn install
```

Create the backend environment file from the tracked placeholder example:

```powershell
Copy-Item .env.example .env
```

On macOS or Linux, use `cp .env.example .env`. Edit `backend/.env` locally and replace the Atlas URI placeholder. The backend loads this file at startup; `.env` is ignored by Git. Never commit actual credentials.

### MongoDB Atlas

1. In Atlas, create a database user with access to the database you choose, and allow your development machine's IP address in Network Access.
2. In the cluster's connection instructions, select the application connection string and copy its `mongodb+srv://...` URI into `MONGO_URL`. Replace the username, password and cluster host placeholders with the values Atlas provides. URL-encode special characters in the password as required by MongoDB connection URI syntax.
3. Set `DB_NAME` separately to the database name OpsPilot should use. The application passes this option to Mongoose; the database name does not need to be embedded in `MONGO_URL`.
4. Set a private, unpredictable `JWT_SECRET` for local use. For example, generate one locally with Node.js: `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64'))"`, then paste its output into your ignored `backend/.env`. Do not share or commit it.
5. `CORS_ORIGINS` should include the local frontend origin, normally `http://localhost:3000`. Optional demo account email/password pairs can be set in `backend/.env`; configure unique passwords before starting if you want the seeded admin, engineer and reviewer accounts. No default passwords are provided here. The optional `LLM_BRIDGE_URL` and `BRIDGE_SECRET` are only needed for AI summaries.

The frontend has its own local environment file and no checked-in frontend example. From `frontend/`, create `.env` with `REACT_APP_BACKEND_URL=http://localhost:8002`; this variable is read by the React API client. It is also ignored by Git.

## 6. Running

```bash
# terminal 1
cd backend && yarn dev        # node --watch src/server.js → http://localhost:8002/api/health

# terminal 2
cd frontend && yarn start     # http://localhost:3000

# unit tests
cd backend && yarn test
```

On first start the API creates only demo accounts whose email and password pairs are configured in `backend/.env`, then seeds a sample workspace if it is empty: 6 services, deployments, a past log and a resolved incident. Admins can restore this state at any time with **Reset demo**.

## 7. Demo walkthrough: "database port changed"

1. Sign in with the engineer account configured in your local `backend/.env`.
2. **Infrastructure → Register service**: `orders-api`, depends on `orders-db`, used by `api-gateway`.
3. **Config Intelligence → Load sample → Compare**. `database.port` 5432 → 5433 is flagged **high**.
4. **Log Intelligence → Upload sample log**. 24 × `ECONNREFUSED orders-db:<num>` collapse into **one group**, with the suggested cause *"target dependency unreachable — wrong host/port"*.
5. **Infrastructure → orders-db → status: down**. `orders-api` and `api-gateway` become **potentially affected**.
6. **Create incident from this group**, then also link the config comparison. The analysis shows a **high-confidence** cause: *"Configuration change to database.port (5432 → 5433) is causing …"*, plus restore steps and affected services.
7. Move the status to Investigating, add notes, then **Resolve** ("Restored database.port to 5432") → **Report** → download.
8. Sign in with the reviewer account configured in your local `backend/.env`. Everything is visible, edit buttons are locked, and direct API calls return `403 FORBIDDEN`.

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



## 12. AI development experience: Code0


### Activity 1: Backend Architecture Exploration

- **Task:** Asked Code0 to inspect the existing OpsPilot Express backend and explain the server entry point, routes, controllers, middleware, authentication flow, MongoDB connection, Mongoose models, and React-to-Express request flow.
- **How it helped:** Code0 provided a structured explanation of the backend architecture, identified the responsibilities of important source files, and explained how frontend requests reach the database.
- **What I verified independently:** Reviewed the referenced files, including `backend/src/server.js`, `backend/src/app.js`, `backend/src/routes/index.js`, `backend/src/middleware/auth.js`, `backend/src/config/db.js`, and the Mongoose model files.
- **Outcome:** Improved my understanding of the application's architecture and the interaction between the React frontend, Express backend, authentication middleware, and MongoDB.

### Activity 2: Authentication and Security Review

- **Task:** Asked CodeZero to review OpsPilot's registration, login, password hashing, JWT authentication, role-based authorization, and security weaknesses.
- **How it helped:** CodeZero traced the authentication flow through the Express controllers, middleware, routes, and Mongoose user model. It identified two vulnerabilities: JWT exposure through localStorage with no token revocation, and email enumeration during registration. It also identified account lockout and missing request throttling as security concerns.
- **What I verified independently:** Reviewed `backend/src/controllers/authController.js`, `backend/src/middleware/auth.js`, `backend/src/routes/index.js`, `backend/src/models/User.js`, and `backend/src/config/constants.js`.
- **Outcome:** Improved my understanding of JWT authentication, password security, role-based access control, and common web application security risks. No files were modified.

### Activity 3: MongoDB Data Model and Relationship Analysis

- **Task:** Asked CodeZero to inspect the Mongoose models, database relationships, references, CRUD operations, indexes, validation rules, and timestamps in OpsPilot.
- **How it helped:** CodeZero explained the seven Mongoose models and their relationships. It identified data-integrity concerns, including dangling references after service or log deletion, non-transactional mutations, and missing indexes for some related-document queries.
- **What I verified independently:** Reviewed the model files under `backend/src/models/`, database configuration in `backend/src/config/db.js`, and the relevant service, incident, and log controllers.
- **Outcome:** Improved my understanding of MongoDB schema design, document references, population, indexing, validation, and referential integrity. No files or database records were modified.

### Activity 4: Log Parsing and Error Grouping Analysis

- **Task:** Asked CodeZero to inspect OpsPilot's log upload, validation, parsing, error-level normalization, fingerprinting, grouping, MongoDB storage, and error suggestion implementation.
- **How it helped:** CodeZero explained how Multer receives log files, how JSON and text formats are parsed, how similar errors are grouped using fingerprints, and how rule-based suggestions identify possible causes. It also identified limitations involving multiline logs, timestamp handling, fingerprint normalization, and the 2,000-entry storage limit.
- **What I verified independently:** Reviewed `backend/src/middleware/upload.js`, `backend/src/controllers/logController.js`, `backend/src/services/logParser.js`, `backend/src/models/LogUpload.js`, `backend/src/services/knowledgeBase.js`, and `backend/tests/logParser.test.js`.
- **Outcome:** Improved my understanding of log processing, error aggregation, pattern matching, MongoDB storage, and the limitations of rule-based log analysis. No files or database records were modified.

---

### Hosting note
This repo was also run on a hosted preview whose process manager starts a Python entry point. `backend/server.py` is a small launcher there: it starts `node src/server.js` and proxies `/api` to it. It also provides the optional AI bridge. **All application logic is in the Node/Express code.** When running locally, use `yarn dev` and ignore `server.py`.
