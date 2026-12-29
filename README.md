# Daylight
Daylight is an Android app for daily worship and planning. Track Salah and Qaza, count durood and azkar, check local prayer and fasting times, read the Quran and Hadith, and listen to your favorite Qari. Organize tasks, seminars and long-term projects with recurring reminders, then back up your records to your own Google Drive and restore them on a new phone.

<p align="center">
  <a href="https://shohelex.github.io/daylight/">Website</a> ·
  <a href="https://shohelex.github.io/privacy.html">Privacy policy</a> ·
  <a href="https://shohelex.github.io/terms.html">Terms of service</a>
</p>

<p align="center">
  <a href="https://doi.org/10.5281/zenodo.25573479"><img src="https://zenodo.org/badge/DOI/10.5281/zenodo.25573479.svg" alt="DOI: 10.5281/zenodo.25573479"></a>
</p>

**Daylight 0.11.0 · Android 11 and newer**

Sign in with your own Google account to find and save encrypted backups in your private Drive folder. Google sign-in is in production. Use an updated Android System WebView. Phones without Google Play services can use the offline planner and encrypted file backups.

Keep an encrypted copy outside your phone before clearing data, uninstalling or resetting. Keep the backup password safe. Google cannot recover it.

## Changes in 0.11.0

- **Five more languages.** Indonesian, Malay (Melayu), Turkish (Türkçe), French (Français) and Persian (فارسی) join English, Bangla, Arabic, Urdu and Hindi. Persian runs from right to left and uses its own digits.
- **A globe on Today.** The language is now one tap away, beside the palette. It is also still under **Appearance** and at the end of Today.
- **The clock people use.** Indonesian, Turkish, French and Persian write 17:20, on the screen and in the alerts. The other languages keep 5:20 PM.
- **Easier search.** Surahs and notes are found without accents, and with the Arabic, Urdu or Persian form of a letter.
- **Better Bangla.** Every Bangla text was read again, and 67 were corrected.
- **Qaza balance.** The chosen tab, **By history** or **Manual counts**, had white text on a white button. It can be read again in every look.
- Dates follow the Gregorian and Hijri calendars in every language. The Iranian solar calendar is not included. Quran translations stay English and Bangla, and the hadith collections stay in English and Arabic.
- The translations have not been reviewed by native speakers yet. Corrections are welcome in the `words-*.js` file of each language.

## Changes in 0.10.0

- **Five languages.** Daylight speaks English, Bangla (বাংলা), Arabic (العربية), Urdu (اردو) and Hindi (हिन्दी). A new install asks for the language first. After an update it asks once. Change it later under **Appearance** (the palette on Today) or at the end of Today. The word **Language** stays readable in every language.
- **Alerts too.** Salah, jamaat, fasting and calendar alerts, their buttons and their names in Android’s settings follow the language.
- **Right to left.** Arabic and Urdu turn the whole layout around. Bangla and Arabic use their own digits, and the months and weekdays follow each language.
- **Your records stay as they are.** The language belongs to the phone, not to the backup. Names you typed are never translated.
- **What stays in its original language.** The Quran has its Arabic text with the English and Bangla translations that were already here. Bangla readers start with the Bangla translation and Arabic readers with the Arabic alone. The hadith collections stay in English and Arabic. Map labels stay in Latin letters.
- **Search.** Find a surah by its name in your language, its Latin spelling or its number in either digits.
- The translations have not been reviewed by native speakers yet. Corrections are welcome: each language is one file, `app/src/main/assets/words-bn.js`, `words-ar.js`, `words-ur.js` or `words-hi.js`, with the English text first.

## Changes in 0.9.0

- **Days without a fast.** On Eid al-Fitr, Eid al-Adha and the three days of Tashriq (11, 12 and 13 Dhu al-Hijjah), a forbidden sign takes the place of the Suhoor and Iftar times, and their alerts stop. The 7-day list marks these days too. The hadith are one tap away in the library.
- **Several checks for the first and last day of a month.** The app compares the calendar, the new crescent at sunset (calculated on the phone), the length of the month before, and dates published online. When they agree, the date and Eid need no question. When they differ, Today asks **Is tomorrow Eid?** and the fasting times stay until you answer. Without an answer it asks again the next evening, because Eid can still be the day after. Clouds can still change Eid al-Fitr, so you can **Confirm** it or choose **Not Eid** by hand, and **Undo** your answer until that day is over. Prayer times and the greeting settings list each check.
- **The announced date in Bangladesh.** After the National Moon Sighting Committee’s announcement, the developer can enter the first day in one small file on the Daylight website. Phones read it at their next check, and it counts before every other check. Today then says **Announced: tomorrow is …** without a question. The Suhoor and Iftar alerts follow it even while the app is closed, once the phone has read it. Your own answer still comes first. Until the date is entered, the other checks decide.
- **Every other month in the same way.** On the evening after the 29th, one line on Today says whether tomorrow is the 30th or the first of the next month, Sha’ban or Ramadan for example. **Confirm** it, choose the other day, or **Undo**. If you hear the announcement later, tap the greeting and choose the first day of the month under the checks. The adjustment list there shows the date that each choice gives, and in Bangladesh it now counts from the date you see. Your answer also counts when the next month is checked.
- **Hijri date in Bangladesh.** The calculated date is now one day after Umm al-Qura. Of 31 announced first days from 2016 to 2026, the checks settle 28, all correctly, and leave 3 open. BD Hijri Dates had one month of 2025 a day late, so it is now one check among several.
- **Layl** now has the cloth, belt and lamps of Kiswah in midnight blue, over the same white page with black cards. When the phone is in dark mode, the page turns black with white cards.
- **Current Salah.** Today shows the Salah whose time it is now and when it ends, beside the next one and its countdown. Between sunrise and Dhuhr it shows Duha, or None in the caution times.

## Changes in 0.8.0

- **Jumu’ah on Fridays.** Every Friday, Jumu’ah takes the place of Dhuhr: 2 rakats in jamaat, always counted as Masjid, with 4 Sunnah before and 4 after. If you miss it, choose **Dhuhr instead** for 4 rakats. **Missed both** adds one Dhuhr to Qaza. Jumu’ah has its own time and alert under **Reminders → Jamaat times**. Without one, Friday uses your Dhuhr jamaat. Fridays recorded earlier do not change.
- **Counter after Salah.** Tap through 33 · 33 · 34 in the prayer form. It moves to the next dhikr by itself, ticks the box at the end and adds the counts to your Tasbeeh totals. **Change** sets other targets.
- **The three Quls.** Al-Ikhlas, Al-Falaq and An-Nas are in the After Salah list: three times after Fajr and Maghrib, once after the others.
- **Masjid & Home graph.** **Progress** shows the percentage and number of Fard offered at the Masjid and at home, with a curve and columns for each week, month, year or all time. Tap a day for its numbers.
- **Eight looks.** Tap the palette on Today to choose Mihrab, Sunset, Layl, Sahar, Kiswah, Iznik, Zaytun or Ward. Mihrab is the new default. While the phone is in dark mode, Layl replaces a light look unless you turn that off. The choice is part of your backup. In **Progress**, on time is green and still outstanding is red in every look.
- Version 0.7.0 cannot open a backup in which the Quls are ticked. Update the other phone first.

## Changes in 0.7.0

- **Reminders arrive on time.** Calendar reminders are set as alarms and pop up, ring at the alarm volume and vibrate. In earlier versions Android could deliver them up to an hour late, without a pop-up or vibration. **Today → Reminders** names any phone setting that can delay or silence them, and **Try a reminder in 10 seconds** tests the real alarm.
- **Salah and jamaat alerts.** With prayer reminders on, each Salah time pops up and vibrates without a sound. Under **Reminders → Salah & jamaat**, enter how many minutes after each Salah time your jamaat starts, and choose 10, 15, 30 or your own number of minutes to be told before it. **Prayer times** shows your jamaat times.
- **Masjid or Home.** Record where you offered each Fard prayer, in the app or from the alert. A jamaat at a hospital, workplace or anywhere else counts as Masjid. Progress shows the totals.
- **After Salah.** Check off Ayatul Kursi, the 33 · 33 · 34 tasbih and *Allahumma a’inni ‘ala dhikrika wa shukrika wa husni ‘ibadatik* when you record a prayer. The words are one tap away.
- **Notes.** The Projects tab is now **Notes**, with your projects beside it. Write notes about your practice with a topic and date, and search them. Notes are part of every backup. An older version of Daylight can open such a backup but does not show the notes.

## Changes in 0.6.9

- Automatic location opens with the phone’s last known place, up to a day old, and looks for a new one quietly. Prayer times stay on screen during a search or without a signal. Earlier versions removed them after 15 minutes and searched again every minute or two.
- Returning to the app within 15 minutes no longer starts a new search. After a failed search, Daylight waits 1, 2, 5 and then 15 minutes.
- An older place is not used after the phone changes to another time zone. Automatic coordinates still stay in memory only.

## Changes in 0.6.8

- The greeting no longer says “Good morning” after midnight. It stays “Good evening” until Fajr at your location, or until 5 AM if no location is set.

## Changes in 0.6.7

- The tasbeeh counts every press. Earlier versions missed a press held for more than about half a second, a thumb that slid slightly and two thumbs tapping together. A swipe that scrolls the page is still not counted.

## Changes in 0.6.6

- Sunnah and Nawafil can be added or corrected for any earlier day. Open **Today → Review prayers**, choose the date and tap **Sunnah & Nawafil**. The rakats count on that day in Progress.
- After saving a prayer for an earlier day, that day’s list opens again so you can fill in the rest.

## Tasbeeh in 0.6.5

- Open **Tasbeeh**, choose a dhikr and tap the circle. The phone clicks on each tap and gives a long buzz at the target. You can keep counting past it, or turn vibration off.
- **Save & reset** adds the count to that dhikr’s total and starts again from 0. **Undo** takes back a reset made by mistake. Each dhikr keeps its own counter, also after closing the app.
- **History** shows every saved count with its date, and totals for today, 7 days, this month and all time. Counts are never removed automatically. Deleting one asks first. Restoring a backup replaces them along with your other records.
- **New** adds your own tasbeeh with a name, Arabic text, meaning and target. **Add a count by hand** records what you counted on beads or fingers, for any dhikr and date. Choose **+ New tasbeeh** there if it is not listed yet.
- The 12 built-in entries cover durood, the tasbeeh after Salah, daily azkar, and morning and evening azkar. Each links to its narration in the Library. The wording follows those texts and has not had a separate scholarly review.
- While you count, taps are written about once a second and when you leave the app. A crash or power loss can drop the last second.

## Changes in 0.6.4

- When a Google account already has a backup, choose **Keep this phone’s records** to skip the restore, save a new copy and turn on daily backup. Older copies stay in Drive.
- Suhoor, Iftar and forbidden-time alerts stay scheduled while automatic location is being found. Moving an item to a later time the same day reminds you again.
- Temporary Google and Drive errors are retried and no longer turn daily backup off.
- Open forms stay in place when the phone rotates, the theme changes or a late Drive result arrives. An old notification no longer reopens its screen.
- A file backup is reported as saved only after it was written.

## Changes in 0.6.3

- Resume daily Drive backup after a pause while keeping edits made on this phone. Daylight checks the previous snapshot and password before saving. Restoring a file waits until Drive is idle.
- Check the date and size of the chosen backup. Retrying a password keeps your selection.
- Qaza estimates account for individual on-time prayers and confirmed misses during otherwise regular periods. Inconsistent prayer links and invalid challenge dates are rejected during import.
- Projects show the next open meeting in each series. Clearing a deadline removes the generated item and preserves custom notes or history as a task. Conflicting seminar moves are blocked.
- Prayer times follow the civil date in Samoa and the Line Islands.

## Monthly reminders in 0.6.2

Open **Calendar → Add**. Choose the first eligible date and the local time, then select **Remind me at this time**. Expand **Repeat options**. The two monthly tabs work together.

- **By weekday** lets you select the first, second, third, fourth or last occurrence of any weekday. Choose several for the same item, such as the first Saturday and the last Thursday.
- **By date** accepts dates 1–31 and the last calendar day. Months without a chosen date skip it. Choose **Last day of the month** to include February 28 or 29 automatically.
- The preview shows the next three matching dates before individual moves or skips. On a day with multiple matches, the item appears once. Skipped and completed dates stay quiet. Moving a date moves its reminder too.
- **Today → Reminders → Calendar reminders** controls these alerts separately from prayer and fasting. Allow Android notifications. Exact alarm access and battery settings may affect delivery. Tap an alert to open today's calendar.

| By weekday | By date |
| --- | --- |
| ![Choose monthly weekdays](tests/evidence/v62-month-weekdays.png) | ![Select monthly dates](tests/evidence/v62-month-dates.png) |

## What changed in 0.6.1

- **Listen → Full surah** streams one recording from the beginning. **Single ayah** plays your current ayah once. Choose any of the six Qaris. Listening leaves your reading history and progress intact. You can lock the screen or stop from the notification. Moving to a different surah or leaving the reader ends playback. Calls and network problems can interrupt streaming.
- **Current location** tries available Android providers together, checks recent approximate fixes and offers a retry or settings shortcut if it cannot get a fix. A lookup times out after 12 seconds. Your saved city stays active until the phone returns a usable fix. Dismissing the request discards a late reply.
- If sign-in stops before authorization finishes, Daylight offers a retry and encrypted file recovery.

## Reminders, progress and rereading in 0.6.0

1. Choose your location. In **Today → Reminders**, enable notifications and choose any combination of 30, 15 and 5 minutes, plus one custom lead from 1 to 180 minutes per event. Suhoor ends at the timetable’s Fajr and Iftar follows Maghrib. Select the start and end separately for the estimated sunrise, Zawal and sunset windows. Each empty row stays off. Save and allow [Android notifications](https://developer.android.com/develop/ui/views/notifications/notification-permission). The voluntary prayer cautions after you personally pray Fajr or Asr have no fixed start alarm.
2. The app schedules up to 42 days ahead for the selected location. Reopen after travel, after changing system permissions and at least once every 42 days. Timed alerts identify the event and the time, with a generic public lock-screen version. Tapping one opens the timetable. Android 13 and newer allow exact alarms for Daylight on installation. On Android 12, **Alarms & reminders** access can be turned off, and Android may then group alarms. [Battery restrictions](https://developer.android.com/training/monitoring-device-state/doze-standby) can delay even precise alarms. Overdue reminders expire and a newer lead supersedes an older one.
3. To record a delay, tap a prayer and choose **I prayed later**. Choose whether you prayed within its window or made it up afterward. Enter the day offered and optionally the time and reason. An after-window entry creates one linked completion and settles only that prayer. **Add later** means you still want a prompt. Use the on-time box if you simply forgot to log a prayer.
4. Open **Today → Daily Salah → Progress**. Tap a bar to zoom in. Weekly shows seven dates ending today. Monthly groups dates into blocks of up to seven days. Yearly shows months and Lifetime shows years from the first dated record. Prayer counts belong to the due date. The rakats chart uses the day offered and includes separate Qaza, Sunnah and Nawafil totals. An estimated balance without dates cannot fill past bars.
5. In **Library**, use **Mark read** once, then **Read again** for each additional reading of an ayah or Hadith. Completing a surah enables **Read surah again** with its own progress. After all 6,236 distinct ayahs, confirm **Start another Quran reading** to begin at Al-Fatihah. This starts a fresh Quran checklist and clears in-progress surah repeat checklists. It preserves full reading dates, repeat counts, bookmarks, recent history, preferences and Hadith progress.
6. In **releases/Daylight-test.html**, enable **Prayer & fasting reminders**, choose an alert and save, then select **5 sec before next alert** at the top. The notification is simulated on the page. Reloading clears this test session. Scroll by touch, wheel or keyboard even with the scrollbars hidden.

## Prayer clock

On **Today**, tap the location pin, choose a city or phone location, then save. The sky follows that location’s sunrise and sunset. The first timer counts down to the next Salah. While Fajr is active, it shows the time left to its timetable cutoff. The Suhoor and Iftar timers point to the next Fajr and Maghrib. The green card shows the nearer event. Each timer immediately advances to its next occurrence when the cutoff arrives. A separate message stays visible for one minute. Both clocks show the day and time on aligned rows, including when the text size is enlarged. These are live in-app clocks and require no new notification permissions.

- Tap the top of the card for **Today** with the five start times, sunrise, remaining intervals and the estimated fasting duration.
- Tap the sunrise strip for **Sun & night**. Review Duha, the three estimated caution windows, the night midpoint, the last third for Tahajjud and the Qibla bearing measured clockwise from true north. This bearing is calculated from the selected coordinates without a compass sensor.
- **Forbidden prayer times** on Today shows the estimated sunrise, Zawal and sunset intervals and marks the active window. Separate rows show when the caution for general voluntary prayers ends after praying Fajr and Asr. Tap the card for detailed guidance. These rows do not imply that the prayers have already been performed.
- Open **7 days** for Fajr and Maghrib. Expand any date to see its other times.
- Under **Location & calculation settings**, adjust the minutes after sunrise, before solar noon and before sunset. Defaults are 20, 10 and 20. Duha uses the gap between the first two windows. Follow your mosque’s guidance for your location, season and school. A warning leaves Qaza and the prayer log unchanged.
- The selected method can move Fajr’s cutoff or Maghrib away from the solar event. The clock distinguishes sunrise and sunset from these method times. Without a usable calculation, choose a manual location or consult your local timetable.

See the [prayer guide and references](TIMES.md) for calculation details.

## Earlier features in 0.4

- Tap **Developed by** at the bottom of Today or the welcome page. The developer card shows **Md Shohel Khan**, [shohel.expo@gmail.com](mailto:shohel.expo@gmail.com) and [github.com/shohelex](https://github.com/shohelex). Choosing a link opens your email app or GitHub. Daylight attaches no planner or account data.
- On first launch, choose [Google sign-in](GOOGLE.md), restore an encrypted file or continue offline with a preferred name. Google handles account permissions.
- Tap the greeting to set your preferred name, Hijri date language and sighting adjustment. After sign-in, the Google given name is used unless you specify another name.
- The home clock uses the selected location. English changes at midnight, Bangla at sunrise and Hijri at sunset. Without valid sunrise and sunset times, all three use midnight and the screen explains that a location is needed. These are display preferences. Planner dates and daily logs continue to use the phone’s civil date.
- Tap the city pin and tap **Current location** on Android or select a city. The regional map follows the active fix. Tap the map for a manual point and check the suggested time zone. The offline city index is approximate.
- Android checks the online date at sunset and shortly after sunrise. At the end of a lunar month it also checks 20 and 40 minutes after sunset, at 7, 8 and 10 pm and at 8 the next morning. Opening the app catches up on a check that Android delayed. The Bangladesh page changes its date at midnight, so its answer comes with the morning check. Tap the greeting to disable online checks, choose the first day of a month or adjust the date. The Dhaka zone reads the announced first days from the Daylight website, and uses [BD Hijri Dates](https://github.com/qomarhsn/bd-hijri-dates) and [The Islamic Information](https://theislamicinformation.com/islamic-date-today/bangladesh/) as third-party sources. [AlAdhan](https://aladhan.com/islamic-calendar-api) supplies the Saudi date, which Bangladesh has followed one day later. The calendar and the crescent are worked out on the phone, so the date also works offline. Apart from the announcement, no single source decides alone. Android may delay background work. Open Daylight to refresh the 42-day schedule. The services receive the requested date and see the network address. The app sends no coordinates, Google profile or personal records to these services.
- Open **Library → Holy Quran**, then select a surah. Tap **বাংলা** above the Arabic to show the Bengali translation and **টীকা** to read the translator’s notes where available. For Bengali without English, choose **Reading options → Translation → বাংলা → Save**. Latin transliteration is optional. **Listen** offers six Qaris, one ayah or the full surah on Android. Keep the reader open during playback.
- **Library → Hadith** lists six collections. Choose one to browse English headings, search by reference, topic or opening words and open a narration. The reading note is separate from the text. Expand the Arabic where available. **Arabic edition** keeps the earlier text, numbering and bookmarks.
- Daylight keeps the last position per surah and book, the 100 most recently opened distinct passages, bookmarks and passages you explicitly mark read. Reading progress travels in both backup formats. See [data provenance](LIBRARY.md).
- **Backup → Sign in with Google** uses the account selected in Google Play services. It checks the private Drive folder before uploading. An existing snapshot offers review and optional restore. To skip the restore, choose **Keep this phone’s records** and set a backup password. This adds a new copy, turns on daily backup and leaves older copies in Drive. A new account asks you to set a separate recovery password before enabling daily backup. You can opt out at the restore step. Disconnect stops this phone’s automatic Drive jobs and clears local link details. Google account consent can be managed separately.
- The private Drive folder is separate from files previously saved with the document picker. Use **Restore from a file** for those. New Drive snapshots are created on changes, with the five newest available for review. Older files consume Drive space. This preview never deletes them automatically. If another phone changes the latest snapshot, automatic writes pause. Use one phone for automatic updates at a time. Keep an independent file before migrating.

## Try it

- Open **releases/Daylight-test.html** for a temporary plan in Dhaka. Choose **8 sec before Fajr** or **8 sec before Iftar** to watch the clocks change, or select a caution period to see its highlight. Tap the replay arrow to repeat it. Reload to erase the test session. The test page only changes its own clock. The Android app and the regular browser preview always use real time.
- Open **releases/Daylight-preview.html** in a modern desktop browser. The preview stores records in this browser profile in plain local storage. Use fictional data. Automatic location is exclusive to the Android build.
- **Daylight-preview.apk** is a development-signed Android 11+ package tested on an Android 16 emulator. Selecting automatic location requests approximate foreground location. Notifications are optional. Boot and network-state permissions support reminders and scheduled file updates. Vibration is used by the tasbeeh.
- Start empty or scroll down on Today and choose **Load sample plan**. The fictional data includes a research paper, Spanish study, deadlines and an independent seminar. **Notes → Projects → Clear sample plan** removes those examples. Your own items in example projects become independent.
- **Calendar** includes Day, Week and Month views. Tap the date heading to jump, choose a project or No project, and use Pending to see unfinished work. Select a date and add an item. Choose one or more rules for a recurring seminar. Tap its title to skip or move one date. Enable **Remind me at this time** for optional Android alerts.
- **Today → Fajr** lets you check 2 Sunnah and 2 Fard independently. Reopen a prayer to edit it. Progress bars show the six main prayers and the Sunnah checklist. Today shows combined daily rakats and a short message. **Progress** opens the interactive history.
- **Today → Sunnah & Nawafil** opens the checkboxes. Each preset supplies its own rakats. Tap +2 or +4 for extra Nafl, undo individual additions and save. Today’s six prayer counts, Qaza and optional prayers stay separate. For an earlier day, open **Today → Review prayers**, choose the date and use **Sunnah & Nawafil** at the end of the list.
- **Today → location pin** offers Android approximate location, 16 manual cities or coordinates with a named time zone. Automatic mode follows the phone time zone and shows the fix time. It refreshes about every 15 minutes while visible, or on return if the last fix is older. The last place stays in use for up to a day while a new one is found, so times may lag during travel. Select a city if the location looks wrong. The location lookup depends on Android’s providers. The prayer calculation itself runs offline.
- The initial calculation settings are Karachi and Hanafi Asr. You can change both. Suhoor end uses Fajr and Iftar uses Maghrib. Compare with a local timetable before relying on the estimates.
- **Qaza → Estimate** accepts your own starting age with your birthday or a specific date. Credit the most recent full calendar years, all days from a certain date, exact periods or none. The estimate runs through yesterday. Uncovered days start at six missed prayers each. Adjust each row before saving.
- **Qaza → Manual counts** accepts six outstanding balances directly, without dates. Review both units. Saving replaces the balance, preserves the existing Qaza log and keeps challenge progress. Qaza you log afterwards reduces the balance once. Undo reverses it.

## Prayer review

On Today, tap a prayer and select **Add later**, **Missed** or the on-time checkbox. Leaving it empty never adds Qaza. Select an earlier date in **Review prayers** to record an on-time prayer later. You can also check optional prayers separately. A missed entry adds one named prayer and its rakats once. Open it to correct it or tap **I made up**. A correction removes the charge without adding make-up credit. A general Qaza log applies to the earliest outstanding confirmed date for that prayer first. Undo restores the link and both totals.

Enable **Prayer reviews & Qaza follow-ups** for check-ins. The app prepares 15 days of review prompts, refreshing on use. When times are available, the app allows five minutes after the end of a window and groups Isha and Witr after the next Fajr. Without a timetable it uses the daily review time. A confirmed miss gets a follow-up after about an hour. Daily reviews continue while Qaza remains. Review notifications omit prayer names, locations and balances.

## Encrypted backup and recovery

1. Choose **Today → Backup → Save a new backup**. Set a separate password of at least 12 characters. Keep it off the phone. Files include notes, projects, tasks, seminars, recurring events, prayer logs, Qaza, challenges and saved preferences.
2. Optionally select **Update the chosen file daily**. Choose Google Drive in the [Android document picker](https://developer.android.com/training/data-storage/shared/documents-files) if available. Select the desired Google account there. No Gmail access, Google password or API token is requested by Daylight. A local copy also works if you transfer it off the device yourself.
3. Check **Daily update**. An ongoing link requires a provider that supports persistent access, reading and rewriting. Android schedules the job when online. A one-time save still works where updates are unavailable. **Update linked file now** runs it on demand. The app checks for external changes before rewriting. Keep an independent snapshot because a failed provider write can damage the linked file. **Last verified file write** checks the file returned by Android. Confirm cloud sync in Drive separately.
4. On another device, open **Backup → Restore from a file**. Enter the separate backup password and select the saved file. Confirm the counts, then choose **Replace with this backup**. This replaces existing records. Cancel to leave them intact. Check your location and re-enable phone reminders and scheduled updates after recovery.

Android and browser exports use the same DLB1 file format. Each file uses PBKDF2-HMAC-SHA256 with 600,000 iterations, a random 16-byte salt and AES-256-GCM with a fresh nonce per write. Android keeps an encrypted update key for a linked file. A new installation needs the backup password. The web preview supports manual exports and restores only.

## Project layout

| Path | Purpose |
| --- | --- |
| app/src/main/assets | JavaScript app, styles, local HTML, date logic and prayer calculations |
| app/src/main/assets/words*.js | The language choice and one list of texts for each language |
| app/src/main/kotlin | Android activity, protected storage, audio, location, reminders, file picker, Google account consent and scheduled backups |
| app/src/main/AndroidManifest.xml | Android permissions and entry point |
| tests | Executable JavaScript checks and the two earlier independent Java planning models |
| tests/evidence | Example browser and Android emulator screenshots |
| site | Public website, privacy policy and terms |
| releases | Locally generated browser previews and optional development APK, excluded from Git |
| licenses | Adhan JS, Quran edition notices and Open Hadith Data terms |

The complete Markdown product plan is stored alongside the Daylight project. No Java application source is required. The Java planning models are retained for reproducibility outside the Android module.

## Build and test

Use Android SDK 36 with Build Tools 36.0.0, Kotlin 2.2.21, Android Gradle Plugin 8.11.1, Gradle 8.13 and JDK 17. Set ANDROID_HOME and put Gradle and the JDK on PATH. The PowerShell script builds release assets and runs the Kotlin tests before signing a preview APK. The default output is **build/Daylight-preview.apk**. Run the two Node build commands below to generate the local HTML previews. The script needs a signing key. Pass its path with **-Key**, or use **-NewKey** once to create your own. It asks for the key password and never stores it. Google sign-in works only with a certificate registered in your own Google Cloud project. See [Building your own copy](GOOGLE.md#building-your-own-copy).

```powershell
.\build-local.ps1 -Key D:\private\signing.jks
node .\tools\preview.cjs
node .\tools\test-clock.cjs
node .\tests\planner.cjs
node .\tests\recurrence.cjs
node .\tests\recurrence-ui.cjs
node .\tests\worship.cjs
node .\tests\timetable.cjs
node .\tests\checkins.cjs
node .\tests\tasbeeh.cjs
node .\tests\tasbeeh-ui.cjs
node .\tests\past-day-ui.cjs
node .\tests\ui.cjs
node .\tests\test-clock.cjs
node .\tests\timetable-ui.cjs
node .\tests\restore-ui.cjs
node .\tests\library-ui.cjs
node .\tests\welcome.cjs
node .\tests\language-ui.cjs
node .\tests\progress-ui.cjs
node .\tests\mobile-recovery.cjs
node .\tests\backup-accounts.cjs
node .\tests\planner-edge.cjs
node .\tests\worship-edge.cjs --ui
node .\tests\site.cjs
```

Keep the signing key and its password private, outside the project, with a backup of both. An app signed with a different key cannot update an installed copy. The sample reader assets are already bundled.

The UI tests require Node.js, Playwright and Chromium. Set CHROME_PATH to a local Chrome executable if needed. Set STANDALONE to 1 to exercise the single-file preview. See TESTS.md for results.

## Privacy and release limits

The WebView accepts only bundled scripts and blocks network requests. Android’s native layer uses HTTPS to reach Google when you link Drive, EveryAyah for individual ayahs and MP3Quran for full surahs. Each audio provider sees the requested recording and network address. There is no background-location permission. The Android store uses [Android Keystore](https://developer.android.com/privacy-and-security/keystore), AES-GCM and atomic file writes. Phone coordinates stay in memory. Manual location choices and reading history are saved and included in encrypted backups. Browser storage remains plaintext.

Google sign-in is in production. This APK is distributed directly. Verify recovery on a second Google-enabled device before relying on it. Independent security, local timetable, accessibility and hardware checks remain recommended.

## How to cite

Khan, M. S. (2026). *Daylight: an Android app for daily worship and planning* [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25573479

```bibtex
@software{khan_daylight_2026,
  author    = {Khan, Md Shohel},
  title     = {Daylight: an Android app for daily worship and planning},
  year      = {2026},
  publisher = {Zenodo},
  doi       = {10.5281/zenodo.25573479},
  url       = {https://doi.org/10.5281/zenodo.25573479}
}
```

This DOI stays the same for every version and always leads to the newest one on Zenodo. To cite one exact version, use the DOI shown beside it there. Version 0.6.4 is [10.5281/zenodo.25573480](https://doi.org/10.5281/zenodo.25573480).

## License

Daylight’s own source code is available under the [MIT License](LICENSE). The bundled Quran, Hadith and map data and the Adhan JS library keep their own licenses. See [library and data notices](LIBRARY.md) and the [licenses](licenses) folder.
