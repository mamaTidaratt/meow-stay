# Meow Stay
Cat hotel booking MVP. Keep this file short: it is loaded into every AI session.
- Business rules live only in app/core.js (RULES). UI is app/ui.js. DB is db/schema.sql.
- Test: node --test test/*.test.js ; schema: psql -f db/schema.sql -f test/schema.test.sql (empty database)
- A rule change = update the test first, then core.js, then the schema if it stores it.
- Read only the files a task needs. One task per session.
- Never put customer data or secrets in prompts, commits or logs.
- Ask before: changing prices or policy, running a migration on production, sending messages to customers.
