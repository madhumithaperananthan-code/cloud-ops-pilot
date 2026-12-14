# OpsPilot — PRD

## Original problem
Frigga Cloud Software Developer Intern assessment: build a functional MERN app (MongoDB, Express, React, Node) with validation, error handling, a structured architecture and tests, plus a README. The README must document 3–5 activities done with the Code0 VS Code extension (the user does this part). The chosen idea is OpsPilot: an intelligent cloud operations & reliability workspace (Detect · Understand · Resolve · Prevent) whose highlight is one connected investigation (config drift + grouped errors + service impact → incident → root cause → resolution report).

## Architecture
- Backend: Node.js + Express 5 + Mongoose in /app/backend/src. Layers: config, models, controllers, routes, middleware, validators, services, utils. Processing services: logParser, configDiff, riskEngine, impactAnalyzer, incidentAnalyzer, knowledgeBase, reportGenerator, aiService, seedService.
- backend/server.py is preview hosting glue only: FastAPI spawns node on :8002, proxies /api, and runs the /_bridge/llm AI bridge (emergentintegrations, gpt-5.4).
- Frontend: React 19 + Tailwind + shadcn. Folders: pages, components/{common,layout,infra,config,logs,incidents}, hooks (useAuth, useFetch), services/api.js.
- Auth: custom JWT with bcrypt, a 5-attempt lockout and roles admin/engineer/reviewer, all enforced on the server.

## Personas
Engineer (investigates), Reviewer (read-only), Admin (users and demo reset), Recruiter (watches the demo story).

## Implemented (2026-12-14)
- All 6 sections, plus auth & roles, activity history, users admin, demo seed and reset, sample file downloads, optional AI summary, Markdown post-incident report.
- 12 node:test unit tests. Testing agent iteration_1: backend 100%, frontend about 97%. Minor UX issues fixed afterwards: field errors clear when typing, mobile nav, overflow, an atomic retry for incident numbers, the AI summary cleared on resolve, and the sheet title.
- README with architecture, setup, rules, limitations and a Code0 template.

## Backlog
- P1: saved filters and search across logs and incidents; CSV export; notify the assigned engineer
- P1: compare whole environments (staging vs prod)
- P2: live health-check URLs, real cloud and log integrations, multi-org; delete user; httpOnly cookie sessions

## User to-do
Do the Code0 activities and document them, add screenshots and a demo video, push to a public GitHub repo, and submit.
