# Chichay — handoff (v0.12.0, 5 Dec 2026)

v0.10.0 was built in a second Claude account while the original was unavailable. This file says what changed and where, so the original account (or anyone) can continue. Start from this folder: it is the complete project.

## v0.12.0 — released (mockups 34–39 approved; Steps = Mango → Pink, Stress = Lotus on water, calculator offers to switch to learned maintenance, plan shows all macros)
- **Multi-select** — `screens/multi.tsx`: `SelHead` / `ActBar` (portals, z-index 18 under the sheet scrim), `Tick`, `useLongPress` (450 ms; `wasLong()` swallows the click), `DayPicker` (week strip, presets, `multi`, `min`), `MealChips`, `copyRows()` (bulk `db.saveMany`; to plan → `status: 'planned'`, to log → `origin`, `logged_at`), `removeWithUndo()` (soft delete + `app.toastAction` Undo), `CopySheet`, `MoveSheet`. Header buttons go through `app.setHead(el)` (cleared on nav/back).
- **Foods page** — `screens/foods.tsx` (routes `foods`, `fooddetail`): list/filter/sort, select mode, `LogFoodsSheet`, `IconPicker`, `FoodDetail`. `LogSwitch` (plan.tsx) has 3 tabs.
- **Food icons** — `foodicons.ts`: 32 SVG icons, `guessIcon(name, food)` (food.icon → keyword regexes → recipe pot → barcode box → plate). `FoodIcon` in ui.tsx. Column `foods.icon`.
- **Meal plan** — plan.tsx: `eatPlanned()` (exported), `MacroLine` (P/C/F/Fib vs target), `ViewSeg` (Day|Week, kept in sessionStorage `planView`), `PlanWeek` (copy last week skips items already there, repeat a day, clear week with Undo, select days → mark eaten (past/today only) / copy (1 day → picked days; several → same weekdays 1–3 weeks later) / move (one day) / clear). `PlanAdd` takes several days (`DayPicker`).
- **Reminders for others** — Code.gs `remindList_` (household people + `allows`, reminders you sent) and `remindSave_` (writes the row as the recipient's via `push_`, `by` = sender; only the sender may change it; refused if the recipient's `prefs.fromOthers === false`). `pushDue_` skips them when the recipient opted out and prefixes “{name} reminds you · ”. Client: reminders.tsx `useOthers()` (cached in meta `remOut:<pid>`), `saveForOther()`; notify.ts `myReminders()` filters for Android alarms and the calendar file.
- **Calculator** — calc.ts `katch`, `bmrBest` (Katch-McArdle with body fat 4–60 %), `proteinWeight` (BMI 25 cap), `plan()` takes `bf`, `maint` and returns `weeksHi`, `maint`, `method`; `learnedMaintenance(diary, weights, formula)` (last 28 days, ≥ 18 days ≥ 600 kcal over ≥ 20 days, ≥ 4 weigh-ins over ≥ 14 days, linear trend; null if outside 0.65–1.5 × formula). Prefs `useLearned`, `addActive` (CalorieCard adds active kcal to the budget only then).
- **Watch & health** — health.tsx `HealthSettings`: status card (`.hchips`), Ways to connect (sheets reuse `HistoryImport`, `ScaleCard expanded`, `HeartRateCard`), Help sheets.
- **Colours** — theme.tsx `GRADS` 59 + `GRAD_GROUPS` 6; `LEGACY` maps the 18 removed keys. Dedupe script idea: OKLab distance along the gradient (threshold in design notes).
- **Drag** — home.tsx: final slot rects stored after each swap (`drag.current.slots`), hit-test against the middle half of a slot, 240 ms lock after a swap, FLIP `.22s cubic-bezier(.2,.85,.25,1.05)`, jiggle off while `body.dragging`.
- **Trends fix** — analytics.tsx tile keys were the labels (duplicates when the macro tab was Protein) → keyed by tab + index; 4th tile becomes “Average energy” on the Protein tab.
- **Declutter** — today2.tsx `NextUp` holds the fiber tip (`FiberNudge` only when there's no Next up), `WorthKnowing` 1 + more, `NotSetUp` only in Edit layout; Meals card removed from home.tsx; profile.tsx `G` = 4 groups (`__tour`, `__out` rows); analytics `.recapchip`; `localStorage chichay:holdUsed`.
- **Sync icon** — app.tsx `SyncPill` → `.syncic s-ok|run|wait|off|err` with a count badge.

## v0.11.0 — released (mockups 29–33 approved: Option B face, all recommendations, extra badges)
- **Calorie card face** — `app/src/mood.ts` (pure): `usualCurve(diary, today)` learns the cumulative share of a day's kcal by hour from the last 14 days (≥5 days with 2+ entries; `entryHour` uses `logged_at` when logged the same day, else the meal's usual hour), else `DEFAULT_CURVE`. `moodNow(eaten, budget, hour, pts, fmt)` → `{key, eyes, k, amp, waves, sparkle, tag, tip, tone}`; rules: >110 % wayover, >103 % over, ≥97 % after 6 pm nailed, ≥90 % near, before the usual first meal sleepy, then pace = eaten share ÷ usual share: low if pace < 0.5 after 2 pm or < 60 % after 8 pm *when usually ≥ 85 % done*, behind if < 0.75, else on track. `dayMood`/`pastMood` for finished days; `dotClass` for the date strip (`em.ok/.lo/.bit/.over`). UI: `MoodArc` in `screens/home.tsx` (mouth path from 121 points: parabola k + sine wobble; eyes at y = −28 use `currentColor`; plan band/marker and the coral over-lap use the same path). `CalorieCard` props `diary`, `date`, `preview` (Appearance samples). A 60 s ticker re-renders today's card. Off: `prefs.mood === false`.
- **Prefs** — new profile column `prefs` (JSON): `mood`, `celebrate`, `together`, `insights`, `nextup`, `fiber`. `prefsOf(p)` / `setPref(app, k, v)` in `store.tsx`.
- **Badges** — `app/src/badges.ts` (catalogue `BADGES`, 50 badges / `TOTAL_LEVELS` 145; `computeBadges(input)` → states `{def, value, level, years, next, prog}`; `earnedMap`, `newlyEarned`, `shownLevel` (saved level never goes down), `almostThere`, `rowId` = `bdg-<key>-<level>-<pid>`). Yearly badges store the year as `level`. Art: `badgeart.ts` `medalSvg()` (port of the mockup medallions). UI: `screens/badges.tsx` — `BadgeEngine` (in Shell; the only place badges are computed; publishes to `useBadges()`), saves new levels to the `badges` table, queues `meta badgeUnseen:<pid>` (first run → one summary item; `badgeBase:<pid>` keeps that batch from being tagged NEW). `Celebration` (Shell, on Today, unless `prefs.celebrate === false` or `window.__noCelebrate`), `BadgeBanner` (Today, when celebrations are off), `BadgeCount` (header), `BadgesCard` + `TopMedals` (Me), `Badges` screen (route `badges`), `BadgeSheet`. Inputs kept in meta: `explored:<pid>` (screens visited, from `app.nav`), `opened:<pid>` (dates the app opened, birthday), `together:<pid>` (counts from the backend, refreshed ≤ every 6 h).
- **Together badges** — Code.gs `together_(pid)`: both profiles need `prefs.together`; counts days (both logged, both on track 85–103 %, same dish by food id or name, both at step target). Only counts are returned.
- **Today** — `screens/today2.tsx`: `NextUp` (uses `nextUp()` + `frequentFoods()` from `insights.ts`), `FiberNudge` (≥ 3 pm, < 50 % of target, × hides for the day via `meta fiberNudge:<pid>`), `WorthKnowing` (`insights()`), `NotSetUp` (tiles where `neverHadData()` in home.tsx; water/weight/streak/7-day chart always stay), `WeeklyRecap` + `RecapAuto` (Mon–Wed once, `meta recapSeen:<pid>`), `MiniFace`. `PRESETS` in home.tsx.
- **Drag** — home.tsx `onGrip` clones the tile into a fixed `.dragghost` that follows the pointer (`translate3d`, animations off), the source gets `.dragsrc` (dashed slot), reorders swap via `elementFromPoint`, and a `useLayoutEffect` on `items` does FLIP (measure `rects()` before the swap, animate from the old spot). 160 ms guard against swapping straight back. Auto-scrolls `.main` near the edges. `useLayoutEffect` was added to `react.ts`.
- **Food log** — diary.tsx: `.ls2` compact summary, meal time (`.mealt`), `.mquick` chips (Same as yesterday, frequent foods), copy-all link at the bottom. Library (food.tsx): frequency ranking and “Usual for {meal}”.
- **Smart reminders** — reminders columns `meal`, `smart`. Code.gs `pushDue_` skips smart ones when that meal is logged (lazy diary index). Android: `localSchedule(rows, today, diary, nowMs)` makes one-off alarms for the next 7 days for smart reminders; Shell re-plans 3 s after any diary change. `usualMealTime()` in notify.ts for the “usual + 1 h” button.
- **Scoring review** — sleepscore.ts: continuity = efficiency (`ramp(awake/(asleep+awake), 0.06, 0.2)`), REM plateau 18–27 %. A short-night cap was tried and dropped: duration already makes a night 2 h short of an 8 h target lose ≥ 22.5 points, so it could never matter. stress.ts: reference = median of history `still_hr` (≥ 5 days) else resting + 6; `FULL_BPM` 24; ≥ 2 samples per block; exertion (calm + 40) and one recovery block (calm + 12, not chained) are active; each day stores `still_hr` (25th percentile of still-block means).
- **Backend safety** — `headerOk_`: push refuses rows (`run_setup`) and pull skips a tab whose header doesn't match `SCHEMA` yet. `API_VERSION` 2.
- **Not built:** home-screen widget — dropped by the owner.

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
- Mockups and design sources are in `design/` (`mockups/01–39`, `logo/` = the approved logo as SVG layers, `logo-options/` = the 7 candidates).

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
- v0.12: drag feel and the food icons need a look on the real phones. Reminders for others need both profiles on the same Sheet (household) and the recipient's phone set up for notifications.
- Planned items: still no full in-place edit (change the amount, or remove and re-add).
- Home-screen widget: dropped (owner, 4 Dec 2026). Don't build it unless asked again.
- First real-data check of the v0.11 stress method (calm awake heart rate) on both watches.
- **First device test** of heart rate on both phones: does Garmin pass all-day heart rate to Health Connect (not only workouts)? Does the iPhone app get heart rate on the free signing?
- Stress through the iPhone **Shortcut**: not supported (would need heart-rate samples and the same algorithm in `Code.gs`). The Apple Health export import covers past days instead.
- Stress in the Trends overview tiles and a stress Trends chart (only the Stress tab exists).
- The profile picture screen still also has the theme picker from 0.9 (kept so nothing was removed; Appearance is the main place now).
