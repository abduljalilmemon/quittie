# Beta test checklist

A step-by-step test of the live app on a phone, with two accounts. It takes about 30–45 minutes.

- Web app: https://quittie.vercel.app
- Backend: https://quittie.onrender.com

## Before you start

- **Two email addresses** you can open on the phone. Call the accounts **A** (you) and **B** (the second person).
- **Both addresses must belong to members of our Supabase team.** Until we have our own email sender, Supabase's built-in sender only delivers to team members' addresses, and only a few emails per hour. With any other address, no confirmation or reset email arrives. So use your own address for A and a teammate's for B (with the teammate there to open the email), or two addresses of team members you can open yourself.
- **Space out the emails.** The test sends at least three (two sign-ups and one password reset). If an email doesn't arrive, wait an hour before trying again, and don't tap **Resend email** many times.
- **Two browser windows on one phone**: A in a normal tab, B in a private tab (Safari: Private; Chrome: Incognito). They don't share the login. A second phone works too.
- **Your own bank account** for A, and a banking app with a QR scanner (GiroCode, sometimes called "Foto-Überweisung"). You can't scan your own screen, so show the QR code on a second device, or take a screenshot if your banking app can read QR codes from photos.
- A **PayPal.me name** for A (optional, for step 8).
- Use **small amounts** (cents to a few euros). If you really pay, pay yourself (B pays to A's account, both yours).
- If something is wrong: write down the step, the time, what you saw and what you expected. Screenshots are fine, but **cover IBANs and email addresses** before you share them.

## 0. Wake up the backend

1. Open https://quittie.onrender.com/health.

**You should see** `{"status":"ok"}`. The first time can take about a minute, because the free server sleeps after 15 quiet minutes. `{"status":"error"}` means the database can't be reached: stop and check Render and Neon.

## 1. Sign up (A, normal tab)

1. Open https://quittie.vercel.app and tap **Sign up**.
2. Enter a name ("Test A"), A's email and a password, and send the form.

**You should see** a page asking you to confirm your email, with a **Resend email** button.

3. Open the email from Supabase and tap the link.

**You should see** the login page. Log in with A.

**You should see** the dashboard, with no groups and no expenses yet.

**Also try:** signing up again with the same email. **You should see** "There is already an account with this email. Log in instead." [Supabase may hide this to protect privacy: note what you see.]

## 2. Sign up (B, private tab)

Do step 1 again in the private tab, with B's email and the name "Test B".

**You should see** B's empty dashboard.

## 3. Create a group (A)

1. Go to **Groups → + New group**, enter "Beta test", pick an emoji and tap **Create group**.

**You should see** the group page with one member, Test A, and a balance of 0,00 €.

## 4. Invite (A → B)

1. On the group page, tap **Invite**.

**You should see** an invite link with the text "Anyone with this link can join until …" (7 days from now).

2. Tap **Copy link** (it shows "Copied") and open the link in B's private tab.

**You should see** the group's name, emoji and member count, and a **Join group** button. B's email, A's email and any IBAN are not shown.

3. Tap **Join group**.

**You should see** the group with two members: Test A and Test B, both at 0,00 €.

**Also try:** opening the invite link in another private tab where nobody is logged in. Log in as B there. **You should see** the invite again after logging in, not the dashboard.

## 5. Add expenses (A)

1. Tap **+ Add expense**. "What for": "Coffee", "Amount in €": `3,00`, "Paid by": Test A, "Split": **Equally** between Test A and Test B. Tap **Save**.

**You should see** "Coffee 3,00 €" in the group's expenses. Balances: Test A **+1,50 €**, Test B **−1,50 €**.

2. Add a second expense: "Odd cents", `0,05`, paid by Test A, **Equally** between both.

**You should see**, when you tap the expense, shares of 0,03 € and 0,02 € (one cent more for one person, never a fraction of a cent). The balances still add up to exactly 0,00 €: Test A +1,52 € or +1,53 €, Test B the same amount negative.

3. In B's tab, reload the group page.

**You should see** the same two expenses and the same balances.

**Also try:** an amount like `12,345` or `-1`. **You should see** "Enter an amount like 12,50."

## 6. Bank account and PayPal.me (A)

1. Go to **Profile** and tap **Add bank account**.

**You should see** the notice: "Members of your groups can see this so they can pay you. Anyone who joins with an invite link becomes a member."

2. Enter the account holder (your name as the bank knows it) and your IBAN, then tap **Save**.

**You should see** the IBAN shortened, like "DE89 •••• 3000", never in full on the profile.

3. In the profile, enter your PayPal.me name (without "paypal.me/") and tap **Save**.

**You should see** "Profile saved." and "paypal.me/yourname" under Payment details.

**Also try:** an IBAN with one digit wrong. **You should see** an error, and nothing is saved.

## 7. GiroCode (B pays A)

1. In B's tab, go to **Settle up**.

**You should see** under "You pay": Test A with the amount from step 5.

2. Tap **Pay**, then pick **Bank QR (GiroCode)** under "How do you pay?".

**You should see** a QR code, the account holder, A's IBAN with a **Copy IBAN** button, and a reference.

3. Scan the QR code with your banking app (from a second device or a screenshot).

**You should see** in the banking app: A's name as the recipient, A's IBAN, the exact amount, and the reference. Check that umlauts (ä, ö, ü) in the name or reference look right. You don't have to send it. If you do, it's a transfer to yourself.

## 8. PayPal.me (B pays A)

1. Still in B's panel, pick **PayPal.me**.

**You should see** "Opens PayPal with … filled in" and a link starting with `paypal.me/`.

2. Tap the link.

**You should see** PayPal with A as the recipient and the amount in EUR. Cancel there: no need to pay.

## 9. Mark as paid (B)

1. Back in Quittie, tap **I've paid …**.

**You should see** under "You pay": "You don't owe anyone. 🎉". The payment appears in the group's payment list.

2. In A's tab, open **Settle up**.

**You should see** "Nobody owes you right now." Both balances in the group are 0,00 €.

**Also try:** delete the payment ("Delete this payment? The debt comes back." → **Yes, delete**). **You should see** the debt again. Then mark it as paid again.

## 10. Password reset (A)

1. Log out (**Profile → Log out**). On the login page, tap **Forgot password?**, enter A's email and tap **Send reset link**.
2. Open the email and tap the link.

**You should see** a form with **New password** and **Confirm new password**.

3. Enter a new password twice and save.

**You should see** "Your new password is saved."

4. Log out and log in with the **new** password: it works. Then try the **old** one.

**You should see** that the old password doesn't work.

## 11. Delete an account (B)

1. In B's tab, add a small expense paid by Test A ("Water", `1,00`, split equally), so B owes A 0,50 €.
2. Go to **Profile → ⚙ Settings → Delete account**.

**You should see** "You are not settled up yet:" with "Beta test" and B's balance.

3. Type `DELETE` and tap **Delete my account for good**.

**You should see** that B is logged out.

4. Try to log in as B.

**You should see** that the login fails.

5. In A's tab, reload the group.

**You should see** B as **"Deleted user"**. The expenses and the payment are still there, and the balances still add up to 0,00 € (A +0,50 €, "Deleted user" −0,50 €).

## After the test

- Delete the test accounts you don't need (step 11 for A too), or keep A for the next test.
- Note any problems in a GitHub issue, without IBANs or email addresses.
- Check that the Render logs from the test show no names, emails or IBANs, and invite links only as `/invites/***`.
