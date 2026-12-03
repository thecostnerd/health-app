# Chichay — handoff (v0.10.3, 3 Dec 2026)

v0.10.0 was built in a second Claude account while the original was unavailable. This file says what changed and where, so the original account (or anyone) can continue. Start from this folder: it is the complete project.

## v0.10.3 — released (mockups 22–28 approved)
Already built (bug fixes):
- **Meal plan future dates** — `DateBar({ value, onPick, future })` in home.tsx; `Plan` keeps its own date `pd` (up to 60 days ahead), future items can't be ticked/skipped yet (`future` flag), `PlanAdd` gets `date`.
- **Fiber per logged item** — `Fib x.x` in the diary item line (diary.tsx).
- **Android “problem parsing the package”** — the APK was probably downloaded while the release was being deleted/re-created. The workflow now checks the APK (aapt2 badging, apksigner verify, size > 2 MB), uploads with `--clobber` to the existing release, and writes version, size and SHA-256 in the notes. `patch-native.js` stamps `versionName` from native/package.json and `versionCode` = major*10000+minor*100+patch.
Approved and built:
- Sinigang bowl art on the Calories card (`sinigang` in art.ts).
- Sleep screen: one chosen night (`night` state in `Sleep`) shared by `SleepScoreCard` (controlled via pick/setPick) and the Sleep stages card (own ‹ ›; 7-day chart taps).
- Stress `DayStrip` (stressscr.tsx): tap/hold a block → time range + level + meaning.
- Quick tour `tour.tsx` (`Tour`, meta `tour:<pid>`): auto only for profiles with no diary entries; replay via Me → Take the quick tour (`chichay-tour` event). Tests must set `window.__noTour = true`.
- Bold & dark: 12 app colours (theme.tsx GRADS + CSS) and 10 arcs (`ARC_BOLD` in home.tsx; arcs grouped Classic & bright / Bold & dark).
- Shared Eufy scale: `ScaleShot` sheet in health.tsx (modes `shot` / `type`). Screenshot → `shrinkPhoto(file, 1400)` → Code.gs `scaleRead_` (Gemini, `SCALE_PROMPT_`, ranges in `parseScaleJson_`) → editable fields → `shotRows()` in bodyreadings.ts (ids `w-eufy-…` / `m-eufy-<kind>-…`, same time = same ids).
- Browser tests set `window.__noTour = true` (each `newContext`) so the tour doesn't cover the screens under test.

## v0.10.2 — released
- **Regularity and naps:** `mainBlock_` (Code.gs) and `mainBlock` (healthimport.ts) set bed/wake from the main sleep block. `windowOk()` in sleepscore.ts leaves a night out of Regularity (and out of "usual") when bed→wake > asleep + awake + 180 min. Notes show clock times (`clock()`).
- **History:** `SleepScoreCard` (activity.tsx) and `StressScreen` (stressscr.tsx) keep a picked date (`pick`), with `.hnav` ‹ › / Latest; `Bars` has `onPick` (tap → index) and `hi` (highlighted bar).
- **Trends weight:** `LineChart` from body.tsx with `C.movingAverage` trend.

## v0.10.1 — released (mockups 18–21 approved)
- **Fix: Trends tiles collapsed into one column** — the Me Daily targets card used class `.metg`, which the Trends grid already used. Renamed to `.metgc`.
- **Trends opens with section tabs** — `ProgressTabs` added at the top of `screens/analytics.tsx`.
- **Meal plan amounts** — `AmountEdit` in `screens/plan.tsx` (type or −/+, grams or the food's unit). ItemSheet: "Planned amount" + Save plan (scales kcal/macros), and "I ate a different amount" with the same control. PlanAdd: tap a food to choose the amount before adding.
- **Logging streak** — `C.logStreak()` in `calc.ts` (one forgiven missed day per 7 logged; states fire/going/saved/out). `StreakArt`, pill `.cstreak` on the Calories card, `StreakSheet` with the last 14 days (`screens/home.tsx`).
- **Watch & health** — `HeartRateCard` at the top of `screens/health.tsx` with steps for iPhone and Samsung + Garmin; import option `heart` (“Heart rate → stress scores, last 60 days”): `healthimport.ts` keeps `HeartRate` / `RestingHeartRate` records from the last `HR_DAYS` (60) days and `stressRows()` scores each day with `stressForDay` (ids `str-ahk-<pid>-<date>`, source `apple_health`); existing stress rows seed the baseline. Screens read one stress row per day with `C.pickDaily(rows, d, 'score')`.
- **Fix: stray dot at the end of an empty calorie arc** — dash gap 100 → 1000 in `SmileArc` and `@keyframes arcDraw`.

## How to work on it
- Edit TypeScript in `app/src/`, then `node tools/build.js` (writes `app/public/js`, bumps the offline cache). The build is byte-for-byte reproducible.
- Run locally: `node tools/dev-server.js` (app on :8080, the real `Code.gs` on a mock Sheet on :8081). Setup code: `GET http://localhost:8081/__setupcode`.
- Tests: see README → Tests. All pass except two that also failed in 0.9.1 in this sandbox (noted there).
- Before delivering: bump `APP_VERSION` in `app/src/store.tsx` and `native/package.json`, add a CHANGELOG entry, rebuild, run the tests.
- Mockups and design sources are in `design/` (`mockups/01–17`, `logo/` = the approved logo as SVG layers, `logo-options/` = the 7 candidates).

## Owner decisions in this round
| Topic | Decision |
|---|---|
| Sleep score split | Duration 45 · Continuity 20 · Regularity 20 · Stages 15 ("realistic split" recommended and approved) |
| Sleep target | Per person in Targets, default 8 h (this already existed) |
| Stress score | Standard method from heart rate only, so Apple and Garmin compare (Garmin keeps its stress score/HRV out of Health Connect) |
| Calorie card illustration | Silog plate (approved from 9 options) |
| App logo | #5 "C for Chichay" with a yellow heart |
| Me | Redesign approved; Appearance moved to its own screen; 40 app colours; 28 arc colours |
| Meal plan | Simplified: tick = ate it, Skip button, tap for more; "Also eaten" for unplanned food; no separate review sheet |
| Calorie card with a plan | Owner picked the fuller version: band + marker on the arc, plan line, "planned" number (minimal variants were rejected) |
| Trends | Dense chart for > 62 bars with 7-day average line + month labels; Hours/Score switch on Sleep |

## Where things are
- **Sleep score** — `app/src/sleepscore.ts` (`scoreNight`, `scoreAll`; parts rounded by largest remainder so they add to the score). UI: `SleepScoreCard`/`SleepScoreInfo` in `screens/activity.tsx`; Today badge in `screens/home.tsx` (`tscore`); Trends switch in `screens/analytics.tsx`.
- **Stress score** — `app/src/stress.ts` (`stressForDay`; constants at the top). Phone reading: `syncStress()` in `app/src/health.ts` (reads `heartRate`, `steps`, `restingHeartRate` one day at a time for the last ≤30 days; row id `str-<tag>-<pid>-<date>`). Existing installs are asked again for permissions once (`needsReauth`, meta `health:perm:<pid>` = 2). UI: `screens/stressscr.tsx` (route `stress`, Trends tab); Today tile `stress` (art `stones`).
- **Meal plan** — `screens/plan.tsx` (route `plan`; `LogSwitch` also on the diary screen; `planDay()` summary; `ItemSheet`; `PlanAdd` from the shared library). Ticking writes a diary row with `plan_id` + `origin: 'plan'`; "Also eaten" = diary rows that day without a matching plan id. Calorie card: `CalorieCard` `plan` prop and `SmileArc` `plan` in `screens/home.tsx`.
- **One row per day** — `C.pickDaily` / `C.dailyValue` in `calc.ts`. Use these whenever reading `activity_daily` / `sleep_daily` for a date.
- **Dense charts** — `Bars` in `ui.tsx` (`DENSE = 62`); `bucket()` in `range.tsx` adds month labels `m`.
- **Me / Appearance** — `Profile`, `Appearance` in `screens/profile.tsx` (route `appearance`). Colours: `GRADS` + `GRAD_GROUPS` in `theme.tsx`, CSS `.g-<key>` (light + `.t-dark`) at the end of `app/public/css/app.css`. Arc colours: `ARCS` in `screens/home.tsx`.
- **Backend** — `backend/Code.gs`: new tables `stress_daily`, `meal_plan`, column `diary.plan_id`, number ranges and `status` enum. `setup` adds them.
- **Native** — `native/scripts/patch-native.js` adds `READ_HEART_RATE` and `READ_RESTING_HEART_RATE`; iOS usage text mentions heart rate. Icons/splash in `native/assets/` and `app/public/icons/`.
- **Local data** — IndexedDB version 2 (adds `stress_daily`, `meal_plan` stores).

## Not done / to check
- **First device test** of heart rate on both phones: does Garmin pass all-day heart rate to Health Connect (not only workouts)? Does the iPhone app get heart rate on the free signing?
- Stress through the iPhone **Shortcut**: not supported (would need heart-rate samples and the same algorithm in `Code.gs`). The Apple Health export import covers past days instead.
- Stress in the Trends overview tiles and a stress Trends chart (only the Stress tab exists).
- Planned items can't be edited in place beyond the amount presets (remove and re-add to change the food).
- The profile picture screen still also has the theme picker from 0.9 (kept so nothing was removed; Appearance is the main place now).
