# पक्की ज़ुबान · Pakki Zubaan

A spoken record of the wage a daily-wage worker was promised.

A construction worker hired at a labour chowk says the deal out loud ("Verma thekedar, Sector 62 site, 600 rupaye roz"). The app reads it back, and the contractor can add his own "haan, pakka" later with one tap. Each evening the worker says whether he worked a full or half day. On payday he asks "Mera kitna banta hai?" and the app speaks the amount due. If he is underpaid, "shikayat bhejo" sends the record to a helpline on WhatsApp.

Built for the Scaler × Wispr Flow hackathon, "India Runs on Voice". Theme: livelihoods and small business.

## Run it

```bash
docker compose up
```

Open http://localhost:8080 in Chrome and allow the microphone. No `.env` file or keys are needed.

Without Docker (Node 24 or newer):

```bash
npm install
npm run build
npm start
```

## Settings

All optional. Copy `.env.example` to `.env` to change them.

| Variable | What it does | When unset |
| --- | --- | --- |
| `HELPLINE_WHATSAPP` | WhatsApp number complaints go to (digits, with country code) | Complaint opens WhatsApp's contact picker |
| `PORT` | Server port | 8080 |
| `DB_PATH` | Backup database file | `./data/pakki-zubaan.db` |

## The voice flow

1. **New deal.** Say the contractor, the site and the daily rate in one sentence. The app reads it back and saves nothing until it hears "haan". Say "nahi" and it re-asks only the part that is wrong.
2. **Contractor's yes (optional).** The deal is saved as soon as the worker confirms it. A button on the deal card records the contractor saying "haan, pakka" if he agrees to.
3. **Daily check-in.** "Aaj poora din", "aadha din" or "nahi". "200 advance liya" logs an advance.
4. **Payday.** "Mera kitna banta hai?" The app answers with days x rate - advances.
5. **Complaint.** "Shikayat bhejo" prepares the slip for WhatsApp.
6. **Correction.** "Galat hai, theek karo" removes the last entry.
7. **Contacts.** "नंबर जोड़ो" picks a contractor from the phone's contact list (Android Chrome). Saved contractors show as chips on the home screen. Tap one and only the site and rate need to be said, and the slip goes straight to that contractor's WhatsApp. Browsers without a contact picker take the name and number by voice. Contact numbers stay on the phone and are stripped from the server backup.

Hindi and Telugu are supported. The app understands both scripts, Hinglish, and the different words people use for the same thing: thekedar / mestri / seth, dihadi / mazdoori / kooli, advance / peshgi / udhaar / appu, and "done" or "sorted" for yes. The word lists are in `src/lib/words.ts`.

When voice fails twice (noise, a refused microphone), large tap chips appear. The worker is never asked to type.

## How it is built

- **Screens:** React, Tailwind, Framer Motion, built with Vite. Installable on Android as a web app (Add to Home screen).
- **Voice in:** the browser's Web Speech API (`hi-IN`, `te-IN`). **Voice out:** `speechSynthesis`.
- **The record:** `MediaRecorder` keeps the audio clip of the deal and of the contractor's yes. Each clip gets a SHA-256 fingerprint, and the deal gets a seal made from its terms and clip fingerprints, so an edited record can be detected.
- **Storage:** the phone is the source of truth. Deals are in `localStorage`, audio in IndexedDB, and a service worker caches the app, so logging days and checking the amount work with no internet.
- **Server:** Express with SQLite (`node:sqlite`). It serves the app and keeps a text backup of each phone's deals. Audio is never uploaded.

```
src/lib/parse.ts     turns a spoken sentence into a deal, an amount, a yes/no, an intent
src/lib/words.ts     vocabulary in Hindi, Hinglish and Telugu
src/lib/ledger.ts    days x rate - advances
src/flows.ts         the conversations (new deal, check-in, payday, complaint)
src/lib/speech.ts    listening, recording and speaking
server/index.js      static files, /api/sync backup, /api/config
```

## Tests

```bash
npm test
```

The parsing and wage maths are unit-tested. To walk through the flows without a microphone, open `http://localhost:8080/?debug=1`; a text box stands in for speech.

## What it depends on, and the limits

- **Browser speech recognition.** In Chrome this is a free Google service. It needs an internet connection at the moment of speaking and works only in Chrome-based browsers. Recognition of strong regional accents and noisy sites is the biggest quality risk, which is why every amount is read back before it is saved.
- **Microphone access needs HTTPS** on any address other than `localhost`, so a phone needs the deployed link, not a LAN address.
- **A recording is evidence, not a court document.** Indian courts ask for a certificate with electronic records. The slip is designed for helplines and union workers, who settle most wage disputes.
- **The contractor may refuse to speak.** The app still works as the worker's own spoken diary.
- **Backups have no login yet.** Each phone's random device id is the key to its backup.

## Live site

A static copy runs at https://ekupekuai.github.io/pakki-zubaan/ (GitHub Pages). It has no server behind it, so records stay on the phone and are not backed up there. To rebuild it:

```
VITE_BASE=/pakki-zubaan/ SITE_URL=https://ekupekuai.github.io/pakki-zubaan npx vite build --outDir dist-pages
```

The contents of `dist-pages` go to the `gh-pages` branch.
