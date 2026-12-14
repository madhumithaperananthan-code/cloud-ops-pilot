# OpsPilot: Cloud Operations & Reliability Workspace

A workspace where engineers can register services, find configuration changes, analyse error logs and handle incidents from start to finish.
It links config changes, grouped errors and affected services into one investigation. The data is uploaded or entered by hand (a simulation, with no live cloud connection).

## Who it's for
- **Engineers** look into problems and fix them.
- **Reviewers**, such as managers or auditors, can see everything but can't change anything.
- **Admins** manage user accounts and roles.
- **Recruiter / evaluator** (the Frigga Cloud assessment) watches a single connected demo story.

## Core features and experience (MVP)
1. **Login and roles:** email and password login written in the project's own code. Roles are Admin, Engineer and Reviewer. Reviewers see every page, but all edit actions are hidden and also blocked on the server. Admins can change a user's role.
2. **Operations Dashboard:** total services, healthy vs unhealthy counts, open incidents, config changes found, recent deployments, a 7-day error trend chart and a recent activity feed.
3. **Infrastructure Explorer:** register services with name, environment, owner, status and version. Link services through "depends on" connections. A visual graph shows how services relate. If a service is unhealthy, every service that depends on it is marked "potentially affected". Each service has a detail panel with deployment history.
4. **Configuration Intelligence:** paste or upload an expected and an actual config (JSON, YAML or .env). The app shows what was added, removed or changed, with a severity for each. For example, a changed port, host or secret is high severity. It also gives an overall risk score, and every comparison is saved to history.
5. **Log Intelligence:** upload a log file (.log/.txt). Each line is read for time, level and message. Similar errors are grouped by ignoring the parts that change, such as IDs, numbers and IPs. Groups can be filtered by severity and show how often they happen. Each group also gets a suggested cause, for example "database connection refused → check DB host/port".
6. **Incident Center:** create an incident from findings and link config comparisons and error groups to it. Then assign an engineer and set severity. The status moves Open → Investigating → Resolved, and each step goes on a timeline with notes. When an incident is resolved, the engineer records the fix and the app produces a post-incident report that can be printed or downloaded.
7. **Connected analysis and recommendations:** the app checks each incident against fixed rules. It looks for a config change and related errors that happen around the same time, and for affected downstream services. From these it gives a risk score, likely root causes, troubleshooting steps and actions to prevent a repeat.
8. **Optional AI summary button:** writes a plain-language summary of an incident. It only works when the app runs on Emergent. Everywhere else the rule-based analysis still works fully.
9. **Activity history:** a log of every important action (who did what, and when).
10. **Demo data and one-click reset:** sample services, configs and a log file for the "database port changed" story. Admins can reset the demo with one click, and the sample files can also be downloaded from the app.

## User flow (demo story)
1. Log in as an Engineer and open the Dashboard.
2. Register the service "orders-api", which depends on "orders-db".
3. Compare the expected and actual config. The DB port went from 5432 to 5433 and is flagged High.
4. Upload the sample log. The app shows repeated "ECONNREFUSED orders-db:5433" errors as one group.
5. Mark the database link unhealthy. "orders-api" and its downstream services are marked potentially affected.
6. Create an incident from these findings. The app shows likely causes and suggested steps.
7. Record the fix (port put back), resolve the incident and produce the report.
8. Log in as a Reviewer. Everything is visible, but edit buttons are missing and any blocked attempt gets a clear "not allowed" message.

## UI/UX feel
A dark, focused "operations console" look: dense but readable panels, status colours (healthy, warning, critical), monospace fonts for configs and logs, and smooth small transitions. A side menu links to the six sections. Clear empty, loading and error states appear on every page, and form errors show next to the field.

## Implementation phases
- **Phase 1 (MVP, built now):** everything listed above. This includes server-side checks on all inputs, the same error format from every API, and a code layout that matches the suggested server/client structure (routes, controllers, middleware, services such as the log parser, config comparison, risk scoring and incident analysis). Phase 1 also includes a README draft with a placeholder section for the user's own Code0 notes.
- **Phase 2:** saved filters and search across logs and incidents, CSV export, notifications to the assigned engineer, and comparing a whole environment against another (staging vs prod).
- **Phase 3:** live monitoring through health-check URLs, links to real cloud providers or log sources, and support for multiple teams or organisations.

## Assumptions
- **The backend runs on Node.js + Express with MongoDB, because the assessment requires MERN.** This replaces the platform's default Python backend.
- Login is written in the project's own code (hashed passwords, token sessions, a brute-force limit on login). It is not Emergent-managed, so the user maintains it.
- New sign-ups become Reviewers by default. A first Admin account is created from settings, and the demo includes Engineer and Reviewer accounts.
- The AI summary uses Emergent's AI key and is turned off clearly when that key isn't available.
- Supported config formats: JSON, YAML and .env. Supported log format: common timestamp/level/message lines. Other lines are kept but marked "unparsed".
- Severity rules and risk scoring follow fixed, documented rules (no machine learning).
- The graph shows dependencies within a single environment.
- **The Code0 VS Code extension can't be used here.** The user has to do and write up the 3–5 Code0 activities themselves. Screenshots and a demo video for the README are also the user's job.
- Making the public GitHub repo and submitting it are left to the user.
- Known limitations (no live cloud data, rule-based analysis) are written in the README.
