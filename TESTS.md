# Daylight checks

## 0.11.0 checks

- The Android release build passed all 39 Kotlin tests. The signed APK uses version code 23 and the same certificate as 0.10.0. All JavaScript and browser checks passed. Thirty-six English pages and sheets were compared with 0.9.0: their texts are the same apart from the language buttons.
- The [language tests](tests/language-ui.cjs) now cover all nine translations at 390 and 320 px. In the languages with Latin letters they look for English texts that have a translation and for common English words. They also check the 24-hour clock of Indonesian, Turkish, French and Persian, and the search without accents.
- On the Android 16 emulator, 0.11.0 was installed over 0.10.0. It kept Bangla and the saved location and did not ask for the language again. The globe opened the ten languages. Real Salah alerts came in Turkish and Persian, with their buttons and a 24-hour time.
- In Bangla, a real Fajr alert came at 5:19:00 as a pop-up and vibrated for 1.3 seconds, without a sound, as intended. The test reminder rang with the alarm sound and vibrated on a locked screen. Both were read from Android’s own records with 0.10.0.
- The translations are not reviewed by native speakers. A physical phone remains a separate acceptance check.

## 0.10.0 checks

- The Android release build passed all 38 Kotlin tests. The signed APK uses version code 22 and the same certificate as 0.9.0. All JavaScript and browser checks passed. Thirty-six English pages and sheets were compared with 0.9.0: only the new Language buttons differ.
- The [language tests](tests/language-ui.cjs) check that every text has a translation in all four lists and keeps its values, and that no text can act as markup. They open the six pages and more than twenty sheets in each language at 390 and 320 px and look for English words, Latin digits where the language has its own, and anything wider than the screen. They also check the first question, a later change, the search, and that a change of language leaves every record as it was.
- The [Android tests](app/src/test/kotlin/app/daylight/planner/WordsTest.kt) read the same lists and check every alert and its buttons.
- On the Android 16 emulator, a new install asked for the language before the welcome. All five were chosen there or later in the app. A test reminder and a real Asr alert came in Bangla, and **Prayed at Masjid** opened Asr with Masjid chosen. 0.10.0 was installed over 0.9.0, asked once and then opened Today, not the welcome.
- One freeze was seen on the emulator while scrolling the location form. Android’s report shows the app waiting for the emulator’s graphics. It did not return in 36 fast swipes over the same form.
- The translations are not reviewed by native speakers. A physical phone remains a separate acceptance check.

## 0.9.0 checks

- The Android release build passed all 35 Kotlin tests. The signed APK uses version code 21 and the same certificate as 0.8.0. All JavaScript and browser checks passed.
- The [fasting day tests](tests/fasting.cjs) compare the five days with Eid dates announced in Bangladesh and Saudi Arabia, and the first day of 31 announced months in Bangladesh from 2016 to 2026. Every month that the checks settle has to be right. They also check that one wrong source cannot win, that a disagreement becomes a question, that the Suhoor and Iftar alerts leave out these days only, and the answers, their correction and their backup.
- The same file checks the end of every month over twenty years in Bangladesh: one evening each month asks for the 30th or the 1st, either answer gives a month of 29 or 30 days, and an undo leaves the answer for another month in place.
- The announced file is tested with every one of the 31 months, wrong and unfinished dates, the user’s own answer before it, and a month of 28 days, which is refused. The [Android tests](app/src/test/kotlin/app/daylight/planner/MoonTest.kt) read the file and check that a waiting Suhoor alert stops on an announced Eid, and that an alert left out for Eid comes back when the 30th fast is announced.
- On the Android 16 emulator, the signed app read the file from a stand-in for the website, with the app closed and its evening check started by hand. The Suhoor alert stayed silent after Eid was announced and came when a 30th fast was announced. Without an announcement it followed the checks.
- The crescent uses the main terms of Meeus, chapter 47, and Yallop's visibility limit. The rule for a crescent that is hard to see was chosen from the same announced months, so future months are its real test.
- The same rule, 1 Shawwal and 10 to 13 Dhu al-Hijjah, is used by six other open-source apps whose code was read: Salaty, Miqat, Munib Tracker, Bustandeen, Arruhayn and Muslim Dashboard.
- On the Android 16 emulator, 0.9.0 was installed over 0.8.0 and kept its location. **Not Eid**, a corrected first day of Sha’ban and their **Undo** were tried there, also after closing the app fully.
- The current and next Salah are checked at every boundary of a day, on a Friday and a Saturday, and on phones from 320 px wide with large text.
- A physical phone remains a separate acceptance check.

## 0.8.0 checks

- The Android release build passed all 32 Kotlin tests. The signed APK uses version code 20 and the same certificate as 0.7.0. All JavaScript and browser checks passed.
- [Jumu’ah rules](tests/jumuah.cjs) and the [Friday form](tests/jumuah-ui.cjs) cover rakats, Sunnah, Dhuhr instead, Qaza, older Fridays, alert times, the counter and the Quls.
- The [graph tests](tests/places-ui.cjs) check counts and percentages against known records, gaps, a curve that never leaves its neighbors, taps, the keyboard and phones from 320 px wide.
- The [look tests](tests/looks.cjs) check the setting, dark mode, the color of the phone’s own bars and the contrast of every text in all eight looks. They also check that Android serves every file the page loads.
- On the Android 16 emulator, 0.8.0 was installed over 0.7.0 and kept its settings. On a Friday, Jumu’ah was announced at 11:59:00 and its 12:29 jamaat at 12:14:00, both with vibration. **Prayed Jumu’ah** on the notice opened the form, and 100 taps counted 33 · 33 · 34. On Saturday the notice said Dhuhr again.
- The final build was opened on the same emulator in Kiswah, on Today and Calendar, and changed to Layl when the phone went into dark mode.
- A physical phone remains a separate acceptance check.

## 0.7.0 checks

- The Android release build passed all 31 Kotlin tests. The signed APK uses version code 19 and the same certificate as 0.6.9. All JavaScript and browser checks passed.
- On the Android 16 emulator, 0.6.9 set a 9:00 AM reminder with a one-hour delivery window, normal importance and no vibration. 0.7.0, installed over it, set the same reminder for exactly 9:00 AM. It arrived within a second as a pop-up with the alarm sound and vibration.
- With the app closed, Dhuhr was announced at 12:01:00 and its 12:21 jamaat at 12:06:00. In deep sleep the Asr notice arrived within a second. **Prayed at Masjid** on the notice opened Dhuhr with Masjid and Fard chosen.
- [Practice tests](tests/practice-ui.cjs) cover the alert queue, jamaat times and limits, phone settings that can stop alerts, Masjid and Home, adhkar, notes, projects and backups of these records.
- Sound and vibration were read from Android’s own records on the emulator. A physical phone, especially one with a maker’s own battery saver, remains a separate acceptance check.

## 0.6.9 checks

- The Android release build passed all 29 Kotlin tests. The signed APK uses version code 18 and the same certificate as 0.6.8. All JavaScript and browser checks passed.
- [Location tests](tests/location.cjs) run hours on a simulated clock. They cover an older place at start, a weak or missing signal, short visits, a return after hours, another time zone, the location switch, alarms, and coordinates staying out of storage. In the same simulated hour without a signal, 0.6.8 searched 30 times and showed no prayer times for 45 minutes. 0.6.9 searched 6 times and kept them on screen.
- On the Android 16 emulator with a 15-minute-old place and no signal, 0.6.8 showed “Location timed out” and no times. 0.6.9 showed the times for Dhaka and changed to Chattogram when that position arrived. Five short visits started five searches in 0.6.8 and none in 0.6.9. Positions were simulated. Location on a physical phone remains a separate acceptance check.

## 0.6.8 checks

- The Android release build passed all 29 Kotlin tests. The signed APK uses version code 17 and the same certificate as 0.6.7. All JavaScript and browser checks passed.
- The [reader and header tests](tests/library-ui.cjs) now check the greeting through the day without a location, just before and after Fajr in Dhaka in December and June, and with a Fajr before 3 AM.
- On the Android 16 emulator, 0.6.7 said “Good morning” at 2 AM and 0.6.8, installed over it, said “Good evening”. With Dhaka set and the app left open, the greeting changed to “Good morning” between 5:10 and 5:30 AM on 27 December, when Fajr began. A physical phone remains a separate acceptance check.

## 0.6.7 checks

- The Android release build passed all 29 Kotlin tests. The signed APK uses version code 16 and the same certificate as 0.6.6. All JavaScript and browser checks passed.
- On the Android 16 emulator, 0.6.6 counted 29 of the first 30 quick taps, and none of 8 presses held for 0.7 to 1.5 seconds or 10 presses that slid slightly. 0.6.7 counted all 60 quick taps and all 18 of those presses, and did not count a swipe that scrolled the page. An in-place update kept the open count.
- The [tasbeeh screen tests](tests/tasbeeh-ui.cjs) now also cover held, sliding and two-thumb presses, a swipe, the keyboard and the mouse. Two thumbs were checked in the browser only. A physical phone remains a separate acceptance check.

## 0.6.6 checks

- The Android release build passed all 29 Kotlin tests. The signed APK uses version code 15 and the same certificate as 0.6.5. All JavaScript and browser checks passed.
- [Earlier day tests](tests/past-day-ui.cjs) add, correct and remove Sunnah and Nawafil for a past date, log prayers for that date, and check that today, Qaza and the other records stay the same. They also cover an empty form, a failed save, the weekly graph and 320 to 620 CSS pixels.
- On the Android 16 emulator, an in-place update from 0.6.5 kept a saved Fajr entry. Nawafil added for the previous day with the Android date picker were still there after a forced stop. A physical phone remains a separate acceptance check.

## 0.6.5 checks

- The Android release build passed all 29 Kotlin tests. The signed APK uses version code 14 and the same certificate as 0.6.4. All JavaScript and browser checks passed, with the tasbeeh screens repeated against the single-file preview.
- [Tasbeeh record tests](tests/tasbeeh.cjs) match each built-in Arabic text to its cited narration and refuse damaged records. [Tasbeeh screen tests](tests/tasbeeh-ui.cjs) cover counting, reset, undo, own entries, counts added by hand, history, deleting, a failed save, a change of day, 320 to 620 CSS pixels, dark mode and backup.
- On the Android 16 emulator, an in-place update from 0.6.4 kept a saved Fajr entry. 100 fast taps were all counted, reset added 100 to the total, and a new dhikr created while adding a count by hand was still there after a forced stop. Vibration was checked in the system log of an earlier build of this version.
- Taps are written about once a second and when the app is left. In that earlier build, killing the app straight after 5 taps lost those 5. Real Google Drive, alarms and a physical phone remain separate acceptance checks.

## 0.6.4 checks

- The Android release build passed all 29 Kotlin tests. The signed APK uses version code 13 and the same certificate as 0.6.3. The JavaScript, browser and Java checks passed, with the account, welcome and main interface tests repeated against the single-file preview.
- New cases cover alerts kept while location is pending, a second reminder after a later time is set, retried Google and Drive errors, an upload whose reply was lost, late Drive results over an open form, and keeping this phone’s records.
- On the Android 16 emulator, an in-place update from 0.6.3 kept a saved Fajr entry. A location form stayed open through rotation without restarting the activity. Real Google Drive, alarms and a physical phone remain separate acceptance checks.

## 0.6.3 checks

- The Android release build passed all 24 Kotlin tests. The signed APK uses package `app.daylight.planner`, version code 12, minimum API 30 and target API 36. The certificate matches the Google Android client.
- The original 413 model checks and 4,824 calendar combinations passed in Dhaka, New York and Auckland. Both independent planning models passed 88 checks in total. The browser tests covered the bundled interface and standalone preview. The local website pages passed at seven widths.
- [Account and backup tests](tests/backup-accounts.cjs) simulate authorization failures, failed storage reads and writes, account changes, delayed responses, password retry on an older snapshot, canceling restore, resuming with edits, keeping this phone’s records and remote conflicts. The Kotlin tests authenticate a synthetic encrypted snapshot, including stale and wrong-password cases. These checks use fictional accounts and a simulated Drive service.
- [Planner tests](tests/planner-edge.cjs) cover Today, filters, editing and clearing deadlines, moving two meetings to the same date, calendar limits, reminders and the next open occurrence. [Prayer and reading tests](tests/worship-edge.cjs) cover 1,200 missed prayers and 4,000 rakats over 200 days, linking and undo, import validation, partial history, Pacific date boundaries, fasting and solar alerts, Quran completion and repeated reading.
- The [welcome screen](tests/evidence/v63-google-welcome.png) and [retry dialog](tests/evidence/v63-google-retry.png) use personal account guidance. The three links are checked for centered alignment at 320, 360, 390, 432 and 620 CSS pixels, both at normal and enlarged font sizes. The deployed homepage is [Daylight](https://shohelex.github.io/daylight/). Privacy and terms remain at the site root.
- An in-place update of the dedicated Android 16 emulator from 0.6.2 kept the Fajr entry and the [monthly calendar item](tests/evidence/android-v63-calendar.png). The emulator uses a 1440 × 3120 display. A physical Samsung and a live backup between Google-enabled devices remain separate acceptance checks.

- On the emulator, location lookup timed out without a provider. Retry with a simulated Chattogram position updated the city and map. After starting with empty emulator storage, the [welcome screen](tests/evidence/android-v63-welcome.png) offered encrypted file recovery and offline setup when Google Play services were unavailable. The reader displayed Bengali alongside Arabic, English and transliteration. Android reported active media playback for the full Al-Faatiha recording. The emulator was muted.

## 0.6.2 checks

## Calendar reminders

- All 23 Kotlin tests passed. Seven calendar tests check weekday positions, all numbered dates, the end of February, overlapping rules, rescheduling, completion, skips, time zones, daylight saving, simultaneous items and delivery after the schedule reloads.
- Across 72 months, the calendar model checked 4,824 rule and month combinations in each of Asia/Dhaka, America/New_York and Pacific/Auckland, alongside 413 previous checks per time zone. Browser tests ran on the source and generated standalone page. They checked the two monthly tabs at five widths, mixed selection, invalid end dates, persistence, permission requests and independent reminder controls.
- On the Android 16 emulator, one item was scheduled for both the fourth Wednesday and the 23rd of every month. Both matched December 23, 2026. Android posted a single notification during the 3 PM minute, and tapping it opened that date in Day view. The previous prayer alarm stayed scheduled. Without precise alarm access Android delayed the notification by several seconds. Delivery on Samsung hardware remains unverified.

## 0.6.1 checks

## Private backup, current location and Quran playback

- All 16 Kotlin tests passed. Each run of the 413 JavaScript checks passed in Asia/Dhaka, America/New_York and Pacific/Auckland. Browser checks ran against both the source and the standalone preview. They covered incomplete Google authorization, retry, encrypted file recovery, simulated backup discovery, prayer and reading history, reminders and both playback modes.
- Upgraded a private Android 16 emulator from 0.6.0 and confirmed the saved Dhaka setting survived. With no position available, the app timed out after 12 seconds and offered retry. Closing and reopening the dialog during a lookup kept the button responsive. A simulated Android network location near Chattogram then updated the map, city and prayer timetable. These were simulated coordinates. Samsung provider behavior needs a device check.
- Checked that full-surah mode starts at ayah 1 and single-ayah mode uses the displayed ayah. Verified that browsing within a playing surah does not restart the stream. Checked that the selected mode and Qari survive a reload. The first and last surah URLs for all six Qaris responded with audio. Android reported active Al-Faatiha playback while the emulator screen was locked. Playback ended with the reading position and read count intact. Selecting Single ayah then played ayah 1 once and stopped. The emulator was muted, so listening quality needs a device check. Only a sample of recordings was tested.
- The Android OAuth package, certificate, enabled Drive API and four scopes were checked in the Google console. The emulator lacks Google Play services. See [Google backup and recovery](GOOGLE.md) for live sign-in, scheduled updates and second-device checks.

## 0.6.0 reminders, Salah progress and repeated reading

- Installed the signed 0.5.1 APK on a fresh private Android 16 virtual device, saved Dhaka, then installed 0.6.0 over it. The city survived the upgrade. Swiped through Today and the Reminders dialog with hidden scrollbars. Screens are in tests/evidence/android-v60-*.png.
- Enabled 30 and 5 minutes before Suhoor ends, 15 minutes before Iftar, and both edges of all three solar windows. Granted notifications through the Android prompt. Checked a private test notification and the next scheduled alarm against the Dhaka timetable. With Daylight in the background, advanced only the emulator clock and verified private Android notifications for the Zawal start at 11:47 AM, end at 11:58 AM, Iftar warning at 5:02 PM and next-day Suhoor warning at 4:47 AM. Restored the clock. These checks verify delivery under simulated clock changes. Real battery-saving delays and audio on Samsung hardware remain untested.
- Recorded a delayed Fajr within its window in the emulator. Weekly progress showed one completion and two rakats. Browser tests covered separate on-time, within-time, made-up, outstanding and deferred entries, all four graph ranges, the seven-bar layout, and a prayer due December 31 but made up January 1. Encrypted restore kept two on-time prayers plus a distinct Maghrib make-up for a total of three completed prayers and nine main rakats.
- Repeated a Hadith, read and repeated An-Naas, reloaded in the middle of the repeat, then used a 6,235-ayah fixture to finish the Quran and begin again. Checked the completed reading date, retained bookmark, Hadith, counts, next reading progress and invalid duplicate rejection.
- Both source and standalone browser builds passed the UI tests. The temporary clock simulator exercised the 15-minute Suhoor alert, Fajr and Iftar transitions and reload reset. Kotlin passed five alert tests, five Drive tests and three calendar tests. The new browser cases are in tests/progress-ui.cjs.

## Fasting timers and prayer restrictions

- The former inline Tomorrow label shifted the countdown by 25 pixels at 320 CSS pixels wide and by 27 pixels at 390, both with a 19-pixel root font. The new shared rows aligned at widths 320, 360, 390, 412 and 432 with 15- and 19-pixel root text. Checked both Today and its timetable dialog.
- Browser tests checked exact time labels and remaining seconds immediately before and at Fajr and Maghrib, during the separate one-minute notice, after dismissal and at midnight. A Dhaka case correctly shows 24 hours and 1 minute for tomorrow when the next day’s time is a minute later.
- Home displays all three estimated solar restrictions, with two additional conditional reminders for Nafl. The active window is highlighted on the dashboard and on Sun & night. The separate test page ran both eight-second countdowns, highlighted each restriction and discarded test changes on reload.
- Verified the signed 0.5.1 update over 0.5.0 on Android 16. The selected Dhaka location persisted. See tests/evidence/android-v51-live.png, android-v51-forbidden.png and android-v51-today.png. The Android unit tests and all 390 JavaScript checks passed, with the JavaScript checks repeated under three time zones. Both regular browser builds passed the regression suite.

## Live prayer and fasting timetable

- 88 timetable checks ran alongside the original 302 checks under Asia/Dhaka, America/New_York and Pacific/Auckland. Covered eight methods, actual sunset versus Maghrib, a different sunrise cutoff, clock changes, midnight, dawn, exact caution boundaries, last third of the night, polar fallback, custom margins and rejection of invalid restored values.
- Both source and bundled web builds passed five screen widths, simulated clock transitions, location changes, margin persistence, reset and expanded week details. The existing planner, reading, welcome and recovery scenarios passed. Run tests/timetable.cjs and tests/timetable-ui.cjs as described in README.md.
- Android 16 ran the signed 0.5.0 update over 0.4.2. Selected Dhaka, viewed the three margins, observed the counters decreasing, and checked Today, Sun & night and 7 days at 1440 × 3120. Eight Kotlin tests passed. Evidence is under tests/evidence with names starting android-v50 and v50.
- The tests verify behavior and calculations against the bundled library. Local mosque comparison, scholarly review of the margins, actual travel and Samsung hardware tests remain open.

## Changes in 0.4

- The developer credit opened from the welcome page, Today and About Daylight. Browser tests verified both destinations, the name and horizontal fit at 390 and 320 CSS pixels. An Android 16 upgrade retained the last reading position and showed the credit card. Without a mail app the card displayed the address and an error. No email was sent. External app handling on a physical phone remains untested.
- Both browser builds passed the welcome and recovery scenarios for a new user, offline restart, canceled sign-in, restore discovery, explicit opt-in and no premature backup. Simulated accounts exercise the UI without accessing anyone’s Drive. The installed Android preview displayed the welcome page, accepted a preferred name offline and personalized Today.
- Gradle built the release APK with the same preview signing certificate. Five Kotlin tests passed using simulated Drive replies for discovery, account identity, incomplete searches, conflicts, upload verification and allowed URLs. Three calendar tests verified date matching, old or incomplete source rejection and the local month-end fallback. A live emulator request displayed the Bangladesh regional calendar and Android registered its scheduled job. The 20 and 40 minute intervals were checked in the schedule. A real month-end observation remains untested.
- Source and standalone browser tests exercised the greeting, location picker, manual map selection, language switch, and date changes before, at and after midnight, sunrise and sunset in Dhaka. A synthetic Google response offered a restore preview, cancellation and a confirmed replacement. No live Google account was used in automated tests.
- The importer checked all 6,236 verse IDs in four texts, 30,845 original Arabic records and the source references for 34,157 English entries across six hadith collections. Four of the matched Arabic rows lack text. Browser tests opened the English lists, reached the last English and original Arabic records, checked reading notes, restored history from an encrypted file and reopened a bookmark.
- The installed build showed the বাংলা shortcut and Bengali text in Al-Fatiha. The Android selector displayed six Qaris. Streaming with Mahmoud Khalil Al-Husary advanced from verse 1 to verse 2. Network probes reached the first and last verse files for each of the five added voices.
- The emulator ran Android 16 without Google Play services. Verified the Google fallback, Quran reader, Arabic playback state advancing through several ayahs of Al-Fatiha, and the home screen. The emulator was muted. Audio quality and every recording have not been audited. Live Google consent and recovery require separate testing.

## Completed

| Check | Observed result |
| --- | --- |
| Android package | Kotlin and JavaScript development APK built with Android 36 tools. APK Signature Scheme v3 verified with the original signing certificate. The manifest includes approximate location, notifications, optional precise alarm access, reboot events, network state and internet for Google and Arabic streaming. No background location permission. |
| Device simulation | Local Android 16 x86_64 emulator, 1440 × 3120 at 540 dpi. Tested startup, selection, scrolling, the fixed bottom bar, Android Back, restoration across restart and an APK update, sample plan and switching calendar views. No physical phone was paired. |
| Prayer checklist | Checked 2 before Fajr, 4 before Dhuhr, 2 Duha and 2 extra Nafl. After restart the display retained 6 Sunnah and 4 Nafl with 0 main prayers. Rechecked the Save button after a layout correction. |
| Upgrade and Fajr | Android accepted a data-preserving update from 0.1.0 with the same signing certificate. Prior optional entries appeared in the weekly summary. Saving both Fajr rows gave 4 daily rakats and 1 of 6 main prayers. Restart preserved them. |
| Qaza methods | Android saved 9,789 prayers and 32,456 rakats from six sample counts. Browser tests also verified the start age, recent years, overlapping ranges, manual override, edit, save, undo and restart. |
| Graphical progress | Checked Fajr with each selection changed independently. A seven-day browser fixture produced daily main counts of 3, 4, 4, 6, 5, 6 and 1 for a total of 29. Qaza stayed separate. |
| Travel | Observed the permission prompt and unavailable-location state. Tested a simulated Android provider with Dhaka and London coordinates and corresponding Android time zones. Times and next prayer changed. A rapid location change can reuse an earlier coarse fix. The app shows its timestamp. |
| JavaScript | 93 planner and prayer checks, 43 worship and time checks, 189 review, reminder, Qaza and restore checks and 88 timetable checks passed in Asia/Dhaka, America/New_York and Pacific/Auckland. This is 413 checks per zone. |
| Calculation | 200 fully missed days produce six counts of 200 and 4,000 rakats. A 200-rakat target over five days starts at 40 per day. Logging and undo update both the balance and the challenge. The chosen start date is included. Today is excluded from the missed-day estimate. |
| UI regression | Both source assets and standalone HTML passed the Chromium suite at 432 × 936, 412 × 839, 360 × 780, 320 × 640 and 780 × 360. Checked horizontal fit, fixed navigation, access to the last row, project filtering, repeat rules, move and skip, restart, input escaping, manual cities, invalid time zones and failed browser saves. |
| Prayer review | Verified Add later with no charge, on-time correction, duplicate saves, generic and named make-up, undo and restart. On Android, Dhuhr moved 9,789 prayers and 32,456 rakats to 9,790 and 32,460. Making it up returned both original totals. |
| Notifications | Tested notification permission in the private emulator. Verified the scheduled Android alarm and a test notification with private visibility. Timetable and fallback times are covered by automated tests. |
| Android backup | Created local encrypted files through the system document picker. Verified the daily schedule was registered. Forced job 437 with the emulator scheduler after marking Dhuhr missed. The linked file changed, the independent snapshot stayed unchanged and the restored balance matched the new figures. Verified updates paused on restore. |
| Fresh storage | Cleared only the emulator app’s fictional data. With empty storage, opened the updated file and recovered two projects, 12 planner entries, two prayer dates and the expected Qaza balance. A fresh Chromium profile also restored that Android file. |
| Browser recovery | Source and standalone versions both passed encrypted export and restore. Incorrect passwords and canceled previews preserved the current records. Added checks for malformed dates, wrong types, invalid status and project references, duplicates, bad counts and invalid settings. |
| Earlier models | The two separate planning programs cover 88 checks. They are independent of the Android code. |

## Boundaries

The timetable fixtures check library integration and date behavior. Compare with a local mosque before relying on the estimates. The Android image lacks Samsung One UI and a signed-in Drive provider. No real Google account or personal records were used. Background jobs were triggered for testing, without waiting a full day. Actual Drive sync, long-running alarm delivery, time-zone changes on a journey, real phone migration, very large text, TalkBack, a security audit and production signing remain open.

Images with the android prefix come from the virtual device. Other images show the same app interface in Chromium. Examples use synthetic entries.
