# app

The Quittie client: Expo (SDK 58), React Native, TypeScript (strict), expo-router. Owner: `area:app`.

The beta is **web-first** (iPhone users open it in Safari), so every change must keep working on the web as well as on phones.

## Run it

Needs Node 22.13+ and the backend running (see [backend/README.md](../backend/README.md)). From `app/`:

```sh
npm install
cp .env.example .env.local     # set EXPO_PUBLIC_API_URL (see below)
npx expo start --web           # web: opens http://localhost:8081
```

> **Known issue:** on the web, the screen shows "Backend: error" even when the backend is fine, until the backend allows requests from the web app's address (CORS). That change is a separate backend PR. Phones are not affected.

**Phone:** run `npx expo start`, install **Expo Go** on the phone, and scan the QR code (iPhone: with the Camera app). The phone must be on the same Wi-Fi as your computer.

- On a phone, `localhost` is the phone itself. Set `EXPO_PUBLIC_API_URL` to your computer's network address, e.g. `http://192.168.1.20:8000`, and start the backend with `--host 0.0.0.0`.
- After changing `.env.local`, restart `npx expo start`.
- `EXPO_PUBLIC_*` values are built into the app and visible to anyone. Never put secrets in them.

## Check before you push

```sh
npm run lint && npm run typecheck && npm test
```

`npm test` runs `jest --ci`, which finishes on its own. Don't switch it to watch mode: CI would never finish.

## Layout

| Path | What |
| --- | --- |
| `src/app/` | Screens. Every file here is a route (expo-router). Nothing else goes here |
| `src/app/index.tsx` | Placeholder screen: shows the backend `/health` status |
| `src/lib/` | Non-screen code (API calls, helpers) |
| `__tests__/` | Jest tests (jest-expo, @testing-library/react-native) |

Add packages with `npx expo install <package>`, not `npm install`, so versions match the Expo SDK.

## Rules

- Money is integer cents. Format only for display. See [docs/money-rules.md](../docs/money-rules.md).
- Avoid phone-only libraries without a web fallback.
