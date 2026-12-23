# Google account backup

The app uses the [Google authorization client](https://developer.android.com/identity/authorization) with the account picker and user-info endpoint. Google Play services supplies temporary access to the chosen account. The app checks the verified account subject on background use. It never places Google credentials in JavaScript or an export. No backend or embedded client secret is used.

## Registration for the preview

The signed Daylight Android preview is registered for private testing. The Android client, consent screen, test audience and four scopes were checked in the console. The Drive API is enabled. Billing was left off. The app remains in [Google’s testing mode](https://support.google.com/cloud/answer/15549945?hl=en), with the developer’s account as the only tester. Sharing the APK does not authorize other accounts. Keep the same project for future updates. Actual consent, upload and recovery are separate checks on Google-enabled devices.

- The [Android OAuth client](https://console.cloud.google.com/auth/clients) uses package `app.daylight.planner`.
- The preview certificate SHA-1 is `86:DF:FD:85:C3:76:0A:38:3F:00:4A:E7:3E:88:2D:C3:CD:FA:AA:F0`.
- The consent screen identifies Daylight. Check the [test audience](https://console.cloud.google.com/auth/audience) if sign-in fails after selecting an account. No Gmail permissions are requested.
- The requested scopes are openid, userinfo.email, userinfo.profile and [drive.appdata](https://developers.google.com/workspace/drive/api/guides/appdata). The client is associated with the package and signing certificate in Google’s console. A new certificate needs its own registration. Keep the same project to discover this app’s existing private backups.
- A test Google account can require renewed consent. Reconnect from Backup when prompted. Do not rely on the app as your only copy.

## Public access

The [homepage](https://shohelex.github.io/daylight/), [privacy policy](https://shohelex.github.io/privacy.html) and [terms](https://shohelex.github.io/terms.html) are public. Google OAuth remains in Testing. Verify website ownership in Search Console and configure the branding links before requesting production access. A separate build needs registration of its own signing certificate. Never commit a signing key or credentials.

## Acceptance checks on two Google-enabled devices

1. Use a test account and synthetic data. Sign in on device A. Cancel the consent flow and verify no changes. Reconnect, enable backups and verify the successful upload status.
2. Change a reading position, back up and sign in as the same account on device B. Confirm the discovery date and counts, try a wrong password and cancel. Confirm the original records stayed in place.
3. Restore and compare prayer history, Qaza totals, bookmarks and settings. Enable daily backups on device B. Disconnect device A to avoid conflicting uploads. Check a different account cannot see those snapshots.
4. Exercise loss of access, offline use, quota limits, account removal and background delivery. A verified response from Google is required before treating Drive backup as operational.
