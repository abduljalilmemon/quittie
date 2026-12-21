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
│   │   └── dashboard/page.tsx  /dashboard
│   └── (auth)/               Route group: not part of the URL
│       ├── layout.tsx        Centered card layout for auth pages
│       ├── login/page.tsx            /login
│       ├── signup/page.tsx           /signup
│       ├── forgot-password/page.tsx  /forgot-password
│       ├── reset-password/page.tsx   /reset-password?token=...
│       └── verify-email/page.tsx     /verify-email
├── components/               Shared UI, used by many features
│   ├── ui/                   Button, Card, FormField, Alert
│   └── layout/               SiteHeader, Logo, Backdrop, AppNav, navItems
├── features/                 One folder per feature (auth, groups, expenses, ...)
│   └── auth/
│       ├── components/       AuthHeader, LoginForm, SignupForm, ForgotPasswordForm, ResetPasswordForm, VerifyEmailPanel
│       ├── lib/              validation, useAuthForm hook
│       └── types.ts
│   └── dashboard/
│       ├── components/       StatCards, RecentExpenses, GroupList, SettleUp, DashboardHeader
│       ├── data.ts           demo data (replace with api.ts later)
│       └── types.ts
└── lib/                      App-wide helpers: config (env), cn, money (cents -> €)
```

Rules of thumb:

- `app/` pages stay thin: they set metadata and render a feature component.
- Code used by one feature lives in `features/<name>/`. Move it to `components/` or `lib/` only once a second feature needs it.
- Import with the `@/` alias (`@/components/ui/Button`), and with relative paths inside a feature.
- API calls go in `features/<name>/api.ts` once the backend has endpoints. The base URL comes from `@/lib/config`.

## Status

All auth pages are frontend only: the forms validate input, but there is no auth API yet. Login skips validation for now and goes straight to /dashboard. Signup goes to /verify-email. The other forms show a "not connected" notice.

The dashboard uses demo data from `features/dashboard/data.ts`. Money is integer cents, shown with `formatCents`.

Every page must work on phones (from 360px wide), tablets and desktop: design mobile-first and add `sm:`/`md:` classes for bigger screens.
