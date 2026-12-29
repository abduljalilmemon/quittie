# frontend

The Quittie web app: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4.

## Run it

Needs Node 20.9+. From `frontend/`:

```sh
npm install
cp .env.example .env.local     # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev                    # http://localhost:3000
```

## Check before you push

```sh
npm run lint && npm run build
```

## Folder structure

```
src/
├── app/                      Routes only (every folder is a URL)
│   ├── layout.tsx            Root layout: fonts, <html>, <body>
│   ├── page.tsx              /  landing page
│   ├── not-found.tsx         404 page for any unknown URL
│   ├── globals.css           Tailwind + brand colors
│   ├── (app)/                Signed-in app: sidebar (desktop) + bottom nav (phone)
│   │   ├── layout.tsx
│   │   ├── dashboard/page.tsx          /dashboard
│   │   ├── groups/page.tsx             /groups
│   │   ├── groups/[groupId]/page.tsx   /groups/flat-4b, ...
│   │   ├── expenses/page.tsx           /expenses
│   │   ├── expenses/new/page.tsx       /expenses/new?group=...
│   │   ├── settle-up/page.tsx          /settle-up (GiroCode, PayPal.me, record payments)
│   │   ├── profile/page.tsx            /profile
│   │   └── settings/page.tsx           /settings
│   └── (auth)/               Route group: not part of the URL
│       ├── layout.tsx        Centered card layout for auth pages
│       ├── login/page.tsx            /login
│       ├── signup/page.tsx           /signup
│       ├── forgot-password/page.tsx  /forgot-password
│       ├── reset-password/page.tsx   /reset-password (link from the email)
│       ├── verify-email/page.tsx     /verify-email
│       └── join/[token]/page.tsx     /join/... (invite link)
├── components/               Shared UI, used by many features
│   ├── ui/                   Button, Card, FormField, Alert, Avatar, Toggle, Amount, ComingSoonButton
│   └── layout/               SiteHeader, Logo, Backdrop, AppNav, navItems, PageHeader
├── features/                 One folder per feature (auth, groups, expenses, ...)
│   └── auth/
│       ├── components/       AuthHeader, LoginForm, SignupForm, ForgotPasswordForm, ResetPasswordForm, VerifyEmailPanel
│       ├── api.ts            Supabase: sign up, log in, log out, resend, reset password
│       ├── lib/              validation, signupEmail
│       └── types.ts
│   └── dashboard/
│       ├── components/       StatCards, RecentExpenses, GroupList, SettleUp, DashboardHeader
│       ├── data.ts           builds the dashboard from lib/demo (replace with api.ts later)
│       └── types.ts
│   └── session/              AppSession: login guard for (app) pages, loads GET /me
│   └── profile/              api.ts (/me, bank account), ProfileCard, PaymentDetails, BankAccountForm
│   └── groups/               api.ts (groups, invites), GroupsScreen, GroupScreen, JoinPanel
│   └── health/               ApiStatus (GET /health)
│   └── expenses/             api.ts (expenses, balances, transfers), ExpenseForm, ExpenseList
│   └── receipts/             api.ts (POST /receipts/scan), ReceiptScan
│   └── settle-up/            api.ts (payment details, settlements), LiveSettleUp, PaymentList
│   └── settings/             SettingsPanel, DeleteAccount
└── lib/                      App-wide helpers: config (env), api (backend calls), supabase, useForm, cn, money (cents -> €)
    └── demo/                 Demo people, groups, expenses + balance/settle-up math

public/brand/                 Logo files: quittie-mark.svg/.png, quittie-logo-light.png, quittie-logo-dark.png
```

Rules of thumb:

- `app/` pages stay thin: they set metadata and render a feature component.
- Code used by one feature lives in `features/<name>/`. Move it to `components/` or `lib/` only once a second feature needs it.
- Import with the `@/` alias (`@/components/ui/Button`), and with relative paths inside a feature.
- API calls go in `features/<name>/api.ts` and use `apiFetch` from `@/lib/api`: it adds the login token and throws `ApiError` (docs/api.md format). Convert snake_case to camelCase there.

## Status

Connected: sign up, log in, log out, verify email and reset password (Supabase Auth), `GET /me`, `PATCH /me`, `GET /health`, groups (list, create, view, edit) and invite links (create, preview, accept). Also expenses (list, add, change, delete), balances, transfers and `GET /dashboard`. This needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and in Supabase (Authentication > URL Configuration) `<origin>/login` and `<origin>/reset-password` as redirect URLs. Without the two values the app runs as a demo: "Log in" opens the dashboard with a demo user.

Still demo data, because the backend has no endpoints yet: paying and recording payments, IBAN, settings and account deletion.

The demo data is in `lib/demo/` (Shaheryar, Abubakar, Abdul Jalil, Huzaifa, Safwan; 4 groups, 14 expenses). Balances follow the money rules: integer cents, leftover cents to the first members by id, every group sums to 0. Buttons that need the API show a "coming soon" note. The demo IBAN and PayPal names are fake.

Every page must work on phones (from 360px wide), tablets and desktop: design mobile-first and add `sm:`/`md:` classes for bigger screens.
