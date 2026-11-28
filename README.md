# LanTransate — Milestone 1

Android paste → translate → draft → translate → copy companion, built with Expo, React Native and TypeScript. This is a local development milestone, not a deployed production service.

## Run on Windows (PowerShell)

Node 24 LTS and Android Studio with a configured Android Virtual Device are expected.

```powershell
Set-Location 'C:\Users\madhu\Music\LanTranlator'
npm ci
npm start
```

Start **Pixel_5** (or your preferred AVD) in Android Studio → Device Manager. In the Expo terminal press **a** to open Expo Go on the emulator. If prompted, allow Expo to install its matching Expo Go version. Keep the terminal running. Demo mode needs no `.env`, backend or Google credentials; the initial dependency and Expo Go downloads need internet. A physical phone can scan the Expo QR code with Expo Go when it and Windows share a network.

## Two-minute demo check

1. Keep **Demo mode**, select **English → Sinhala**, tap **Load sample pair**, then **Translate message**. The original stays in its editable field; the Sinhala translation appears below it, labeled DEMO.
2. Scroll to the reply. The direction must be **Sinhala → English**. Tap **Translate Reply**, then **Copy Reply**. Paste into a scratch field or another app: only `I am fine. Thank you!` should be copied.
3. Switch to **Sinhala → English**, load the sample pair again and translate both fields. The outgoing reply direction must now be **English → Sinhala**.
4. Edit either input: its old result disappears immediately. Editing the reply disables Copy Reply. Changing direction or mode clears both results.
5. Tap Translate and edit immediately during the demo's 650 ms delay. The outdated response must not appear. Also switch direction during a request.
6. Translate blank/whitespace input, more than 2,000 characters, and a phrase outside the samples. Each should show an actionable error. After fixing the input, translate again.
7. Open the keyboard, enter a multiline message, and scroll through both sections on a small display. Confirm Sinhala glyphs, line wrapping and all controls are readable. Try empty clipboard and normal Paste. Copy confirmation lasts about 3.5 seconds.

Demo phrases are fixed fixtures, not evidence of general translation quality. Informal Sinhala and Singlish are **not verified**.

## Optional live backend

Create a Google Cloud project with billing and the Cloud Translation API enabled. Create a server-side API key restricted to that API; use server IP restrictions when deploying later. The adapter uses Cloud Translation Basic v2 with explicit source/target and `format: text`. Never put the key in an `EXPO_PUBLIC_` variable.

Terminal 1:

```powershell
Set-Location 'C:\Users\madhu\Music\LanTranlator\backend'
npm ci
Copy-Item .env.example .env
notepad .env
# Replace GOOGLE_TRANSLATE_API_KEY with your own key, save, then:
npm run dev
```

Terminal 2:

```powershell
Set-Location 'C:\Users\madhu\Music\LanTranlator'
Copy-Item .env.example .env
# EXPO_PUBLIC_API_URL=http://10.0.2.2:3001 for the standard Android Emulator
npm start -- --clear
```

Select **Live mode** and translate. Live results carry a LIVE label. Google may charge for requests. The API health check is `Invoke-RestMethod http://127.0.0.1:3001/health`; it confirms the server is up, not that Google credentials work. Stop the backend and translate again to check network errors and retry after restarting it.

`10.0.2.2` is the standard Android Emulator alias for the Windows host; `localhost` inside Android refers to Android itself. For a physical phone, set backend `HOST=0.0.0.0`, use your Windows LAN IP in `EXPO_PUBLIC_API_URL`, and allow port 3001 on your private Windows network only. Restart Expo after changing public environment values. Local HTTP is for development; production requires HTTPS.

## Checks

```powershell
Set-Location 'C:\Users\madhu\Music\LanTranlator'
npm run typecheck
npm run lint
npm test -- --runInBand
npm run build
npx expo install --check
npx expo-doctor
Set-Location .\backend
npm run typecheck
npm test
npm run build
```

The mobile build command exports an Android JavaScript bundle; it is not an APK or a Play Store release. Backend tests use fake providers and local HTTP, with no Google calls or credentials. Mobile tests mock the native clipboard; actual OS clipboard behavior needs device testing.

## Structure, privacy and launch boundary

- `App.tsx`: one keyboard-aware, scrollable read/reply screen.
- `src/translation.ts`: provider interface, demo fixtures, validated live client (12 second timeout).
- `src/useTranslation.ts`: request generations discard obsolete successes and errors, including edits away and back to the same text.
- `backend/src`: bounded JSON endpoint, 2,000 UTF-16 code-unit text limit, en ↔ si validation, Google adapter (8 second timeout), safe errors and no-store responses.
- Active text and drafts are held only in React memory. No accounts, storage, analytics or conversation logging. OS clipboard content is outside this session storage policy. In live mode, the backend and Google receive the text; review Google's data terms before launch.
- Local backend has a simple process-wide 60 requests/minute limit. It is unauthenticated and intended for local testing. Internet deployment needs authentication/abuse controls, HTTPS, managed secrets, provider quotas/budget alerts, privacy review, monitoring that excludes content, and a release/security review. No deployment or remote push is included.

## Language support and roadmap

| Capability | Milestone 1 status |
| --- | --- |
| Typed English ↔ Sinhala | Demo fixtures; Google adapter implemented, real quality validation required |
| Informal Sinhala / Singlish | Unverified; collect consented real examples and review with fluent speakers |
| Tamil | Next typed-language candidate; not enabled |
| Screenshot OCR | Not implemented |
| Live speech | Not implemented |

2. Import a user-selected screenshot, extract text and let the user confirm/correct it before translation.
3. Move to an Expo development build; prototype a Kotlin MediaProjection module with user-approved capture, stop behavior and a minimal overlay on a physical phone.
4. Test existing-call feasibility on two physical Android phones and one named video-call app. Check supported captions/input without disrupting the existing call; measure delay/readability. Installing this app on both phones does not grant access to third-party call audio. A hosted call is a separate product decision.

References: [Expo Clipboard](https://docs.expo.dev/versions/latest/sdk/clipboard/), [Google text translation](https://docs.cloud.google.com/translate/docs/translate-text).
