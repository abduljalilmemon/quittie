# GiroCode and PayPal.me

Owner: `area:platform`. Quittie never holds or moves money. We only show the payer a QR code or a link with the right details already filled in. The payer confirms the transfer in their own banking app or PayPal.

## 1. GiroCode (EPC QR code)

"GiroCode" is the German name for the **EPC QR code** (European Payments Council, document EPC069-12). A banking app that scans it opens a SEPA credit transfer with the name, IBAN, amount and purpose already filled in. Most German banking apps support it. We still test with the real apps our beta users have (see issue "GiroCode prototype and iPhone check").

### Payload

The payload is plain text, **one field per line**, lines separated by `\n` (LF). Fields stay in this order. Leave an optional field empty, but keep its line, as long as a later field is used. **Don't** put a line break after the last field you use.

| # | Field | Value we use | Rules |
| --- | --- | --- | --- |
| 1 | Service tag | `BCD` | fixed |
| 2 | Version | `002` | `002` makes the BIC optional (`001` requires it) |
| 3 | Character set | `1` | `1` = UTF-8 |
| 4 | Identification | `SCT` | SEPA Credit Transfer |
| 5 | BIC | empty, or the BIC if the user gave one | optional in version 002, 8 or 11 characters |
| 6 | Beneficiary name | name of the person to pay | required, max **70** characters |
| 7 | Beneficiary IBAN | IBAN, no spaces, uppercase | required, max **34** characters |
| 8 | Amount | `EUR` + amount, e.g. `EUR12.34` | `EUR0.01` to `EUR999999999.99`. Dot as decimal separator, at most 2 decimals, no thousands separator |
| 9 | Purpose code | empty | optional, 4 characters |
| 10 | Structured reference | empty | optional, max 35. Use **either** 10 **or** 11, not both |
| 11 | Remittance text | e.g. `Quittie: WG Einkauf` | optional, max **140** characters |
| 12 | Info for the payer | empty | optional, max 70 |

Whole payload: max **331 bytes**. Count bytes, not characters: in UTF-8, `ä` is 2 bytes. QR error correction level: **M**.

### From cents to the amount field

Never go through a float:

```python
def epc_amount(cents: int) -> str:
    if not 1 <= cents <= 99_999_999_999:
        raise ValueError("amount out of range for EPC QR")
    return f"EUR{cents // 100}.{cents % 100:02d}"   # 1234 -> "EUR12.34", 5 -> "EUR0.05"
```

### Example

€12.34 to Max Mustermann, no BIC:

```
BCD
002
1
SCT

Max Mustermann
DE89370400440532013000
EUR12.34


Quittie: WG Einkauf
```

(This is the standard example IBAN used in documentation, not a real account.)

### Which IBANs (SEPA only)

A GiroCode is a SEPA credit transfer, so we only accept IBANs from SEPA countries, each with its exact length. That's checked when a bank account is saved and again when a GiroCode is made (`normalize_iban`, `SEPA_IBAN_LENGTHS` in `backend/app/payments/girocode.py`).

- **Countries:** from the EPC's official list, [EPC409-09 "EPC List of SEPA Scheme Countries", version 8.0 of 24 December 2025](https://www.europeanpaymentscouncil.eu/document-library/other/epc-list-sepa-scheme-countries) ([PDF](https://www.europeanpaymentscouncil.eu/sites/default/files/kb/file/2025-12/EPC409-09%20EPC%20List%20of%20SEPA%20Scheme%20Countries%20v8.0.pdf)). That's 41 countries: 27 EU, 3 EEA and 11 others, including Albania, Montenegro, Moldova and North Macedonia (from 5 October 2025) and Serbia (from May 2026). Gibraltar, a territory with its own IBAN code (GI), makes 42 IBAN codes in total.
- **Lengths:** for example DE 22, AT 20, FR 27, NO 15, MT 31. All 42 were checked against the `iban.dat` file of [python-stdnum](https://github.com/arthurdejong/python-stdnum/blob/master/stdnum/iban.dat), which is generated from the [SWIFT IBAN Registry](https://www.swift.com/standards/data-standards/iban) (release 101), and match. We did not read SWIFT's own registry file. When SWIFT publishes a new release, compare again.
- **Territories use another country's IBAN code** (EPC409-09, section 5):
  - Åland uses FI.
  - French Guiana, Guadeloupe, Martinique, Mayotte, Réunion, Saint Barthélemy, Saint Martin and Saint Pierre and Miquelon use FR.
  - Guernsey, Jersey and the Isle of Man use GB.
  - The Azores and Madeira use PT, and the Canary Islands use ES.

  Their own ISO codes (GP, GG, AX …) are never an IBAN prefix and are refused.
- When the EPC publishes a new version of the list, update the table and the test `tests/test_girocode_sepa.py`.

### Bank-safe name and reference

SEPA guarantees only a basic Latin character set: `a–z A–Z 0–9 / - ? : ( ) . , ' +` and the space. Anything else may be refused or garbled by a bank. The GiroCode therefore gets a converted copy of the name and the reference. **What's saved and shown in the app stays as typed.**

| | Name (account holder) | Reference |
| --- | --- | --- |
| `ä ö ü Ä Ö Ü ß` | **kept**: banks compare the name with the account (Verification of Payee) | spelled out: `ae oe ue Ae Oe Ue ss`, since a bank outside Germany may not accept umlauts and nobody checks the reference |
| Accented letters (`é ż ć ë`) | the letter without the accent: `José` becomes `Jose`. An accent with no ready-made letter (Yoruba `Ọ̀`) is dropped too, never turned into a space | the same |
| Letters without a base letter | `Ł` → `L`, `Ø` → `O`, `Æ` → `AE`, `Đ` → `D`, `Þ` → `TH` … | the same |
| `&` | `+` | `+` |
| Typographic hyphens, dashes and apostrophes (`‐ ‑ – — ’`) | `-` and `'` | the same |
| Emoji, other scripts, other symbols | removed (spaces collapsed) | removed |

- **Saving a bank account** is refused if the converted name has no letter left, for example a name only in Chinese characters: *"Please type your name in Latin letters, as on your bank card."*
- **The reference** is `Quittie: <group name>`, converted, so `🏖️ Döner & Café` becomes `Quittie: Doener + Cafe`. If nothing usable is left of the group name (only emoji, for example), it's just `Quittie`. `reference` in the API is exactly the text in the GiroCode, also when it had to be shortened to fit 331 bytes.
- **An account saved before these rules** that breaks them (for example a non-SEPA IBAN) gives no GiroCode: `bank_transfer` is `null` and PayPal.me and cash still work. It's never an error 500. The log says only that a saved account couldn't make a GiroCode, without the IBAN or the name.
- We haven't checked how the banks' name check treats names without their accents, so `Jose` vs. `José` may give a warning. Users with such names should type them as on their bank card.

### What to test

- Amounts: 1 cent (`EUR0.01`), whole euros (we always write 2 decimals: `EUR10.00`), the maximum, and that 0 and negative amounts are rejected.
- Names longer than 70 characters (cut them, at a character boundary, not mid-UTF-8), names with umlauts, accents, emoji and other scripts (see "Bank-safe name and reference").
- IBANs from every SEPA country with the right length, one character too few or too many, territory codes, and countries outside SEPA.
- Remittance text longer than 140 characters is cut.
- A line break typed by the user in the name or text is removed (it would shift every field after it).
- The IBAN checksum (mod 97) is checked before we make a code. A missing IBAN means no GiroCode, so show the PayPal.me link or "ask for bank details".
- Payload ≤ 331 bytes.
- Scan the result with at least 2 real German banking apps.

### The QR image

Code: `backend/app/payments/girocode_qr.py` (`epc_qr_png`, `epc_qr_svg`), built with [segno](https://pypi.org/project/segno/) (BSD, no dependencies).

- **Byte mode, UTF-8.** We pass bytes to segno, so it can't pick ISO-8859-1 for names with umlauts.
- **Level M, never higher.** segno raises the level by default when the data has room (for example a Norwegian IBAN with a short name gives Q). We switch that off.
- **At most version 13.** 13-M holds exactly 331 bytes, so the longest payload just fits.
- **PNG for screens:** 10 pixels per module and the standard white border of 4 modules. Without the border many scanners fail.

### Try it with your banking app

From `backend/`:

```sh
uv run python -m scripts.make_girocode
```

The script asks for name, IBAN, amount and reference (prompts, so the IBAN isn't in your shell history) and saves a PNG in `backend/girocodes/`, which git ignores. It prints only the file path. The IBAN does show on screen while you type, so don't run it while sharing your screen. **The PNG contains the IBAN: delete it after the scan.**

Type the **account holder's exact name**. Since October 2025, banks in the euro area check the name against the IBAN (Verification of Payee) and warn if it doesn't match.

## 2. PayPal.me link

If the person to be paid has a PayPal.me name, we can link to:

```
https://paypal.me/<name>/<amount>EUR
```

Example: `https://paypal.me/maxmustermann/12.34EUR`

- `<amount>` uses a **dot** and 2 decimals, made from cents the same way as above (without the `EUR` prefix).
- `<name>` is the user's PayPal.me name. Store only the name, not a full URL. Allow letters and digits only, so the link can't be bent into another URL.
- PayPal can't prefill a purpose text. The payer also picks "friends and family" themselves. We can't control that, but we can show a hint.
- Always URL-encode the name, even after validation.

## 3. Privacy (GDPR) for IBANs and PayPal names

An IBAN belongs to a person, so it is **personal data** under the GDPR. A PayPal.me name is too. Rules for Quittie:

- **Why we store it:** only so that members of your groups can pay you. Say exactly that on the privacy page. The legal basis is providing the service the user asked for (Art. 6(1)(b) GDPR).
- **Only the user enters their own IBAN.** Nobody can enter someone else's.
- **Optional.** Quittie works without an IBAN; there's just no GiroCode for paying you then.
- **Who sees it:** members of your groups. Anyone who joins with an invite link becomes a member. The app shows it on the settle-up screen when the member owes you, but that is not a protection: any member can add an entry that makes them owe you, so treat it as visible to all members. Before saving, the app shows: "Members of your groups can see this so they can pay you. Anyone who joins with an invite link becomes a member." It is never in group lists, exports or the API response for other screens.
- **Store as little as possible:** IBAN, optionally BIC, and the name to put on the transfer. No bank name, no balances, no bank login. Ever.
- **Protect it:** encrypt the column at rest, or at least use a database with encrypted disks. Hosting is in the **EU** (see the staging issue).
- **Never log it:** no IBANs in server logs, Sentry events, analytics or test fixtures. Configure Sentry to scrub fields named `iban`/`bic`. Tests use the example IBAN above.
- **Deletion:** the user can remove their IBAN at any time. Deleting an account deletes it immediately. Old QR codes on other phones are out of our hands, so don't cache the payload anywhere.
- **Access and export:** a user who asks for their data (Art. 15) gets their own IBAN back. That's easy if it's in one table.

This isn't legal advice. Before the public launch in April, have someone check the privacy page (BTU may offer help for student projects).
