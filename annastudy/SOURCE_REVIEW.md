# Teacher packet transcription review

The supplied `PharmacyBookPictures.7z` contains 26 JPEG photographs. The game imports 213 rows from the photographed pages. The original 36 anti-infective rows keep IDs 0–35 and their progress is unchanged. New rows begin at ID 36, and the order of `teacher-data.js` is part of the progress schema: append future rows rather than reordering existing ones.

| Game area | Imported rows | Photographed pages | Printed grouping |
| --- | ---: | --- | --- |
| CNS Village | 42 | IMG_2413–IMG_2417 | CNS unit, with antidepressant, antipsychotic, stimulant, and other printed sections |
| Pain Village | 12 | IMG_2419 | Pain medications, available opioid sections |
| Heart Village | 38 | IMG_2424–IMG_2427 | Cardiovascular sections |
| Breath Village | 40 | IMG_2429–IMG_2432 | Respiratory sections |
| Endocrine Village | 43 | IMG_2434–IMG_2438 | Hormone and endocrine sections |
| Guild Market | 38 | IMG_2440–IMG_2442 | Miscellaneous medicine sections |

The village names and screen colors are game design choices. Every imported row retains its photographed page and its printed section label. IMG_2418, IMG_2428, IMG_2433, and IMG_2439 are prefix, suffix, or overview sheets used for cross-checking, rather than individual quiz rows.

## Source ambiguities

- The Pain sheet says “38 medications,” but the archive jumps from IMG_2419 to IMG_2424. Only the 12 rows visible on IMG_2419 were imported. The missing 26 were **not** reconstructed.
- The CNS sheet says “43 medications.” IMG_2416 and IMG_2417 both show Sinemet / carbidopa-levodopa, with the second appearance under a “mood stabilizer” heading even though its class cell says Parkinson’s agent. It is imported once, yielding 42 unique rows. The duplicate should be clarified with the teacher.
- The Respiratory sheet says “39 medications,” while its visible section counts add to 40 rows. All 40 visible rows were retained; the printed total needs confirmation.
- Some photographed dosage forms, schedules, and notes are too small or partly cut off. Blank forms and schedules are shown as “not transcribed”; no quiz question is generated for a missing form. We transcribed only clearly readable notes.
- IMG_2419’s Tylenol #2, #3 and #4 section heading says C-III, while parts of the row OCR resemble C-II. The game uses the section heading for grouping and does not quiz the schedule. Confirm those entries against the course packet before using schedule facts.
- The teacher sheet uses “ANRI” in an IMG_2425 heading for Entresto; the game uses the usual “ARNI” label. Confirm the intended printed abbreviation.

The source photographs are kept out of the public website. To add a new teacher set, append rows to the end of `teacher-data.js`, retain the source page reference, and update the server's accepted village IDs. Never insert rows before existing entries because that would assign old progress to different drugs.
