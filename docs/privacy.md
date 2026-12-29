<!--
DRAFT, not legal advice. Before publishing:
- fill in every [FILL IN: ...], except the postal address (see below)
- check every [CHECK: ...] and remove the marker
- keep the German version (privacy.de.md) in step with this one
Never commit a private postal address to this repo (it is public). The [FILL IN: postal address] placeholder stays here. We decide where the address goes when the web page is built.
-->

# Privacy notice

Last updated: [FILL IN: date]

Quittie is a free app for sharing costs with friends, flatmates and groups. It is a student project at BTU Cottbus-Senftenberg, in a test phase (beta). This page explains which data we store, why, who can see it, and how to delete it.

German version: [privacy.de.md](privacy.de.md).

## 1. Who is responsible

[FILL IN: full names of the people responsible]
[FILL IN: postal address]
Email: [FILL IN: contact address]

[CHECK: whether we, the students, or BTU are responsible for the data (the "controller"). This changes this section.]

## 2. The short version

- We store what you need to share costs: your account, your groups, expenses and payments.
- Members of your groups see your name, the group's expenses and payments, and **your bank details and PayPal.me name, if you save them**.
- Quittie never moves money. You pay with your own bank or PayPal.
- No ads, no tracking, no analytics, and we don't sell data.
- You can delete your account at any time in the app.

## 3. What we store and why

| Data | Why | Required? |
|---|---|---|
| **Email address and password** | To log in. The login is run by Supabase (section 5). We never see your password. We copy your email into our database, and only you see it in the app. | Yes |
| **Name** | So the members of your groups know who you are. You can change it in your profile. | Yes |
| **PayPal.me name** | So people who owe you can pay you with PayPal. | No |
| **Bank account**: account holder, IBAN and, if you add it, BIC | So people who owe you can pay you by bank transfer (a QR code for banking apps, called GiroCode). Only you can enter your own account. | No |
| **Groups**: name, emoji, who is a member and since when | To share costs in a group. | Yes, to use groups |
| **Expenses**: what for, amount, date, who paid, who shares how much, who added it | To work out who owes whom. | Yes, to use groups |
| **Payments ("I've paid")**: from whom, to whom, amount, how (bank, PayPal, cash, other), who recorded it | To keep balances right after people pay each other. | Yes, to settle up |
| **Invite links** | To let people join a group. We store only a scrambled form (a hash) of the link, not the link itself. A link works for 7 days. | Only if you invite someone |
| **Number of receipt scans per day** | To limit how many scans each person can do. Only a count, never the photo or the receipt text. | Only if you scan |

**Legal basis** [CHECK]: we need this data to provide the app you signed up for (Art. 6(1)(b) GDPR). Server logs and error reports (section 4) are based on our legitimate interest in running the app safely and fixing errors (Art. 6(1)(f) GDPR).

**Receipt scanning** [CHECK: only if it is switched on]: when you scan a receipt, the photo is sent to Anthropic (section 5) to read the shop, date, total and items. Before sending, we remove the photo's hidden data, such as GPS location and camera details. We don't store or log the photo or the text read from it. The result is only a suggestion: nothing is saved until you save the expense yourself. Don't scan receipts that show more than the purchase, such as your name or card number.

### Stored in your browser

- Your **login session** (from Supabase), so you stay logged in.
- An **invite link you opened** before logging in, so the app can take you back to it. It's removed when it's used or has expired.
- Your **email address** between signing up and confirming it, for the "Resend email" button. It's gone when you close the tab.
- That you **agreed to the receipt scan notice**, so the app doesn't ask again on this device. It's saved with your account's ID, and it stays until you clear the browser's data. It isn't removed when you log out or delete your account.

We use no cookies or storage for ads, tracking or analytics.

## 4. Logs and error reports

- **Server logs**: our server writes a line for each request: the type of request, the page address and the result. Invite links are hidden in it. We never write names, emails, IBANs, PayPal.me names, passwords or login tokens to the logs. [CHECK: if Render's logs contain IP addresses, and how long Render keeps them.]
- **Error reports** (Sentry) [CHECK: only if switched on]: when something breaks on our server, Sentry gets the kind of error, where in our code it happened, and the page address with invite links hidden. It doesn't get names, emails, IBANs, PayPal.me names, the content of what you sent, IP addresses or login tokens.
- **Statistics**: we count new users, groups, expenses and payments per week. These are totals only, with no names.

## 5. Services we use

These companies run parts of Quittie for us. They may only use the data to do that.

| Service | What it does for us | What data | Where |
|---|---|---|---|
| **Supabase** | Login, sign-up and password reset emails | Email, password (stored scrambled), name, login records | [FILL IN: region of the Supabase project] |
| **Neon** | The database | Everything in section 3 | Frankfurt, Germany (AWS) |
| **Render** | Runs our server | Every request passes through it, server logs | Frankfurt, Germany |
| **Vercel** | Delivers the web app to your browser | Your browser's requests to the web app: [CHECK: IP address, browser, pages, and how long they are kept] | [FILL IN: region] |
| **Sentry** | Error reports, if switched on | Section 4 | [FILL IN: US or EU data region] |
| **Anthropic** | Reads receipt photos, if switched on | The receipt photo, without GPS and camera data | USA |
| **GitHub** | Encrypted backups, if switched on (section 6) | An encrypted copy of the database. GitHub can't read it. | [CHECK: GitHub's storage location] |

[CHECK: for each service outside the EU (Anthropic, and possibly Vercel, Sentry, Supabase, GitHub), name the legal basis for the transfer, such as the EU-US Data Privacy Framework or standard contractual clauses, and that a data processing agreement is in place.]

**PayPal and your bank** aren't our services. When you open a PayPal.me link or scan a GiroCode, you leave Quittie, and PayPal or your bank is responsible for what happens there.

## 6. How long we keep data

| Data | How long |
|---|---|
| Email, name, PayPal.me name | Until you change it or delete your account |
| Bank account | Until you remove it or delete your account |
| Expenses and payments | As long as the group exists. If you delete one, it's deleted at once. If you delete your account, they stay in the group under "Deleted user" (section 7). |
| Invite links (stored scrambled) | Kept, but they stop working after 7 days [CHECK: whether we delete old ones] |
| Receipt scan counts | Until you delete your account |
| Login data at Supabase | Until you delete your account [CHECK: how long Supabase keeps login records after that] |
| Database restore history at Neon | A few hours: Neon can restore the database to an earlier point in that time, so deleted data stays there that long [CHECK: Neon Free's current restore window] |
| Encrypted backups [CHECK: only once they are live] | Up to **30 days**. So data you delete can stay in a backup for up to 30 days. If we ever restore a backup, we delete again every account that was deleted after the backup was made. |
| Server logs (Render) | [FILL IN] |
| Web app logs (Vercel) | [FILL IN] |
| Error reports (Sentry) | [FILL IN] |
| Receipt photos at Anthropic | [CHECK: Anthropic's current retention for API data] |

## 7. Deleting your account

In the app: **Profile → ⚙ Settings → Delete account**, then type `DELETE` and tap **Delete my account for good**. If you still owe money or are owed money, the app shows it first.

What happens right away:

- Your login at Supabase is deleted, so you can't log in again.
- Your name becomes "Deleted user". Your email address, PayPal.me name, bank account and receipt scan counts are deleted.

What stays, so that the other members' balances stay correct:

- Your group memberships, and the expenses and payments you were part of, shown under "Deleted user".
- Text other people typed, such as an expense title that mentions you.

To delete only your bank account: **Profile → Bank account → Remove → Yes, remove**. To remove your PayPal.me name, empty the field in your profile and save.

Screenshots or QR codes that others saved on their own phones are out of our reach.

## 8. Your rights

You have the right to see the data we store about you, to correct it, to delete it, to limit its use, to get it in a common format, and to object to its use (Art. 15–21 GDPR). Write to the email address in section 1.

You can also complain to a data protection authority. [CHECK: which one is responsible for us, for example the Landesbeauftragte für den Datenschutz und für das Recht auf Akteneinsicht Brandenburg.]

## 9. Security

- All connections use HTTPS.
- The database and server run in Frankfurt, Germany, and the database's disks are encrypted.
- Backups are encrypted before they are stored [CHECK: only once they are live].
- IBANs, PayPal.me names, emails, passwords and login tokens are never written to logs or error reports.

## 10. Changes

If we change this notice, we update the date at the top. If a change matters for you, we tell you in the app [CHECK: or by email].
