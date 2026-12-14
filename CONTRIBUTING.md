# Contributing

Issues and pull requests are welcome.

1. Use Node.js 20+ and run `npm ci`.
2. Develop with a separate database: `DB_PATH=./data/dev.db npm run dev`.
3. Before opening a PR, make sure `npm test` and `npm run verify-seed` pass.
4. Keep the frontend dependency-free (vanilla ES modules, no build step) and add tests in `test/` for new API behaviour.
5. Schema changes go in a new numbered migration in `server/migrations/`; never edit an existing one.
6. Never commit real data, `.env` files, credentials or personal addresses.

Security issues: please open a private security advisory on GitHub instead of a public issue.
