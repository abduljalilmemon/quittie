# Payment reminders: design

Status: approved by Jay on 29 Dec 2026. Built by: Shaheryar (`frontend/`). Backend: no change.

## Why

When someone owes you money, you nudge them yourself, usually on WhatsApp. The web app already shows a **Remind** button, but it only says "coming soon". [PLAN.md](../../PLAN.md) has "payment reminder" under "if time allows" for the beta. The reminder must cost nothing and need no email sender. Supabase's built-in sender only delivers to our team, and we don't have our own sender yet.

## What it does

On the Settle up page, in each **"You get"** row, a **Remind** button sits next to **Got it**. Anna taps it, her phone's share sheet opens, and she sends a ready message herself, for example on WhatsApp:

```
Hi Ben, to settle 🏖️ Trip, please pay me 12,50 €.
You can see how to pay here: https://quittie.vercel.app/settle-up
```

Quittie sends nothing itself.

## Goals, non-goals, anti-goals

- **Goal:** one tap from "Ben should pay me" to a polite message Anna can send in any chat app.
- **Non-goals:** automatic reminders, reminders after a number of days, "Reminded 2 days ago" (that's option B, maybe after the beta), push notifications, email.
- **Anti-goals:** it must never do any of these, even if it works:
  - **Never accuse.** Don't write "you still owe me". We suggest the fewest payments, so Ben may never have borrowed from Anna directly.
  - **Don't promise a payment method.** Don't write "pay with your banking app": Anna may have no bank account saved.
  - **Never put an IBAN, PayPal.me link or email address in the message.** Ben sees those only inside the app, after logging in.
  - **Never show "Reminder sent".** The app can't know whether Anna really sent it.

## Approaches

| | Approach | Trade-off | Decision |
| --- | --- | --- | --- |
| A | Built in the web app only: the button writes the text and opens the share sheet, or a WhatsApp link | Free, small, no backend. Quittie can't see whether a reminder went out | **Picked** for the beta |
| B | A, plus the backend remembers the last reminder ("Reminded 2 days ago", "Anna reminded you") | Helps against nagging; needs a table and an endpoint | Maybe after the beta |
| C | A pay link that works without logging in (GiroCode right away) | Anyone who gets the forwarded link would see Anna's IBAN | **Dropped** (privacy) |

Paid options are out: WhatsApp messages sent by Quittie itself (Meta's Business Platform, charged per message, needs phone numbers) and automatic emails (needs our own sender and a domain).

## How it works (decided)

- **Where:** [`LiveSettleUp.tsx`](../../../frontend/src/features/settle-up/components/LiveSettleUp.tsx), only on rows where `direction === "owes-you"` ("You get"), next to **Got it**. The Remind button in `SettleUpBoard.tsx` belongs to the demo and stays as it is.
- **Text:** `Hi {person}, to settle {group emoji} {group name}, please pay me {amount}.` then `You can see how to pay here: {link}`. The amount comes from `formatCents`, for example `12,50 €`.
- **Link:** the Settle up page. Ben has to be logged in. If he isn't, he lands on `/dashboard` after login, which has a **Pay** button. That's fine for the beta, so no redirect back to `/settle-up` is needed.
- **Sharing:**
  1. If `navigator.share` exists, call it, **also on a computer**.
  2. If not, open `https://wa.me/?text=` followed by the text, encoded with `encodeURIComponent`.
  3. If the WhatsApp tab doesn't open, show a normal **Open WhatsApp** link with the same address, which the user can tap. This happens when the share sheet failed first: the browser may then block a tab that opens by itself (`window.open` returns `null`).
- **Closing the share sheet** throws `AbortError`. Ignore it, with no error and no message.
- **No success message.**

## Smaller calls (by Claude, approved by Jay on 29 Dec)

- **Line break:** the text has one line break, before "You can see how to pay here".
- **Everything in `text`:** pass the whole message, link included, as `text` only: `navigator.share({ text })`, with no `url` field. Some apps, WhatsApp among them, drop either the text or the url when both are given.
- **Link address:** build the link from `window.location.origin + "/settle-up"`. On the live app that is exactly `https://quittie.vercel.app/settle-up`, and preview deployments link to themselves.
- **Group emoji:** `GET /dashboard` → `transfers[].group` has no emoji. Take it from `groups[]` in the same response, matched by group id, and add it to the frontend `Settlement` type (for example as `groupEmoji`). If it's missing, leave the emoji out and keep only the name. No backend change.
- **The name** is `person` as shown in the row, the name the user chose. Don't try to split out a first name.
- **Deleted users:** hide Remind when the other person is a deleted account. Nobody can be reached under "Deleted user". In the API that person has `"deleted": true`; today the frontend `Settlement` type drops this flag, so it needs a field for it.
- **Other `navigator.share` errors**, for example `NotAllowedError`: open the WhatsApp link instead, with step 3 if the browser blocks it.
- **Tests:** the message text, including that it has no `@` and no `IBAN`, the `wa.me` fallback when `navigator.share` is missing, and that `AbortError` shows nothing.

## Done when

On a real iPhone (Safari) and Android phone (Chrome), tapping Remind on a "You get" row opens the share sheet with the text above, and closing the sheet shows nothing. In Firefox on a computer, which has no `navigator.share`, it opens WhatsApp's page with the same text. If the browser blocks that tab, an **Open WhatsApp** link appears and works when tapped.
