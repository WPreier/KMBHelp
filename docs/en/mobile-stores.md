# App stores

This version is being updated. Certificates, store policies and the Apple and Google accounts of the GmbH are still missing and are not in this repository.

The app is `apps/mobile`. One codebase for iOS and Android. In production it speaks only `https://helpdesk.kmbcloud.at`. Builds run via EAS, not on the helpdesk server. `eas.json` contains no tokens, no team ID and no keys.

## What the app shows

The title bar has search, language and light/dark. The menu has File a ticket, Guides and Dashboard. The File a ticket page matches the website: category, impact, subject, description, date, name, staff, calendar and priority, source `app`. The app does not show the list of open tickets. Guides contain the text. Search is in the title bar.

The Apple and Google accounts of the GmbH come later. Until then the app can be checked on a device with `pnpm start`. Builds and store entries wait for these accounts.

Sign-in, logos and the IT list are not shown in the app. The dashboard uses an already stored session. The app stores only the session cookies `kmbhelp_session` and `kmbhelp_csrf` in the secure storage of the device. The password is not stored. First setup of passkey or TOTP stays in the browser.

Bundle ID, already in the project: `at.kmbcloud.helpdesk`.

## Start on a device

In the folder `apps/mobile`:

```bash
pnpm start
```

The start file is `index.ts` in this folder. `expo/AppEntry.js` looks for `App` relative to the package. Under pnpm the package sits in `.pnpm`, and this relative path does not find `App.tsx`. The web preview needs `react-dom` in the same version as `react`, here 19.1.0.

The API address is `https://helpdesk.kmbcloud.at`. For the local API on the same machine the shell sets `EXPO_PUBLIC_API_ORIGIN=http://127.0.0.1:3000`. The client rejects an `http` address of another machine.

## Apple

Account of the GmbH, not of a private employee. The account name is still open. With EAS Build no Mac is needed. The developer account is still required.

Order, once the account exists: create app ID `at.kmbcloud.helpdesk`, distribute internally via TestFlight. A public store is the wrong place for a firm-only app. Apple Business Manager or TestFlight are enough. EAS creates certificates and profiles; the credentials stay as an EAS secret outside Git.

Face ID: the text is in `app.json` under `NSFaceIDUsageDescription`.

## Google

Play Console account of the GmbH. The name is still open. Internal test track, the same app ID `at.kmbcloud.helpdesk`. The signing key stays with Play App Signing or as an EAS secret, not in the repository.

## What is still missing

- Which Apple team and which Play account belong to the GmbH.
- The store policies, privacy text and age rating then in force.
- Whether the app is listed only internally or also publicly. The proposal remains internal.
