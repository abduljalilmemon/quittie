# mobile

The Quittie mobile app: Expo (SDK 58) with Expo Router and TypeScript. Android first. Owner: Danish (`area:mobile`).

It is separate from the web beta (`frontend/`, 31 Jan 2027) and talks to the same backend through the API in [docs/api.md](../docs/api.md).

Design (colors, type, screens): [Quittie mobile app design](https://claude.ai/artifact/FovMk1rCYV3o6Rkbqwpaan).

## Run it

Needs Node 20+ and the [Expo Go](https://expo.dev/go) app on an Android phone (or an Android emulator). From `mobile/`:

```sh
npm install
npm start          # scan the QR code with Expo Go, or press "a" for the emulator
```

## Check before you push

```sh
npm run check      # lint, typecheck and tests
```

Add packages with `npx expo install <package>` (or `npx @expo/agent-cli install <package>`), not plain `npm install`: it picks the version that matches the Expo SDK.

## Layout

| Path | What |
| --- | --- |
| `src/app/` | Screens only (Expo Router: each file is a route). Keep them thin |
| `src/components/` | Shared UI: `AppText`, `Button`, `Card`, `AmountText`, `BalanceChip`, `Avatar`, `TextField`, `Screen` |
| `src/theme/` | Colors, type and spacing from the design. Components use these names, never raw hex values |
| `src/lib/money.ts` | Format and parse amounts in integer cents |
| `src/features/` | One folder per feature (auth, groups, expenses, settle-up, …), each with its API hooks and components. Comes with the next PRs |
| `assets/` | App icon and splash image (Expo's placeholders for now) |

Tests sit next to the code they test (`*.test.ts(x)`).

## Rules

- **Money is integer cents, never floats** ([docs/money-rules.md](../docs/money-rules.md)). Parse what the user types with `parseCents`, never `parseFloat`. Show amounts with `formatCents` / `formatSignedCents` or `<AmountText>`.
- **Colors have one meaning each:** violet = action, teal = owed to you, coral = you owe, sunflower = settled. Teal and coral are only for money, and always come with a sign or arrow too.
- **No personal data in logs:** no IBANs, PayPal.me names, emails or tokens in `console.log` or error reports. Payment details stay in memory only, never in storage.
- Touch targets at least 44 × 44 points; every icon-only button gets an `accessibilityLabel`.
