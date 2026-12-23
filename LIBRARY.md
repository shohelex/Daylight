# Daylight library and data notices

The included databases remain separate from the app’s source code and retain their respective terms. Text is kept offline. Audio is requested only during playback. This is a reading tool, not a scholarly verification or grading service.

## Quran

- [Risan Quran JSON](https://github.com/risan/quran-json) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Daylight groups the four aligned texts by verse ID and compresses each surah. The derived compilation is available under the same license. Individual texts retain their own terms.
- [Tanzil Project](https://tanzil.net) Uthmani text reproduced verbatim. See [full notice](licenses/Tanzil.txt) and [updates](https://tanzil.net/updates/).
- English translation by Marmaduke Pickthall (1930). Bengali translation by Abu Bakr Zakaria from [QuranEnc](https://quranenc.com/en/browse/bengali_zakaria/), version 1.1.1, including footnotes. See [transcript and license information](licenses/quran-editions.json). Check QuranEnc for updates and report transcription issues to the publisher.
- English transliteration from Risan is machine generated. Listen to the Arabic and consult a teacher for pronunciation.
- The Android player streams a complete surah as one recording from [MP3Quran](https://www.mp3quran.net/api/v3/reciters?language=eng). [EveryAyah](https://everyayah.com/) supplies individual ayahs. Both options support Mishary Rashid Alafasy, Mahmoud Khalil Al-Husary, Muhammad Siddiq Al-Minshawi, Abdul Basit Abdus Samad, Abdur Rahman As-Sudais and Saud Ash-Shuraim. The selected provider receives the requested recording path and network address. No audio is bundled. The desktop preview saves listening preferences and shows text only.

## Hadith

[Hadith API](https://github.com/fawazahmed0/hadith-api/tree/1/editions) supplies the English lists, section headings and paired Arabic texts. See the [source license](licenses/Hadith-API.txt). The six collections contain 34,157 nonempty English entries. The importer checks both the source number and the in-book reference before pairing. Four of the matching records have empty Arabic text, two in Tirmidhi and two in Ibn Majah. These show English with an availability notice. Blank English rows are skipped. The short study notes are Daylight’s reading aids, often shared by topic. They are separate from the narrations and do not provide rulings or grades.

The original Arabic edition remains separate to preserve existing bookmarks. [Open Hadith Data](https://github.com/mhashim6/Open-Hadith-Data) supplies the vocalized Arabic narration column. The collection grouped into sections of 100 is available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Individual contents use the [Database Contents License](https://opendatacommons.org/licenses/dbcl/1-0/). See [license](licenses/Open-Hadith-Data.txt). This edition has 7,008 Bukhari, 5,362 Muslim, 4,590 Abu Dawud, 3,891 Tirmidhi, 5,662 Nasai and 4,332 Ibn Majah entries. Reference numbers vary by edition.

## Map

The map uses simplified public-domain [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) 1:50m outlines and selected city fields from [GeoNames cities15000](https://download.geonames.org/export/dump/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The nearest city is an estimate. The map is for regional selection only.

## Data access and reproducibility

The source package includes the full derived collections in app/src/main/assets/volumes.js. Each object value is a base64-encoded gzip stream containing a JSON array. Quran keys start with q followed by surah number. For hadith, the original Arabic keys start with h and paired English keys start with e, each followed by the zero-based book index, underscore and zero-based section index. Each index key holds a searchable English list for one collection. catalog.js includes the table of contents and the map. tools/library.py documents all grouping and simplification steps. See licenses/library-sha256.txt for the checksums.
