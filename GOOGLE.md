# Google Drive backup

## On your phone

1. Install the signed Daylight APK on Android 11 or newer with an updated Android System WebView. For direct Drive backup, use a device with Google Play services and an account that permits Drive access. The app also works offline and supports encrypted files.
2. Choose **Sign in with Google** on first launch or under **Today → Backup**. Select your own account. Google handles authorization. You never need to obtain a token, set up a developer project or enter your Google password in Daylight.
3. Daylight checks its private Drive folder first. For a new backup, choose a separate password of at least 12 characters and keep it safe outside the phone. A Google account alone cannot recover that password.
4. Wait for a verified upload. Daily checks require a network connection and Android may delay them. The app writes a new encrypted copy when your records change. Older copies use Drive storage.
5. On a new phone, select the same account. Choose a snapshot, enter its password and check the totals before replacing local records. The latest snapshot can resume daily backup. Review reminders after restoring.

If you reconnect an account that already has backups and want to keep what is on this phone, choose **Keep this phone’s records** instead of restoring. Set a backup password. Daylight adds a new copy and turns on daily backup. Older copies stay in Drive with their own passwords, but the app lists only the five newest. Daily backup stops on any other phone using the same account.

To resume on the same phone after pausing, select **Resume with this phone’s records** and enter the backup password. Daylight verifies the saved snapshot and adds a new copy with your current records. If another device saved a newer copy, check for backups and review it first. Save an independent encrypted file before changing devices. Use **Restore from a file** for manual exports.

## Registration and privacy

Google Auth Platform is configured for **External** accounts with publishing status **In production**. The Drive API is enabled and billing is off. Account or organization restrictions can still prevent sign-in. The OAuth publishing status is separate from distributing an APK through Google Play.

- Android package `app.daylight.planner`, certificate SHA-1 `86:DF:FD:85:C3:76:0A:38:3F:00:4A:E7:3E:88:2D:C3:CD:FA:AA:F0`. A different signing certificate requires a matching [Android OAuth client](https://console.cloud.google.com/auth/clients). Keep the same project for existing backups. Never commit keys or credentials.
- The [Google authorization client](https://developer.android.com/identity/authorization) requests `openid`, `userinfo.email`, `userinfo.profile` and [`drive.appdata`](https://developers.google.com/workspace/drive/api/guides/appdata). The app can use its own private backup folder. It does not request Gmail or general Drive access.
- Android checks the verified Google account identity before using a saved link. Temporary Google credentials stay in the native client and are excluded from the WebView and backups. Disconnect stops updates on the phone and keeps local records and existing Drive copies.
- [Daylight homepage](https://shohelex.github.io/daylight/) · [Privacy policy](https://shohelex.github.io/privacy.html) · [Terms of service](https://shohelex.github.io/terms.html)

## Building your own copy

This repository has no Google token, client secret, API key or signing key. Google checks the package name and signing certificate of the installed app, so a build signed with your key cannot use Daylight’s Google Cloud project. Everything except direct Drive backup works without one. For Drive backup in your own copy:

1. Choose your own `applicationId` in [app/build.gradle.kts](app/build.gradle.kts). Replace the contact, website and policy links with yours.
2. Create your own signing key with `.\build-local.ps1 -NewKey`. Note the certificate SHA-1 that the script prints. Never commit the key or its password.
3. In your own [Google Cloud project](https://console.cloud.google.com/), enable the Google Drive API and set up the consent screen with the four scopes listed above.
4. Create an OAuth client of type **Android** with your package name and SHA-1. The app needs no client ID or secret in its code.

## Device checks before relying on backup

Use fictional records. Cancel and reconnect, verify a real upload and a scheduled update, then discover the backup from a second Google-enabled phone. Try a wrong password and cancel before restoring. Compare prayer history, Qaza totals, tasks, reading positions and settings. Disconnect the first phone and check that a different Google account sees only its own backups. Also check offline use, storage limits and revoked access. Simulated tests cannot establish that a particular device has completed a live backup.
