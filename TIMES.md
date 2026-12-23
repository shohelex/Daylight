# Daylight prayer clock

## Reading the clock

Daylight uses the selected coordinates and named time zone with its bundled [Adhan JS library](https://github.com/batoulapps/adhan-js). Foreground location and manual cities share the same calculations. Counts use elapsed seconds between instants, including across daylight-saving changes. The schedule has minute precision. A seconds display does not increase astronomical accuracy. These calculations run locally. The separate optional Hijri date lookup has no effect on prayer times.

**Suhoor and Iftar.** The clock uses the selected method’s Fajr and Maghrib. See [Quran 2:187](https://quran.com/2/187) and [Sahih al-Bukhari 1954](https://sunnah.com/bukhari:1954). Compare the calculation with the local mosque’s timetable, especially during travel, Ramadan or at high latitudes. When the method adjusts sunrise or Maghrib, the solar guide retains the underlying sunrise and sunset, rounded to the minute. The Today list identifies a different method cutoff if applicable.

### What the two timers show

The earlier event is highlighted. The layout keeps both values visible, with the date, time and remaining duration on separate aligned rows. Daylight uses the selected location’s civil date for Today and Tomorrow.

| Local time | Suhoor ends | Iftar | Highlight |
| --- | --- | --- | --- |
| Midnight until Fajr | Today’s Fajr | Today’s Maghrib | Suhoor |
| From Fajr until Maghrib | Tomorrow’s Fajr | Today’s Maghrib | Iftar |
| From Maghrib until midnight | Tomorrow’s Fajr | Tomorrow’s Maghrib | Suhoor |

At a boundary, the time rolls forward immediately. A separate one-minute message confirms that Fajr or Maghrib has begun. Maghrib is the time to break the fast. Daylight does not assume a meal duration. The next day’s calculated times may be earlier or later, so a countdown can briefly exceed 24 hours. At midnight, both labels become Today without resetting the remaining seconds. The daily prayer list keeps the actual times for the selected date.

[Pillars](https://thepillarsapp.com/blog/how-to-add-prayer-time-widget) describes switching the countdown from Suhoor to Iftar at Fajr and showing an arrival message at Maghrib. [Tazkirah](https://tazkirah.app/features/ramadan/) describes a return to the next Suhoor after Iftar. Daylight uses this order for the highlight and keeps the other timer visible.

## Caution and voluntary prayers

[Sahih Muslim 831](https://sunnah.com/muslim:831) describes three periods around the rising, meridian passage and setting of the sun. Their minute lengths depend on location and season. [Hanafi guidance on these periods](https://seekersguidance.org/answers/hanafi-fiqh/when-do-the-prohibited-times-to-pray-enter/) and [guidance on Duha](https://seekersguidance.org/answers/hanafi-fiqh/when-can-one-pray-salat-al-duha/) inform the labels. Daylight uses adjustable planning estimates. The values below are product defaults and need local review.

| Period | Starts | Ends |
| --- | --- | --- |
| Sunrise caution | Sunrise | 20 minutes later |
| Duha, including the early Ishraq period | End of sunrise caution | Start of midday caution |
| Midday caution | 10 minutes before estimated solar noon | Timetable Dhuhr |
| Sunset caution | 20 minutes before sunset | Sunset |

Change any margin from 1 to 90 whole minutes. When margins overlap, the app asks for a local check in place of a Duha estimate. Daylight stores these choices with your planner and includes them in backups.

On Today, the three solar intervals are visible together. The two general Nafl rows are conditional on actually praying Fajr or Asr. The Fajr row includes the sunrise caution and ends at the estimated start of Duha. The Asr row ends at actual sunset, even when a calculation method offsets Maghrib.

Separate guidance concerns voluntary prayers after performing Fajr and Asr. See [Bukhari’s chapter on prayer times](https://sunnah.com/bukhari/9). A timetable cannot know when you actually prayed. A sunset caution should never prompt you to abandon an outstanding Asr for that day. See [Sahih al-Bukhari 579](https://sunnah.com/bukhari:579). Ask a qualified local teacher about exceptions and Qaza. Daylight leaves every prayer log available.

## Night and direction

The night midpoint and start of the final third divide elapsed time from sunset to the following Fajr. Before Fajr the guide uses the preceding sunset. See [Sahih al-Bukhari 1145](https://sunnah.com/bukhari:1145) on the final third. This is a planning aid for night prayer. The app does not issue a ruling about the latest time for Isha.

The Qibla value is a bearing from true north at the selected coordinates. The phone’s orientation does not change the value. No magnetic heading is measured.
