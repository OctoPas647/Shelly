# Google in Shelly: Drive backups, Calendar, Sheets

Off until you switch it on (Настройки → Услуги → Google). On Android you sign in with the phone's own Google account and
consent screen, as in BingO; Shelly never sees a password and keeps no Google account, only a short-lived access token.
Why and how: `docs/DECISIONS.md` D15.

| What | Permission (scope) | What Shelly does |
|---|---|---|
| Drive | `drive.file` | a folder "Shelly" with your backups; Shelly sees only the files it made |
| Calendar | `calendar.events` | per module with an exam date: the exam day and a daily study block until it (updated, never duplicated) |
| Sheets | `spreadsheets` | "Shelly — отговори": one row per answer, only new rows are sent (for Looker Studio, like BingO) |
| — | `openid`, `email` | to show which account is connected |

## Setup in Google Cloud (once, ~10 minutes)

Google only lets an app ask for these permissions when the app is registered:

1. [console.cloud.google.com](https://console.cloud.google.com) → a project (you can reuse BingO's).
2. **APIs & Services → Library**: enable **Google Drive API**, **Google Calendar API**, **Google Sheets API**.
3. **OAuth consent screen**: External, app name "Shelly", your email; add the three scopes above; under **Test users**
   add your own Google account (while the app is "Testing", only test users can sign in).
4. **Credentials → Create credentials → OAuth client ID → Android**:
   - Package name: `app.shelly`
   - SHA-1: the fingerprint of Shelly's signing key. On the PC where `platforms/android/signing/` is:
     `keytool -list -v -keystore platforms/android/signing/shelly.keystore -alias shelly`
     (password: `storePassword` in `signing.json`). Copy the **SHA1** line.
   Nothing from this client goes into the app: Google recognises Shelly by its package name and signing key.
5. Optional, for the **web version** only: **Create credentials → OAuth client ID → Web application**, add the address
   the page is served from under *Authorized JavaScript origins*, then put the client id in GitHub → Settings → Secrets and
   variables → Actions → **Variables** → `SHELLY_GOOGLE_CLIENT_ID` (or `"googleClientId"` in `tools/config.json`).

Then in Shelly: Настройки → Услуги → Google → switch on → pick your account → allow.
