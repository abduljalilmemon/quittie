<!--
ENTWURF, keine Rechtsberatung. Vor der Veröffentlichung:
- alle [AUSFÜLLEN: ...] ausfüllen, außer der Postanschrift (siehe unten)
- alle [PRÜFEN: ...] prüfen und die Markierung entfernen
- gleich halten mit der englischen Fassung (privacy.md)
Niemals eine private Postanschrift in dieses Repo committen (es ist öffentlich). Der Platzhalter [AUSFÜLLEN: Postanschrift] bleibt hier. Wo die Anschrift hinkommt, entscheiden wir, wenn die Webseite gebaut wird.
Die App ist zurzeit nur auf Englisch, daher nennt dieser Text die Knöpfe mit ihrem englischen Namen.
-->

# Datenschutzerklärung

Stand: [AUSFÜLLEN: Datum]

Quittie ist eine kostenlose App, mit der man Kosten mit Freunden, Mitbewohnern und Gruppen teilt. Sie ist ein Studierendenprojekt an der BTU Cottbus-Senftenberg und in einer Testphase (Beta). Hier steht, welche Daten wir speichern, warum, wer sie sehen kann und wie du sie löschst.

English version: [privacy.md](privacy.md).

## 1. Verantwortlich

[AUSFÜLLEN: vollständige Namen der Verantwortlichen]
[AUSFÜLLEN: Postanschrift]
E-Mail: [AUSFÜLLEN: Kontaktadresse]

[PRÜFEN: ob wir als Studierende oder die BTU für die Daten verantwortlich sind („Verantwortlicher“). Davon hängt dieser Abschnitt ab.]

## 2. Kurz gesagt

- Wir speichern, was du zum Kostenteilen brauchst: dein Konto, deine Gruppen, Ausgaben und Zahlungen.
- Mitglieder deiner Gruppen sehen deinen Namen, die Ausgaben und Zahlungen der Gruppe und **deine Bankverbindung und deinen PayPal.me-Namen, wenn du sie speicherst**.
- Quittie bewegt nie Geld. Du bezahlst mit deiner eigenen Bank oder mit PayPal.
- Keine Werbung, kein Tracking, keine Analyse-Tools, und wir verkaufen keine Daten.
- Du kannst dein Konto jederzeit in der App löschen.

## 3. Was wir speichern und warum

| Daten | Wozu | Pflicht? |
|---|---|---|
| **E-Mail-Adresse und Passwort** | Zum Anmelden. Die Anmeldung läuft über Supabase (Abschnitt 5). Dein Passwort sehen wir nie. Deine E-Mail-Adresse kopieren wir in unsere Datenbank, und in der App siehst nur du sie. | Ja |
| **Name** | Damit die Mitglieder deiner Gruppen wissen, wer du bist. Du kannst ihn im Profil ändern. | Ja |
| **PayPal.me-Name** | Damit dich Leute, die dir Geld schulden, mit PayPal bezahlen können. | Nein |
| **Bankverbindung**: Kontoinhaber, IBAN und, wenn du sie angibst, BIC | Damit dich Leute, die dir Geld schulden, per Überweisung bezahlen können (ein QR-Code für Banking-Apps, der GiroCode). Nur du kannst dein eigenes Konto eintragen. | Nein |
| **Gruppen**: Name, Emoji, wer Mitglied ist und seit wann | Zum Kostenteilen in einer Gruppe. | Ja, für Gruppen |
| **Ausgaben**: wofür, Betrag, Datum, wer bezahlt hat, wer wie viel trägt, wer sie eingetragen hat | Um auszurechnen, wer wem wie viel schuldet. | Ja, für Gruppen |
| **Zahlungen („I've paid“)**: von wem, an wen, Betrag, wie (Bank, PayPal, bar, anders), wer sie eingetragen hat | Damit die Salden stimmen, nachdem ihr euch bezahlt habt. | Ja, zum Ausgleichen |
| **Einladungslinks** | Damit Leute einer Gruppe beitreten können. Wir speichern nur eine unkenntlich gemachte Form (einen Hash) des Links, nicht den Link selbst. Ein Link gilt 7 Tage. | Nur wenn du jemanden einlädst |
| **Anzahl der Beleg-Scans pro Tag** | Um zu begrenzen, wie viele Scans jede Person machen kann. Nur eine Zahl, nie das Foto oder der Text des Belegs. | Nur wenn du scannst |

**Rechtsgrundlage** [PRÜFEN]: Wir brauchen diese Daten, um dir die App bereitzustellen, für die du dich angemeldet hast (Art. 6 Abs. 1 lit. b DSGVO). Server-Logs und Fehlerberichte (Abschnitt 4) beruhen auf unserem berechtigten Interesse, die App sicher zu betreiben und Fehler zu beheben (Art. 6 Abs. 1 lit. f DSGVO).

**Beleg-Scan** [PRÜFEN: nur wenn er eingeschaltet ist]: Wenn du einen Beleg scannst, wird das Foto an Anthropic (Abschnitt 5) geschickt, um Geschäft, Datum, Summe und Posten zu lesen. Vorher entfernen wir die versteckten Daten des Fotos, zum Beispiel den GPS-Standort und Kameradaten. Wir speichern und protokollieren weder das Foto noch den daraus gelesenen Text. Das Ergebnis ist nur ein Vorschlag: Nichts wird gespeichert, bis du die Ausgabe selbst speicherst. Scanne keine Belege, auf denen mehr als der Einkauf steht, zum Beispiel dein Name oder deine Kartennummer.

### In deinem Browser gespeichert

- Deine **Anmeldung** (von Supabase), damit du angemeldet bleibst.
- Ein **Einladungslink, den du vor dem Anmelden geöffnet hast**, damit die App dich danach dorthin zurückbringt. Er wird gelöscht, wenn er benutzt wurde oder abgelaufen ist.
- Deine **E-Mail-Adresse** zwischen Registrierung und Bestätigung, für den Knopf „Resend email“. Sie ist weg, wenn du den Tab schließt.
- Dass du dem **Hinweis zum Beleg-Scan zugestimmt** hast, damit die App auf diesem Gerät nicht noch einmal fragt. Das wird mit der ID deines Kontos gespeichert und bleibt, bis du die Daten des Browsers löschst. Beim Abmelden oder Löschen des Kontos wird es nicht entfernt.

Wir verwenden keine Cookies oder Speicher für Werbung, Tracking oder Analyse.

## 4. Logs und Fehlerberichte

- **Server-Logs**: Unser Server schreibt für jede Anfrage eine Zeile: die Art der Anfrage, die Seitenadresse und das Ergebnis. Einladungslinks sind darin unkenntlich gemacht. Namen, E-Mail-Adressen, IBANs, PayPal.me-Namen, Passwörter und Anmelde-Tokens schreiben wir nie in die Logs. [PRÜFEN: ob die Logs bei Render IP-Adressen enthalten und wie lange Render sie aufbewahrt.]
- **Fehlerberichte** (Sentry) [PRÜFEN: nur wenn eingeschaltet]: Wenn auf unserem Server etwas schiefgeht, bekommt Sentry die Art des Fehlers, die Stelle in unserem Code und die Seitenadresse ohne Einladungslinks. Sentry bekommt keine Namen, E-Mail-Adressen, IBANs, PayPal.me-Namen, Inhalte deiner Eingaben, IP-Adressen oder Anmelde-Tokens.
- **Statistik**: Wir zählen neue Nutzer, Gruppen, Ausgaben und Zahlungen pro Woche. Das sind nur Summen, ohne Namen.

## 5. Dienste, die wir nutzen

Diese Unternehmen betreiben Teile von Quittie für uns. Sie dürfen die Daten nur dafür verwenden.

| Dienst | Was er für uns macht | Welche Daten | Wo |
|---|---|---|---|
| **Supabase** | Anmeldung, E-Mails zur Registrierung und zum Zurücksetzen des Passworts | E-Mail, Passwort (nur als Hash gespeichert, nicht lesbar), Name, Anmeldeprotokolle | [AUSFÜLLEN: Region des Supabase-Projekts] |
| **Neon** | Die Datenbank | Alles aus Abschnitt 3 | Frankfurt, Deutschland (AWS) |
| **Render** | Betreibt unseren Server | Jede Anfrage läuft darüber, Server-Logs | Frankfurt, Deutschland |
| **Vercel** | Liefert die Web-App an deinen Browser | Die Anfragen deines Browsers an die Web-App: [PRÜFEN: IP-Adresse, Browser, Seiten, und wie lange sie gespeichert werden] | [AUSFÜLLEN: Region] |
| **Sentry** | Fehlerberichte, wenn eingeschaltet | Abschnitt 4 | [AUSFÜLLEN: Datenregion USA oder EU] |
| **Anthropic** | Liest Belegfotos, wenn eingeschaltet | Das Belegfoto, ohne GPS- und Kameradaten | USA |
| **GitHub** | Verschlüsselte Backups, wenn eingeschaltet (Abschnitt 6) | Eine verschlüsselte Kopie der Datenbank. GitHub kann sie nicht lesen. | [PRÜFEN: Speicherort bei GitHub] |

[PRÜFEN: Für jeden Dienst außerhalb der EU (Anthropic und eventuell Vercel, Sentry, Supabase, GitHub) die Rechtsgrundlage für die Übermittlung nennen, zum Beispiel das EU-US Data Privacy Framework oder Standardvertragsklauseln, und dass ein Auftragsverarbeitungsvertrag besteht.]

**PayPal und deine Bank** sind nicht unsere Dienste. Wenn du einen PayPal.me-Link öffnest oder einen GiroCode scannst, verlässt du Quittie, und für alles Weitere ist PayPal oder deine Bank verantwortlich.

## 6. Wie lange wir Daten speichern

| Daten | Wie lange |
|---|---|
| E-Mail, Name, PayPal.me-Name | Bis du sie änderst oder dein Konto löschst |
| Bankverbindung | Bis du sie entfernst oder dein Konto löschst |
| Ausgaben und Zahlungen | Solange die Gruppe besteht. Löschst du eine, ist sie sofort gelöscht. Löschst du dein Konto, bleiben sie in der Gruppe unter „Deleted user“ (Abschnitt 7). |
| Einladungslinks (nur als Hash gespeichert) | Bleiben gespeichert, funktionieren aber nach 7 Tagen nicht mehr [PRÜFEN: ob wir alte löschen] |
| Anzahl der Beleg-Scans | Bis du dein Konto löschst |
| Anmeldedaten bei Supabase | Bis du dein Konto löschst [PRÜFEN: wie lange Supabase Anmeldeprotokolle danach aufbewahrt] |
| Wiederherstellungsverlauf der Datenbank bei Neon | Einige Stunden: So weit kann Neon die Datenbank zurücksetzen, so lange bleiben gelöschte Daten dort [PRÜFEN: aktuelles Zeitfenster bei Neon Free] |
| Verschlüsselte Backups [PRÜFEN: erst wenn sie laufen] | Bis zu **30 Tage**. Gelöschte Daten können also bis zu 30 Tage in einem Backup bleiben. Wenn wir jemals ein Backup zurückspielen, löschen wir alle Konten erneut, die nach dem Backup gelöscht wurden. |
| Server-Logs (Render) | [AUSFÜLLEN] |
| Logs der Web-App (Vercel) | [AUSFÜLLEN] |
| Fehlerberichte (Sentry) | [AUSFÜLLEN] |
| Belegfotos bei Anthropic | [PRÜFEN: aktuelle Speicherdauer von Anthropic für API-Daten] |

## 7. Konto löschen

In der App: **Profile → ⚙ Settings → Delete account**, dann `DELETE` eintippen und auf **Delete my account for good** tippen. Wenn du noch Geld schuldest oder bekommst, zeigt die App das vorher an.

Was sofort passiert:

- Deine Anmeldung bei Supabase wird gelöscht, du kannst dich nicht mehr anmelden.
- Dein Name wird zu „Deleted user“. Deine E-Mail-Adresse, dein PayPal.me-Name, deine Bankverbindung und die Anzahl deiner Beleg-Scans werden gelöscht.

Was bleibt, damit die Salden der anderen Mitglieder stimmen:

- Deine Gruppenmitgliedschaften und die Ausgaben und Zahlungen, an denen du beteiligt warst, unter „Deleted user“.
- Text, den andere eingegeben haben, zum Beispiel ein Ausgabentitel, der dich erwähnt.

Nur die Bankverbindung löschen: **Profile → Bank account → Remove → Yes, remove**. Den PayPal.me-Namen entfernst du, indem du das Feld im Profil leerst und speicherst.

Screenshots oder QR-Codes, die andere auf ihren eigenen Handys gespeichert haben, können wir nicht löschen.

## 8. Deine Rechte

Du hast das Recht, die über dich gespeicherten Daten einzusehen, sie berichtigen oder löschen zu lassen, ihre Verarbeitung einzuschränken, sie in einem gängigen Format zu bekommen und der Verarbeitung zu widersprechen (Art. 15–21 DSGVO). Schreib dafür an die E-Mail-Adresse in Abschnitt 1.

Du kannst dich auch bei einer Datenschutz-Aufsichtsbehörde beschweren. [PRÜFEN: welche für uns zuständig ist, zum Beispiel die Landesbeauftragte für den Datenschutz und für das Recht auf Akteneinsicht Brandenburg.]

## 9. Sicherheit

- Alle Verbindungen laufen über HTTPS.
- Datenbank und Server laufen in Frankfurt, Deutschland, und die Festplatten der Datenbank sind verschlüsselt.
- Backups werden verschlüsselt, bevor sie gespeichert werden [PRÜFEN: erst wenn sie laufen].
- IBANs, PayPal.me-Namen, E-Mail-Adressen, Passwörter und Anmelde-Tokens landen nie in Logs oder Fehlerberichten.

## 10. Änderungen

Wenn wir diese Erklärung ändern, aktualisieren wir oben das Datum. Wenn eine Änderung für dich wichtig ist, sagen wir es dir in der App [PRÜFEN: oder per E-Mail].
