# API contract

The HTTP API between the web app (`frontend/`) and the backend (`backend/`, FastAPI). Issue #13.
Money rules: [money-rules.md](money-rules.md). GiroCode, PayPal.me and IBAN privacy: [girocode.md](girocode.md).

Status: **draft for review**. Built so far: every endpoint in this file. Change this file in the same PR as the endpoint.

## Conventions

- **JSON in snake_case.** The frontend converts to camelCase in one place (its `api.ts` files), see [mapping](#frontend-mapping).
- **Money is integer cents** in fields ending in `_cents`. The API rejects `12.5`, `"1250"` and `1250.0` with 422 (Pydantic `StrictInt`). EUR only: a `currency` field, if sent, must be `"EUR"`.
- **IDs are UUIDs** (strings). A user's id is also their **member id**, used for the stable order in splits (sorted ascending).
- **People come with their id:** `{"id": "…", "name": "Sara"}`, never a bare name. The frontend shows "You" when `id` equals `GET /me` → `id`.
- **Dates:** `date` is a calendar date (`"2026-12-20"`); `*_at` is a UTC timestamp (`"2026-12-20T18:04:00Z"`).
- **Lists** with paging take `?limit=` (1–100, default 20) and `?cursor=`, and return `{"items": [...], "next_cursor": "…" | null}`.
- **Not a member = not found.** A group you're not in returns 404, so ids can't be probed.
- **No path prefix** for the beta (`/groups`, like `/health`).

### Errors

Every error has the same shape. `fields` is only there for 422 and maps a field to one message, like the frontend's `FieldErrors`.

```json
{ "error": { "code": "validation_error", "message": "Check the highlighted fields.",
             "fields": { "amount_cents": "Must be greater than 0." } } }
```

| Status | `code` | When |
| --- | --- | --- |
| 401 | `not_authenticated` | Missing, invalid or expired token (every endpoint except `/health` and `GET /invites/{token}`) |
| 404 | `not_found` | Unknown id, or a group you're not a member of |
| 409 | `conflict` | The action clashes with the current state (details per endpoint) |
| 413 | `payload_too_large` | The request body is over 64 KB (all routes except `POST /receipts/scan`, which has its own limits). See [Limits](#limits) |
| 422 | `validation_error` | Bad input. Needs a custom handler: FastAPI's default 422 has another shape |
| 429 | `rate_limited` | Too many requests. Has a `Retry-After` header (seconds), readable by the web app. See [Limits](#limits) |
| 500 | `internal_error` | Bug. The message never contains input data (no IBANs, names, emails) |
| 503 | `service_unavailable` | Login can't be checked right now: the Supabase signing keys can't be fetched and none are cached. Try again later; don't log the user out. Also `DELETE /me` when Supabase can't delete the login, and any request whose database query took longer than 10 seconds ("This took too long. Try again in a moment.") |

Endpoint-specific codes are listed with each endpoint.

### Limits

Issue #34. They protect the one small server and the free database during the beta.

- **Request body:** at most **64 KB** on every route except `POST /receipts/scan` (10 MB, see [Receipt scan](#receipt-scan-owner-areaplatform-issue-35)). Counted as the bytes arrive, so a missing or wrong `Content-Length` doesn't help. Over it: 413 `payload_too_large`, "The request is too large."
- **Rate limits:** over a limit: 429 `rate_limited`, "Too many requests. Try again in 40 seconds." (or "… in 12 minutes."), with `Retry-After: <seconds>`. Counted by **user**, never by IP address: many students share the campus Wi-Fi address.

| What | Limit | Counted by |
| --- | --- | --- |
| Logged-in writes (`POST`, `PUT`, `PATCH`, `DELETE`), receipt scans included | 60 per minute | user |
| `POST /groups/{group_id}/invites` (also counts as a write) | 20 per hour | user |
| `PUT /me/bank-account` (also counts as a write) | 10 per hour | user |
| `GET /invites/{token}` (no login) | 300 per minute | **everyone together** |

  - Reading (`GET`) with a login is not limited. **`DELETE /me` is never limited**: leaving must always work.
  - The invite preview has no user, and Render's docs don't say which forwarded header holds a client address that can't be faked, so it has one limit for all callers instead of one per address.
  - The counters are in the server's memory: they start again when the server restarts, and each server process counts on its own (we run one).
  - The receipt scan's daily limits (10 per user, 100 for everyone) are separate and stay as they are.
- **Group size:** at most **50 members** (`MAX_GROUP_MEMBERS`). See [`POST /invites/{token}/accept`](#post-invitestokenaccept).
- **Database queries:** at most **10 seconds** each (`DB_STATEMENT_TIMEOUT_MS`), then 503 `service_unavailable`. Migrations have no limit.

## Auth

> **Decided 23 Dec 2026:** the team chose Supabase Auth.

- The **frontend talks to Supabase directly** (`@supabase/supabase-js`) for sign up, log in, log out, email verification and password reset. The backend has **no** login or signup endpoints.
- Every API call sends `Authorization: Bearer <access_token>` (Supabase session). supabase-js refreshes it.
- The backend checks the token's signature with the Supabase project's JWT key, plus `exp` and `aud = "authenticated"`. `sub` is the user id.
- On the first authenticated call, the backend creates the user row from the token: `id = sub`, `email`, `name = user_metadata.name` (trimmed, cut to 50 chars, `"Quittie user"` if empty or missing: anyone can call Supabase directly, so don't trust it).
- A token whose `sub` belongs to a **deleted** user gets 401. The backend never re-creates or re-fills a deleted user's row. (Access tokens stay valid for up to an hour after `DELETE /me`.)
- Supabase project in an **EU region** (Frankfurt). Minimum password length set to **8** (the form's rule; Supabase's default is 6). Its built-in email sender is rate-limited, so set up our own SMTP before the beta.

What changes for the auth forms (`frontend/src/features/auth/`, for Shaheryar to decide):

| Form | Today | With Supabase |
| --- | --- | --- |
| Sign up | goes to `/verify-email` | `auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: <origin>/login } })`, then `/verify-email` |
| Log in | goes to `/dashboard` | `auth.signInWithPassword`. Show "Email not confirmed" with a link to resend |
| Verify email | resend is a TODO | `auth.resend({ type: "signup", email })`. The page needs the email (pass it from sign up) |
| Forgot password | shows a notice | `auth.resetPasswordForEmail(email, { redirectTo: <origin>/reset-password })` |
| Reset password | reads `?token=` | Supabase sends `?code=` (or a session in the URL hash), not `?token=`. Exchange it for a session, then `auth.updateUser({ password })` |
| Log out | avatar links to `/login` | `auth.signOut()`, then `/login` |

## Profile

### `GET /me`

Caller: any logged-in user. Only place where the user's own email and bank details are returned.

```json
200 { "id": "7d0f…", "name": "Sara", "email": "sara@example.com",
      "paypal_me": "saramueller",
      "bank_account": { "account_holder": "Sara Müller", "iban": "DE89370400440532013000", "bic": null } }
```

`paypal_me` and `bank_account` are `null` when not set. Send `Cache-Control: no-store`.

### `PATCH /me`

Caller: the user. Body: any of `name` (1–50 chars), `paypal_me` (letters and digits, 1–64, or `null` to remove). Returns 200 like `GET /me`.
Errors: 422 (`fields.name`, `fields.paypal_me`).

**Who can see it:** saving a PayPal.me name or a bank account makes them visible to every member of every group you are in. The web app must show this text before saving either one (in `PATCH /me` for `paypal_me`, and in `PUT /me/bank-account`):

> Members of your groups can see this so they can pay you. Anyone who joins with an invite link becomes a member.

### `PUT /me/bank-account` and `DELETE /me/bank-account`

Caller: the user, for **their own** account only. Nobody can set someone else's.

```json
PUT { "account_holder": "Sara Müller", "iban": "DE89 3704 0044 0532 0130 00", "bic": null }
200 { "account_holder": "Sara Müller", "iban": "DE89370400440532013000", "bic": null }
```

`account_holder` is the name on the bank account (banks check it against the IBAN, issue #40), max 70 chars, saved as typed. The IBAN is stored without spaces, uppercase, and must be from a **SEPA country with that country's exact length** ([girocode.md](girocode.md#which-ibans-sepa-only)). `DELETE` returns 204.
Errors (422, messages never repeat the IBAN or the name):
- `fields.iban`: "IBAN checksum is wrong.", "This IBAN has the wrong length for its country.", "This IBAN is from a country outside SEPA, so it can't be paid by GiroCode.", or "This isn't a valid IBAN."
- `fields.account_holder`: also "Please type your name in Latin letters, as on your bank card." when nothing of the name can go into a GiroCode (only emoji or other scripts; [girocode.md](girocode.md#bank-safe-name-and-reference)).
- `fields.bic`.

Saving is limited to 10 times per hour per user (429, [Limits](#limits)).

The same notice as for `paypal_me` applies: members of your groups can see the account ([Who sees what](#who-sees-what)).

### `DELETE /me` (owner: `area:platform`, issue #26)

Caller: the user. Body `{ "confirm": "DELETE" }`. Returns 204.

- Deletes immediately: email, name, PayPal.me name, bank account, and the Supabase auth user (the backend uses the Supabase secret key, `SUPABASE_SECRET_KEY`).
- The Supabase login is deleted first, then our data. If Supabase fails, nothing changes and the answer is 503; try again later. If the login is already gone there, the delete goes on, so a retry after a failure finishes it.
- Keeps balances unchanged ([money-rules.md](money-rules.md) §5): the user row stays with no personal data, shown everywhere as `{"id": "…", "name": "Deleted user", "deleted": true}`.
- A deleted user **stays a member** of their groups, for balances, transfers and settlements. The other side can still record a settlement with them (e.g. paid in cash). Payment details for them are always `null`.
- Allowed with open balances (GDPR erasure). The frontend warns first if any group balance isn't 0.

Errors: 422 `fields.confirm` if `confirm` isn't `"DELETE"`, 503 (see above). After this the token is invalid (401).

## Dashboard

### `GET /dashboard`

Caller: any logged-in user. One call for the whole dashboard screen.

```json
200 {
  "user": { "id": "7d0f…", "name": "Sara" },
  "totals": { "owed_to_you_cents": 4250, "you_owe_cents": 1820, "net_cents": 2430 },
  "groups": [ { "id": "g1…", "name": "Flat 4B", "emoji": "🏠", "member_count": 4, "your_balance_cents": 4250 } ],
  "recent_expenses": [ /* first 5 items of GET /expenses */ ],
  "transfers": [ { "group": { "id": "g2…", "name": "Berlin trip" },
                   "from_user": { "id": "7d0f…", "name": "Sara" }, "to_user": { "id": "a91c…", "name": "Jonas" },
                   "amount_cents": 1820 } ]
}
```

- `totals` add up the positive and negative `your_balance_cents` of all groups. `net_cents = owed_to_you_cents - you_owe_cents`.
- `transfers` are the suggested transfers ([below](#get-groupsidtransfers)) of all your groups where you are `from_user` or `to_user`.

## Groups

`GroupSummary` = `{ id, name, emoji, member_count, your_balance_cents }`. A positive balance means the group owes you.

### `GET /groups`

Caller: any logged-in user. Returns `200 { "items": [GroupSummary, …] }`, your groups only, newest first. No paging for the beta.

### `POST /groups`

Caller: any logged-in user, who becomes the first member.

```json
POST { "name": "Flat 4B", "emoji": "🏠" }
201 { "id": "g1…", "name": "Flat 4B", "emoji": "🏠", "created_at": "…",
      "members": [ { "id": "7d0f…", "name": "Sara", "balance_cents": 0, "deleted": false } ],
      "your_balance_cents": 0 }
```

`name` 1–50 chars. `emoji` optional, one emoji, default `"👥"`. Errors: 422.

### `GET /groups/{group_id}` and `PATCH /groups/{group_id}`

Caller: members. `GET` returns the group as in the `POST` response; `members` are sorted by name and their `balance_cents` sum to 0. `PATCH` takes `name` and/or `emoji`, returns 200 with the group.
Errors: 404, 422. Leaving or deleting a group is not in the beta.

## Invites

An invite is a link `{WEB_APP_URL}/join/{token}`. Anyone with the link can join, so it expires after **7 days** and can be used many times until then. The token is random (at least 128 bits) and stored only as a hash. Request logs must hide the token in `/invites/{token}` paths.

### `POST /groups/{group_id}/invites`

Caller: members. Makes a new link each time; older links keep working until they expire. At most 20 per hour per user (429, [Limits](#limits)).

```json
201 { "token": "q8Xn…", "url": "https://quittie.example/join/q8Xn…", "expires_at": "2027-01-11T10:00:00Z" }
```

### `GET /invites/{token}`

Caller: **anyone, no login needed**, so the join page can show the group before log in. Returns only this:

```json
200 { "group": { "name": "Flat 4B", "emoji": "🏠", "member_count": 4 }, "expires_at": "…" }
```

No member names and no group id. Errors: 404 `invite_not_found`, 410 `invite_expired`, 429 `rate_limited` (one limit for all callers, [Limits](#limits)).

### `POST /invites/{token}/accept`

Caller: any logged-in user. Joins the group and returns `200 { "group_id": "g1…" }`. Already a member: same 200, nothing changes (also when the group is full).
Errors: 404 `invite_not_found`, 410 `invite_expired`, 409 `group_full` "This group is full: a group can have at most 50 members." A group that already has more members (from before the limit) keeps working; only new joins are refused.

## Expenses

```json
Expense = {
  "id": "e1…", "group": { "id": "g1…", "name": "Flat 4B" }, "title": "Groceries at REWE",
  "amount_cents": 6420, "date": "2026-12-20",
  "paid_by": { "id": "7d0f…", "name": "Sara" },
  "split_type": "equal",
  "shares": [ { "user": { "id": "7d0f…", "name": "Sara" }, "amount_cents": 1605 }, … ],
  "your_net_cents": 4815,
  "created_by": { "id": "7d0f…", "name": "Sara" }, "created_at": "…"
}
```

- `shares` are sorted by user id and always add up to `amount_cents`.
- `your_net_cents` = (`amount_cents` if you paid, else 0) − your share. Positive: this expense makes others owe you.

### `POST /groups/{group_id}/expenses`

Caller: members. Equal split, the backend computes the shares (leftover cents to the first participants by id):

```json
POST { "title": "Groceries at REWE", "amount_cents": 1000, "date": "2026-12-20",
       "paid_by_id": "7d0f…", "split": { "type": "equal", "participant_ids": ["7d0f…", "a91c…", "c33e…"] } }
201 Expense   // shares 334, 333, 333 in id order
```

Exact split, the user types each share:

```json
"split": { "type": "exact", "shares": [ { "user_id": "7d0f…", "amount_cents": 700 },
                                        { "user_id": "a91c…", "amount_cents": 300 } ] }
```

Rules (422 with `fields`, unless noted):

- `title` 1–100 chars. `date` not more than 1 day in the future.
- `amount_cents` from 1 to 99,999,999,999.
- `paid_by_id` and every participant are current members of this group. The payer doesn't have to be a participant.
- Equal: at least 1 participant, no duplicates. Exact: no duplicates, every share ≥ 0, sum = `amount_cents` (`code: "shares_do_not_add_up"`, `fields.split`).
- A deleted user can't be added to an expense. On `PUT`, deleted users who were already on it may stay.

### `GET /groups/{group_id}/expenses` and `GET /expenses`

Caller: members (group list); any logged-in user (`/expenses`, all your groups). Paged, newest `date` first, then newest `created_at`. Returns `{ "items": [Expense], "next_cursor": … }`.

### `PUT /groups/{group_id}/expenses/{expense_id}` and `DELETE …`

Caller: members (in a shared flat anyone may fix a typo; `created_by` shows who added it). `PUT` takes the same body as `POST` and replaces the expense, 200. `DELETE` returns 204. Balances change accordingly.
Errors: 404, 422.

## Balances and debt simplification

### `GET /groups/{group_id}/balances`

Caller: members.

```json
200 { "items": [ { "user": { "id": "7d0f…", "name": "Sara" }, "balance_cents": 4250 },
                 { "user": { "id": "a91c…", "name": "Jonas" }, "balance_cents": -4250 } ] }
```

`balance = paid − owed + settlements paid − settlements received`. Includes every member, also with 0 and deleted users. **The items always sum to 0**; if not, that's a release-blocking bug (issue #24).

### `GET /groups/{group_id}/transfers`

Caller: members. The fewest transfers that bring every balance to 0 (issue #28). Same balances always give the same list.

```json
200 { "items": [ { "from_user": { "id": "a91c…", "name": "Jonas" },
                   "to_user": { "id": "7d0f…", "name": "Sara" }, "amount_cents": 4250 } ] }
```

Empty list when everyone is settled. Computed on every call, not stored, so a transfer has no id.

## Settle-up (owner: `area:platform`, issue #29)

Quittie never moves money. The payer pays in their banking app or PayPal, then records the payment here.

### `GET /groups/{group_id}/payment-details?to_user_id=…&amount_cents=…`

Caller: a member who **owes** `to_user_id`: there must be a transfer from the caller to that user in `GET /groups/{group_id}/transfers`. `amount_cents` is optional, from 1 up to that transfer's amount (default: all of it).

This check keeps details from showing up without a reason. **It is not a protection against a dishonest member:** any member can add an expense or record a settlement that makes them owe someone, call this endpoint, then delete the entry. Saved bank details and PayPal.me names count as visible to all members of your groups ([Who sees what](#who-sees-what)).

```json
200 {
  "to_user": { "id": "7d0f…", "name": "Sara" }, "amount_cents": 4250,
  "reference": "Quittie: Flat 4B",
  "bank_transfer": { "account_holder": "Sara Müller", "iban": "DE89370400440532013000", "bic": null,
                     "girocode_payload": "BCD\n002\n1\nSCT\n…", "girocode_svg": "data:image/svg+xml;base64,…" },
  "paypal_me_url": "https://paypal.me/saramueller/42.50EUR"
}
```

- `bank_transfer` is `null` if the person has no bank account saved, or if their saved account breaks today's rules (saved before them, e.g. a non-SEPA IBAN). `paypal_me_url` is `null` without a PayPal.me name. Both `null`: show "ask for bank details".
- `reference` is **exactly the text in the GiroCode**: `Quittie: <group name>`, bank-safe (umlauts spelled out, accents and emoji removed: `🏖️ Döner & Café` → `Quittie: Doener + Cafe`), or just `Quittie` if nothing usable is left of the group name. The group name itself stays as typed.
- Inside `girocode_payload` the name is bank-safe too (`Łukasz Weiß` → `Lukasz Weiß`: umlauts and ß stay), while `account_holder` is the name as saved ([girocode.md](girocode.md#bank-safe-name-and-reference)).
- `girocode_svg` is a data URL for `<img src>`. Built with `build_epc_payload` and `epc_qr_svg` (`backend/app/payments/`).
- Response has `Cache-Control: no-store`. The frontend keeps it only in memory, never in `localStorage` or logs.

Errors: 403 `not_owed` (no such transfer: you don't owe this person, or they are you), 404 (user not a member), 422 `fields.amount_cents` (above what you owe).

### `POST /groups/{group_id}/settlements`

Caller: a member who is `from_user_id` or `to_user_id` (either side can record it, e.g. a cash payment).

```json
POST { "from_user_id": "a91c…", "to_user_id": "7d0f…", "amount_cents": 4250, "method": "girocode" }
201 { "id": "s1…", "from_user": {…}, "to_user": {…}, "amount_cents": 4250, "method": "girocode",
      "created_by": { "id": "a91c…", "name": "Jonas" }, "created_at": "…" }
```

`method`: `"girocode"`, `"paypal"`, `"cash"` or `"other"`. Any amount from 1 to 99,999,999,999 is allowed (paying more than you owe just turns the balance around).
Errors: 403 `forbidden` (caller is neither side), 404, 422 (same user twice, not members, amount).

### `GET /groups/{group_id}/settlements` and `DELETE /groups/{group_id}/settlements/{settlement_id}`

Caller: members. The list is paged, newest first, same item shape as the `POST` response. `DELETE` (204) is for a mistake or a wrong entry, allowed for `from_user` and `to_user` (so nobody is stuck with a fake payment someone else recorded); others get 403.

## Receipt scan (owner: `area:platform`, issue #35)

Turns a receipt photo into a **suggestion** for a new expense. It never creates an expense: the user checks and corrects the suggestion, then saves it with [`POST /groups/{group_id}/expenses`](#post-groupsgroup_idexpenses) as usual.

**Privacy: the photo goes to an outside AI provider** (Anthropic, the Claude API, model `claude-haiku-5-5`). Before a user's **first** scan, the web app must say so and let them cancel, for example: *"The photo is sent to Anthropic, an AI provider, to read the receipt. It isn't stored by Quittie. Don't scan receipts that show more than the purchase (e.g. your name or card number)."* The backend removes the photo's metadata (GPS location, camera data) before sending it, and never stores or logs the photo or its text.

### `POST /receipts/scan`

Caller: any logged-in user. The body is the **photo itself**, not a form: `Content-Type: image/jpeg`, `image/png` or `image/webp`. In the web app: `fetch(url, { method: "POST", body: file, headers: { "Content-Type": file.type, Authorization: … } })`. (Not `multipart/form-data`: the server would write a multipart file to disk, and the photo must stay in memory.)

```json
200 { "shop": "REWE City", "date": "2026-12-20", "total_cents": 1234, "currency": "EUR",
      "items": [ { "title": "Pizza", "amount_cents": 999 }, { "title": "Cola", "amount_cents": 260 },
                 { "title": "Pfand zurück", "amount_cents": -25 } ],
      "items_match_total": true }
```

- **Every field can be `null`**: then it couldn't be read, or the value made no sense. It is never guessed. The user fills it in.
- `total_cents`: a positive integer. `date`: not before 2000 and not after today (Berlin date).
- `currency`: `"EUR"`, or `null` when the receipt shows no currency: then ask the user to check it's in euro.
- `items`: at most 50, each with `title` (up to 100 characters) and `amount_cents`. **Amounts can be negative** (discounts, bottle deposit returns). An unreadable item amount is `null`.
- `items_match_total`: `true` or `false` when the items do or don't add up to the total (the items are returned either way, so the user can check); `null` when it can't be told (no total, no items, an unreadable amount, or more than 50 items).
- Response has `Cache-Control: no-store`.

**For the web app (Shaheryar):**
- Accept JPEG, PNG and WebP: `<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment">`.
- **Test the upload with a real iPhone photo.** iPhones often save photos as **HEIC**, which the API refuses with 415. Safari usually converts to JPEG when a page accepts only JPEG, PNG and WebP, but check it on a real iPhone; if a HEIC still gets through, show the 415 message.
- Before the first scan, show the privacy notice above.
- Show the suggestion in the normal expense form, prefilled, never saved without the user's OK.

**Limits:** a photo of at most 10 MB, uploaded within 60 seconds in total, and at most 50 megapixels for JPEG, 40 for PNG and 16 for WebP (PNG and WebP need more memory to read). Larger photos are shrunk to 2,576 px on the long side before they're sent. Each user can scan **10 receipts a day**, all users together **100 a day** (Berlin days; both configurable). A scan counts when it is sent to the AI, also if reading then fails; photos refused by the checks don't count.

Errors:

| Status | `code` | When | Counts? |
| --- | --- | --- | --- |
| 408 | `upload_too_slow` | The upload took more than 60 seconds in total. Suggest trying again on a better connection | no |
| 413 | `file_too_large` | More than 10 MB | no |
| 413 | `image_too_large` | Too many megapixels (see limits) | no |
| 415 | `unsupported_image` | Not JPEG, PNG or WebP (checked from the file's bytes, not its name or type), e.g. HEIC | no |
| 422 | `invalid_image`, `animated_image` | Broken file, or an animation | no |
| 422 | `receipt_unreadable` | The AI couldn't read it (or declined) | yes |
| 422 | `not_euro` | Clearly another currency (USD, CHF, $, £ …). Euro only for now | yes |
| 429 | `scan_limit_reached` | Your 10 scans today are used | no |
| 429 | `scan_limit_reached_all` | All users' 100 scans today are used | no |
| 503 | `receipt_scan_unavailable` | Scanning is off (no AI key on the server) | no |
| 503 | `busy` | Too many photos at the same moment. Try again in a minute | no |
| 503 | `service_unavailable` | The AI provider failed or timed out (30 s) | yes |

Text on the receipt is treated as data, never as instructions: the AI has no tools, must answer in a fixed format, and every value is checked again by the backend.

## Who sees what

| Data | Who sees it | Where |
| --- | --- | --- |
| Your email | you | `GET /me` only. Never shown to other members |
| Your name | you, members of your groups | everywhere a `{id, name}` appears |
| Your IBAN, BIC, account holder | you; **members of your groups** (anyone who joins with an invite link becomes one) | `GET /me`; `GET /groups/{id}/payment-details` (also inside the GiroCode) |
| Your PayPal.me name | you; same as IBAN | `GET /me`; `paypal_me_url` in payment details |
| Group name, emoji, member count | members; anyone with a valid invite link | group endpoints; `GET /invites/{token}` |
| A receipt photo you scan | you; **Anthropic** (the AI provider that reads it). Not stored by Quittie | `POST /receipts/scan` |

Payment details are only returned when the caller owes that person right now, so they don't show up without a reason. Any member can create such a debt themselves, so treat saved bank details and PayPal.me names as visible to all members of your groups. The web app says so before saving them ([`PATCH /me`](#patch-me)).

Never in logs, Sentry or fixtures: IBAN, BIC, account holder, PayPal.me name, email ([girocode.md](girocode.md) §3), receipt photos and their text.

## Frontend mapping

The frontend types in `frontend/src/features/dashboard/types.ts` and where their data comes from:

| Frontend (camelCase) | API (snake_case) |
| --- | --- |
| `DashboardData.userName` | `GET /dashboard` → `user.name` |
| `GroupSummary.memberCount` | `member_count` |
| `GroupSummary.yourBalanceCents` | `your_balance_cents` |
| `Expense.groupName` | `group.name` |
| `Expense.paidBy` | `paid_by.name`, or "You" if `paid_by.id` = your id |
| `Expense.amountCents` | `amount_cents` |
| `Expense.yourShareCents` | `your_net_cents` (it's the net effect, not the share; maybe rename) |
| `DashboardData.settlements` | `GET /dashboard` → `transfers` |
| `Settlement.id` | none: build it from `group.id`, `from_user.id`, `to_user.id` |
| `Settlement.direction` | `"you-owe"` if `from_user.id` = your id, else `"owes-you"` |
| `Settlement.person` | the other user's `name` (`to_user` or `from_user`) |
| `Settlement.amountCents` | `amount_cents` |

`id`, `name`, `emoji`, `title` and `date` keep their names.

## Not in this contract

Payment reminders (the "Remind" button, "if time allows"), leaving or deleting groups, revoking invite links, multi-currency. They get their own section here when they're planned.
