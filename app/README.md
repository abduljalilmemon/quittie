# app

The Quittie client: React Native with Expo and TypeScript. Owner: `area:app`.

- Must run on the **web** (Expo web) as well as on phones. The beta is web-first, so iPhone users open it in Safari.
- Avoid phone-only libraries unless they have a web fallback.
- Money is integer cents (see [docs/money-rules.md](../docs/money-rules.md)). Format only for display.

## CI

CI runs here only once `app/package.json` exists. It then runs:

- `npm ci` (commit `package-lock.json`)
- `npm run lint` if a `lint` script exists
- `npx tsc --noEmit` if `tsconfig.json` exists
- `npm test` if a `test` script exists. It must finish on its own, so no watch mode (for Jest: `jest --ci`, not `jest --watchAll`).
