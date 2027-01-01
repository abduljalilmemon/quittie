# mobile

The Quittie mobile app: Expo (SDK 58) with Expo Router and TypeScript. Android first. Owner: Danish (`area:mobile`).

It is separate from the web beta (`frontend/`, 31 Jan 2027) and talks to the same backend through the API in [docs/api.md](../docs/api.md).

Design (colors, type, screens): [Quittie mobile app design](https://claude.ai/artifact/FovMk1rCYV3o6Rkbqwpaan).

## Run it

Needs Node 20+ and the [Expo Go](https://expo.dev/go) app on an Android phone (or an Android emulator). From `mobile/`:

```sh
npm install
cp .env.example .env.local   # then fill it in, see below
npm start          # scan the QR code with Expo Go, or press "a" for the emulator
```

### Settings (`.env.local`)

| Variable | What |
| --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL (`https://….supabase.co`), same project as the web app |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The **publishable** key (`sb_publishable_…`). Never the secret key: everything in `EXPO_PUBLIC_*` ends up inside the app |
| `EXPO_PUBLIC_API_URL` | Backend; defaults to `https://quittie.onrender.com` |

`.env.local` is git-ignored. Restart `npm start` after changing it. If something is missing or wrong, the app shows a "Settings needed" screen instead of starting.

### Invite links

An invite is `https://<web app>/join/<token>`. Until the web app serves `/.well-known/assetlinks.json`, Android opens these in the browser; in the app, "Got an invite link? Join a group" on the home screen takes a pasted link. `quittie://join/<token>` opens the app directly.

### Email links (sign-up, password reset)

Supabase sends links that open the app at `auth/confirm` and `reset-password`. Supabase only redirects to URLs on its allowlist (dashboard → Authentication → URL Configuration → Redirect URLs). It needs:

- `quittie://**` for builds of the app
- `exp://**` for Expo Go during development

Open the link on the same phone that asked for it: the app logs in with PKCE, and the check needs a value kept on that phone.

The backend on Render's free plan sleeps when idle; the first request can take about a minute. The app waits up to 75 s and says "Waking up the server…" after a few seconds.

## Check before you push

```sh
npm run check      # lint, typecheck and tests
```

Add packages with `npx expo install <package>` (or `npx @expo/agent-cli install <package>`), not plain `npm install`: it picks the version that matches the Expo SDK.

## Layout

| Path | What |
| --- | --- |
| `src/app/` | Screens only (Expo Router: each file is a route). Keep them thin. `(app)/` holds the screens that need a login; `_layout.tsx` guards them |
| `src/components/` | Shared UI: `AppText`, `Button`, `Card`, `AmountText`, `BalanceChip`, `Avatar`, `TextField`, `Screen`, `FormAlert`, `TextLink`, `LogoMark`, `LoadState` (loading and error), `PressableRow` |
| `src/theme/` | Colors, type and spacing from the design. Components use these names, never raw hex values |
| `src/lib/` | `money.ts` (amounts in integer cents), `config.ts` (settings), `supabase.ts` (login client), small hooks |
| `src/api/` | `apiFetch`: calls the backend with the login token, timeout, one retry on 503 for reads, logout on 401 |
| `src/features/` | One folder per feature, each with its API calls, hooks and components: `auth` (log in, sign up, password reset, session), `home` (`/dashboard`), `groups` (list, create, balances), `invites` (share a link, join), `expenses` (list by day, splits incl. shares), `profile` (`/me`), `setup`. Adding expenses and settle-up come with the next PRs |
| `assets/` | App icon and splash image (Expo's placeholders for now) |

Tests sit next to the code they test (`*.test.ts(x)`).

## Rules

- **Money is integer cents, never floats** ([docs/money-rules.md](../docs/money-rules.md)). Parse what the user types with `parseCents`, never `parseFloat`. Show amounts with `formatCents` / `formatSignedCents` or `<AmountText>`.
- **Colors have one meaning each:** violet = action, teal = owed to you, coral = you owe, sunflower = settled. Teal and coral are only for money, and always come with a sign or arrow too.
- **No personal data in logs:** no IBANs, PayPal.me names, emails or tokens in `console.log` or error reports. Payment details stay in memory only, never in storage.
- Touch targets at least 44 × 44 points; every icon-only button gets an `accessibilityLabel`.
