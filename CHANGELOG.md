# Changelog

## 0.12.2 — 5 Dec 2026
- **Fixed: picking an app colour could still leave the screens blank** (calorie card see-through, + button black). The phone was still using an older copy of the style file that didn't know the new colours. Now:
  - the app sets the chosen colour itself whenever the style file on the phone doesn't have it, so a colour always applies;
  - web app updates always download fresh files, so an older style file can no longer be kept by mistake.
- **Installed apps (Android / iPhone): install the new build.** The installed apps carry their own copy of the style file, so 0.12.1's fix only reached them after a reinstall. Me shows 0.12.2 at the bottom when you're on the new one.
- No `Code.gs` change.

## 0.12.1 — 5 Dec 2026
- **Fixed: the 25 new app colours did nothing.** Jeepney, Halo-halo, Mangosteen, Taal, Saba, Dragon fruit, Electric, Peacock, Firefly, Cotton candy, Riptide, Vinta, Ube cheese, Jade, Manila Bay, Cosmos, Kape, Sampaguita, Neon, Northern lights, Seafoam, Lantern, Emerald city, Orchid and Dusk showed in the Appearance picker, but the app had no style for them, so choosing one left the screens on the default colour. Each now has its gradient plus a readable accent and tint for light and dark mode. Anyone whose saved colour was moved to Kape (from Copper or Bronze) gets it properly now too.
- New test: every colour in the picker must have its style (light and dark), and every colour must sit in a group.
- Web app only: upload the new `app/public` and commit. No `Code.gs` change.

## 0.12.0 — 5 Dec 2026
- **Select many at once.** Food log, Meal plan and the new Foods page have **Select** (top right, or hold an item). Food log: move, copy (to one or several days, or into the plan), make a recipe from the picked items, delete (with Undo). Tapping a meal's name selects the whole meal.
- **Foods page** (Log → Foods): your whole library with search, filters (Favourites, Recipes, Scanned, Mine) and sort (Most used, A–Z, Newest, Calories). Each food has a detail page (nutrition, how often you've had it, Log, Plan, Edit). Select several to log, plan, favourite, turn into a recipe or delete.
- **Food icons:** 32 glossy icons (rice, egg, chicken, fish, noodles, soup, fruit, coffee, halo-halo…) picked automatically from the food's name, or chosen yourself on its detail page. Shown in the Food log, plan, library and search.
- **Meal plan:** **Day | Week** views. The plan now shows **protein, carbs, fat and fiber** (planned vs your targets for the day, per meal and per item), not only calories. Plan one food on several days at once (Every day / Weekdays / Weekends or pick days). Week view: seven days with calories and macros against your targets, ‹ › weeks, **Copy last week**, **Repeat a day**, **Clear week**; select days to mark eaten, copy, move or clear. Day view: select items to mark eaten, copy, move or delete.
- **Reminders for someone else:** “Who is it for?” Me / Gina / both. A reminder you set for someone rings on their phone (“Chichay reminds you · …”), shows under **For Gina** for you and **Set for you by others** for them. They can switch it off, or turn off **Allow reminders from others**.
- **Calorie calculator accuracy:** Katch-McArdle (from lean mass) when you have a body-fat reading from the last 60 days; **learned maintenance** after 3+ weeks of logging (what you ate vs how your weight moved), with **Switch my target to learned maintenance**; time to goal as a range (e.g. 10–12 weeks); protein from a BMI-25 weight when you're above it; Maintain no longer shows a time to goal. Watch calories are now labelled **burned** (they were shown as “+active” but never added); **Add exercise to my daily budget** adds them for real and sets activity to Sedentary so nothing counts twice.
- **Watch & health reorganised:** one status card (Steps, Sleep, Heart rate, Weight: when data last arrived; Sync now on the phone apps), **Ways to connect** (phone app, iPhone Shortcut, Apple Health history, Smart scale: each marked In use or Set up, each opening its own steps) and short Help rows.
- **More app colours:** 59, regrouped (Purple & blue, Green & teal, Warm, Pink & red, Mixes, Neutral & deep). 25 new mixes and shades (Jeepney, Halo-halo, Mangosteen, Taal, Dragonfruit, Peacock, Firefly, Vinta, Manila Bay, Northern lights, Lantern…); 18 near-duplicates removed (saved choices move to the closest one).
- **Tiles:** Steps is mango → pink; Stress shows a lotus on water. **Dragging tiles** no longer shakes: the wiggle stops while dragging, tiles swap only when your finger is well inside another tile, and they glide into place.
- **Fixed:** Trends overview: after picking a bar on Protein (or any macro) and switching to Steps, the tiles below kept showing protein.
- **Declutter:** sync status is a small cloud icon (tick, spinning, count waiting, offline, error); the fiber tip sits inside Next up; Worth knowing shows one pattern with “N more”; the Meals card on Today is gone (the Food log has it); tiles without data are listed in Edit layout instead of on Today; Me has four groups (Plan & goals, Devices & alerts, You, More — with Help & quick tour and Sign out); Trends' recap is a small chip; “Hold a bar to read it” disappears once you've used it; the big Add food button and help text in the Food log are gone (use +).
- **Redeploy `Code.gs` and run `setup` once** (new columns `foods.icon` and `reminders.by`; new actions `remindList`, `remindSave`).

## 0.11.0 — 4 Dec 2026
- **Calorie card face.** The arc is now the card's mouth and two eyes sit beside the status pill. It smiles when you're on track, goes flat when you're a bit behind, frowns when you're running low *for the time of day*, and wobbles when you go over (a coral second lap shows the extra). The pace is judged against when *you* usually log food (learned from the last 14 days; standard meal times until then), so late eaters aren't flagged. Happy closed eyes when you're almost there, sparkles for “Nailed it”, sleepy before your first meal. Short tips only when they help, always kind. Past days show how the day ended. Turn it off in Appearance (with live samples).
- **Badges.** 50 badges with 145 levels (Bronze → Silver → Gold, and a purple Legend tier on a few): streaks, meals, protein, fiber, calories close to budget, water, steps, sleep, calm days, weigh-ins, the meal plan, scanning, photos and labels; **Special days** (Noche Buena, Bagong Taon, your birthday, Anibersaryo); **Secret** badges; **Together** badges for both profiles (opt-in, only counts are shared). Your history counts: the first open shows what you've already earned. A full-screen celebration when you earn one (or a quiet banner, if you turn celebrations off), a badge count in the Today header, a Badges card and “Almost there” on Me, a cabinet with details and tiers. Badges are never taken away, and none rewards eating less or losing weight fast. New Sheet tab `badges`.
- **Today:** tighter header with the badge count; the date strip's dots show each day's final mood (green on track, amber low, pink a little over, rose over); **Next up** (the next meal, about how much is left for it, protein to go, and one-tap Log again chips); an afternoon **fiber nudge** when fiber is under half the target; **Worth knowing** (2–3 patterns from your last 30 days: weekends, sleep after active days, protein by meal, fiber, late eating, stress after short nights); tiles that never had data fold into one “Not set up yet” row; **layout presets** (Food focus, Fitness, Everything) in Edit layout.
- **Edit layout: dragging follows your finger.** The tile lifts and moves with your finger, a dashed slot shows where it will land, and the other tiles slide out of the way. The page scrolls when you drag near the top or bottom.
- **Food log:** one compact summary (calories and the four macros) replaces the calorie card and macro tiles, so the meals start higher; each meal shows when it was logged; empty meals offer **Same as yesterday** and your usual foods; “Copy everything from the day before” moved to the bottom.
- **Weekly recap** every Monday (Monday–Wednesday, once): days on track as faces, averages compared with the week before, badges earned, best day and one suggestion. Also from Trends → Last week's recap.
- **Search:** foods you log often come first, and “Usual for {meal}” lists them at the top of the library.
- **Smart meal reminders:** a Meals reminder can be tied to a meal and stay quiet on days it's already logged (web push and the Android app's alarms). “Use my usual time” suggests your usual time + 1 hour.
- **Sleep Score review:** Continuity now uses sleep efficiency (share of the night asleep: full points at ≤ 6 % awake, 0 at 20 %) instead of raw awake minutes, so long nights aren't punished for the same brief wakes; REM's full-points range is 18–27 % (wearables differ).
- **Stress Score review:** the daytime part compares with your **calm awake heart rate** (how low you usually sit while relaxed and awake) instead of resting heart rate, which is measured lying still and made ordinary sitting read as stress (+6 bpm = 25 … +24 = 100). Exercise without steps (cycling, gym) and the recovery right after it count as activity; blocks with a single heart-rate reading are left out. New column `stress_daily.still_hr`. Recent days are re-scored on the next sync.
- **Safety:** if `setup` hasn't run after a column change, the Sheet refuses those rows instead of writing them into the wrong columns.
- **Redeploy `Code.gs` and run `setup` once.**

## 0.10.3 — 3 Dec 2026
- **Meal plan: plan ahead.** Future days (up to 60) can be chosen in the week strip and the calendar; the food log stays on today. Items on a future day are ticked off on the day.
- **Fiber on every logged food** in the Log ("Fib", next to P, C and F).
- **Sleep stages for any night.** The Sleep stages card (Deep, REM, Light/Core, Awake) has ‹ › and Latest, and follows the night chosen in the Sleep Score card (and the 7-day chart).
- **Stress “Through the day”:** tap or hold a block to see its time, level and what it means.
- **Quick tour** for new profiles (7 short steps: Calories card, + button, Log & meal plan, Trends, Me). Skip any time; replay from Me → Take the quick tour. Profiles that already have food logged don't see it automatically.
- **Bold & dark colours:** 12 more app colours (52) and 10 more calorie arcs (38): Navy, Carbon, Steel, Cobalt, Denim, Deep sea, Forest night, Olive, Volt, Copper, Bronze, Crimson.
- **Calories card:** sinigang bowl illustration.
- **One Eufy scale, two people.** Eufy only sends the main user's weigh-ins to Apple Health / Google Fit. Others can now add theirs in Watch & health → Smart scale: **Read a Eufy screenshot** (read by the same free Gemini key as meal photos; check the numbers, then save) or **Type it in**. Saved as a weigh-in plus body fat, muscle, body water, visceral fat, bone and lean mass; BMI from your height.
- **Android install ("problem parsing the package"):** the build now checks the APK before publishing, replaces the file in place instead of deleting the release first, shows version, size and checksum on the release page, and stamps a real version number into the app.
- **Redeploy `Code.gs`** (new `scaleRead` action; no `setup` needed).

## 0.10.2 — 3 Dec 2026
- **Sleep Score regularity fixed for nights stretched by a nap.** Bed and wake times now come from the night's main sleep block (periods less than 2 h apart are joined; the block with the most sleep is kept), in the backend (Shortcut) and the Apple Health import, like the Android app already did. A nap still counts towards time asleep.
- Nights whose saved bed → wake window is more than 3 h longer than the sleep itself (saved by older versions) are left out of Regularity, with a note, instead of scoring 0 — and they no longer skew "your usual".
- The Regularity line shows clock times: "Middle of the night 3:12 am · usual 3:05 am (7 min off)".
- **Earlier nights and days:** the Sleep Score and Stress cards have ‹ › to step back (and Latest to return), and tapping a bar in the 30-night / 30-day chart shows that night or day with its full breakdown.
- **Trends → Weight is a line chart** (a dot per weigh-in plus the trend line), like Weight details.
- **Redeploy `Code.gs`** (no `setup` needed). The Shortcut's next run repairs the last 7 nights; importing Apple Health history again repairs older ones.

## 0.10.1 — 3 Dec 2026
- **Fixed: Trends tiles squeezed into one narrow column.** A style name added for the Me redesign clashed with the Trends grid.
- **Trends opens with the section tabs** (Overview · Weight · Body · Steps · Sleep · Stress), so Steps, Sleep and the rest are one tap away.
- **Meal plan: exact amounts.** Tap a planned item → Planned amount: type it or use − / +, in grams or the food's own unit (cups, pieces); calories update. When adding, tap a food to set the amount first. "I ate a different amount" takes any exact amount too.
- **Logging streak on the Calories card**, above the silog plate. Its picture shows how it's going: on fire (7+ days), keep going (1–6), kept with a skip (one missed day forgiven per 7 days logged), or start a streak. Tap it for the last 14 days.
- **Heart rate from the Apple Health export → stress scores.** Import Apple Health history has a new "Heart rate → stress scores" option (last 60 days), so an iPhone can fill in past stress days without the installed app. Watch & health has a new card with the steps for iPhone and for Samsung + Garmin.
- When the installed app and the import both give a stress score for a day, the newest is used.
- Fixed: a stray dot at the end of the calorie arc when nothing was eaten yet.
- The Apple Health import test runs again (it imports the built module).
- No backend change since 0.10.0 (if you haven't done 0.10.0's `Code.gs` + `setup` step yet, do that).

## 0.10.0 — 3 Dec 2026
- **Chichay Sleep Score:** one 0–100 score for Apple Watch and Garmin nights, using only data both send. Duration 45 (time asleep vs each person's sleep target in Targets, default 8 h; 0 at 4 h), Continuity 20 (awake after falling asleep: full to 10 min, 0 at 70), Regularity 20 (middle of the night vs the previous 13 nights: full within 15 min, 0 at 90), Sleep stages 15 (deep 13–23 %, REM 20–25 %). Missing parts are shared out; shown parts add up to the score. Sleep screen card with 7- and 30-day averages, 30-night chart and an explanation; score badge on the Today Sleep tile; Hours / Score switch on Trends → Sleep.
- **Chichay Stress Score:** 0–100 from heart rate, resting heart rate, steps and sleep times. 15-minute blocks while still and awake are compared with your usual resting heart rate (+8 bpm = 25 … +32 = 100); daytime 75 %, raised sleeping heart rate 25 %; baseline = your previous 30 days (7 needed). New Stress tab and Today tile. The installed apps now read heart rate and resting heart rate (asked once on the next Sync now). New Sheet tab `stress_daily`.
- **Meal plan:** Log tab → Meal plan. Plan meals from the shared food library, tick what you ate (logged in the food log), Skip what you didn't, change the amount, remove; "Also eaten" lists food that wasn't planned; copy the day before's plan. The Calories card shows the plan (band and marker on the arc, plan line with items eaten and extra calories, "planned" number). New Sheet tab `meal_plan`, `diary.plan_id`.
- **Me redesign:** profile card with goal progress, one Daily targets card, grouped settings rows showing their current value. Appearance has its own screen with a live preview, **40 app colours** grouped by family (20 new) and **28 calorie-arc colours** (16 new).
- **Calories card:** silog plate illustration replaces the apple.
- **App icon:** new "C for Chichay" logo with a yellow heart (web, iPhone, Android, splash screens).
- **Fixed: Trends steps totals and averages** were wrong when a day had two step rows (watch app plus a Shortcut row with only active energy, or a manual entry): the empty row was counted as 0. Each day now uses the row that really has steps (newest sync; manual only if nothing synced). Same rule for sleep, the Steps and Sleep screens, Today tiles and the calorie card's active energy.
- **Fixed: Trends bars disappearing** on long ranges (e.g. Year by day). More than 62 bars are drawn as thin daily columns with a 7-day average line and month labels.
- Data export adds Steps & activity, Sleep, Stress scores and Meal plans.
- **Redeploy `Code.gs` and run `setup` once.**

## 0.9.1 — 3 Dec 2026
- **Body composition trends:** Trends → Body now has Body fat, Lean body mass, BMI and Waist, each as a line with one dot per reading (hold to read). BMI is worked out from every weigh-in and your height. The Body tile shows the body-fat change when there are body-fat readings.

## 0.9.0 — 3 Dec 2026
- **Motion:** pages slide and zoom in by direction (forward, back, tab left/right) with a springy overshoot and blur; cards cascade in; tiles pop in with a tilt and their illustrations float in; the calorie arc draws itself, the number counts up and a shine sweeps the card; macro cards fill and chart bars grow; sheets spring up and slide away; the tab bar's glow glides to the active tab and the + spins and pulses; toasts bounce. All of it is off when the phone's Reduce Motion is on.
- **Smart scale (Eufy A1 and others):** readings come from Apple Health / Health Connect, one row per weigh-in with body fat and lean body mass. Android reads them directly; iPhone via the Shortcut (`weight_samples`, `fat_samples`, `lean_samples`) and the history import. Deleted readings never come back; readings that match a hand-typed weight that day are skipped. New measurement: Lean body mass.
- Scanner: typing a barcode stops the camera, so it can't jump away while you type.
- Redeploy `Code.gs` for the Shortcut scale fields.

## 0.8.4 — 2 Dec 2026
- **Fixed imported body fat readings stuck as "waiting".** Their ids contained an underscore, which the Sheet refuses. The import now uses accepted ids, and rows already waiting with a bad id are renamed automatically on the next sync and upload.
- If the Sheet ever refuses a change, tapping the sync status now says which table and why, instead of only "waiting".

## 0.8.3 — 2 Dec 2026
- **Import Apple Health history** (Me → Watch & health): pick the Health app's `export.zip` (or `export.xml`). It's read on the phone, streaming, and only daily totals are saved: steps, active energy, distance, exercise minutes, sleep (with stages), weight, body fat and waist. Same merge rules as the Shortcut, so totals match the Health app; days already logged by hand keep your own weight/measurements; importing again updates the same days.
- **Photo estimates no longer time out at 25 s.** "Couldn't reach your Sheet: Fetch is aborted" meant the app stopped waiting while Gemini was still working. It now waits up to 2 minutes, explains a timeout in plain words, and sends a slightly smaller photo (896 px).

## 0.8.2 — 2 Dec 2026
- **Steps now match the Health app** (Dec 1: 1,888 vs 1,885). Each source is ranked (Watch, iPhones, other apps); a lower-ranked record that overlaps a higher-ranked one is dropped whole. Records that cross midnight are split between the days. The oldest, partly covered day in "last N days" is skipped.
- Shortcuts' Group By Day totals were tested and still double count, so the recipe uses ungrouped records.
- The `summary` reply shows the saved total, the Watch/other split, alternative totals and the raw total per source; for sleep it lists the values and sources received.
- Setup guide: "Allow Sharing Large Amounts of Data" is needed for the Shortcut to send the records.

## 0.8.1 — 2 Dec 2026
- **Steps and sleep rebuilt from raw Health records.** The Shortcut can send `steps_samples` and `sleep_samples` (one `start|end|value|source` line per record). The backend counts Watch steps in full, adds iPhone steps only for time the Watch didn't cover, ignores In Bed/Awake, prefers Watch sleep, merges overlaps, and files each night under the wake-up day.
- **Dates come from the records**, not the Apps Script project's time zone, which could file a morning run under the previous day.
- **Past days are repaired**: every day in the records (e.g. the last 7 nights) is rewritten, keeping other values such as active energy.
- The reply includes a `summary` per day so the Shortcut can show what was saved.

## 0.8.0 — 2 Dec 2026 (redesign)
- **Typing numbers works everywhere.** Targets can now be typed (tap the value), not only stepped with − / +. Every number box uses the decimal keypad and accepts "1,850", "1.5" or "1,5"; a water target typed as "2.5" means 2.5 L.
- **Today redesign:** calorie card in your app colour with a glossy apple and a curved gauge; macro cards with small food illustrations; colourful illustrated tiles.
- **Edit layout:** drag tiles to reorder, resize (Small 1×1, Wide 2×1 with a 7-day chart, Large 2×2 with chart and details), remove, and add from a gallery of 15 tiles (new: body water, muscle mass, visceral fat, exercise minutes, active energy, distance, BMI, logging streak). Tiles show only real readings.
- **Charts:** touch and hold (or hover with a mouse) any bar or line chart to read the value, date and % of target; slide to move between days.
- **+ sheet redesign:** meal bar always visible, search first, one row for Scan / Snap / Label / Quick / Recipe, Recent and Favourites, and Water / Weight / Waist.
- **Log, Trends and Me redesigned.** Trends uses six metric tiles (Food, Steps, Sleep, Weight, Water, Body) and adds a waist view; Me has a profile card, target chips, a settings grid and appearance controls.
- **20 app colours** (13 new), plus calorie card styles (Match app colour, Midnight, Peach) and 12 calorie arc colours.
- **Sleep/steps double counting:** the Shortcut recipe now filters by Apple Watch; the backend merges overlapping sleep periods sent as `sleep_spans`, uses deep + REM + core when stages are sent, and refuses sleep totals over 20 hours. Redeploy `Code.gs` for this and for syncing the new appearance settings.

## 0.7.1 — 2 Dec 2026
- **Renamed to Chichay**: the Home Screen name, the app title, the setup screen (now with the app icon), the Android app name, calendar exports and the privacy page. Internal IDs are unchanged, so backups and Android updates keep working.
- **Fixed "Send a test" doing nothing.** Apps Script called the Worker while still holding its lock, and the Worker's immediate call back had to wait for that same lock. The test is now queued inside the lock and the Worker is called after it's released. The test harness's lock now behaves like the real one, and a new test covers this.
- **The test result says what happened**: sent to N phones; no phone signed up; the push service refused (with Apple's reason, e.g. mismatched keys); a missing or wrong Worker setting; a `PUSH_SECRET` mismatch; or Apps Script can't reach the Worker.
- The Worker checks its own settings first and passes Apple's reply back.

## 0.7.0 — 2 Dec 2026 (Phase 6)
- **Barcode scanning** (+ → Scan barcode):
  - Live camera, with the app's own EAN-13/UPC-A/EAN-8 reader (iPhone Safari has none built in); Android uses its built-in reader when there is one.
  - Looks in the shared library first, then Open Food Facts, through your Apps Script if the direct lookup fails.
  - Unknown codes go to Nutrition label with the barcode attached, so the next scan finds the food.
  - You can also type the number.
- **Photo estimates** (+ → Snap a meal):
  - Gemini free tier, through Apps Script; the key never reaches the phone.
  - Consent screen first, and a confirm step for every photo. The photo is shrunk to 1024 px on the phone and not stored.
  - Review step: tick items, edit grams, and use your library's values when a food matches.
  - Saved as "AI estimate". Clear messages for no key, quota used up or a blocked photo.
- **Reminder alerts:**
  - Calendar file (.ics) with repeating events and alerts.
  - Web Push for the iPhone Home Screen app, sent by a free Cloudflare Worker (`worker/worker.js`) with RFC 8291 encryption and VAPID. Keys come from `push-setup.html`, made in your own browser.
  - On-phone alarms in the Android app (Capacitor Local Notifications). The camera and notification permissions were added to the Android app.
- **Fix:** the scanner now reads the library at the moment it finds a code, so a pack added a moment earlier is recognised.

## 0.6.2 — 1 Dec 2026
- **Fixed the page wiggling sideways on iPhone.** Several text boxes had tiny 13 px text, because a style rule was written in a form browsers ignore. iPhone zooms in on small text boxes when you tap them, and the page then drifted sideways. Every text box is now 16 px or larger, and the app never scrolls sideways. Checked on every screen at 375, 393 and 430 px wide.
- Buttons, chips and tabs now use the sizes they were designed with (they had fallen back to the browser default).
- Backend: Shortcut numbers can include units, thousands separators, lists or line breaks. A rejected value is shown back in the reply.

## 0.6.1 — 1 Dec 2026
- The web app reloads itself once when a new version has downloaded, so new screens show without closing it twice. It also checks for updates each time it comes back to the front.
- A version number shows at the bottom of **Me**.
- The web app's watch-data help now leads with the iPhone Shortcut; the iPhone app build is optional.

## 0.6.0 — 1 Dec 2026 (Phase 5: watch data)
- **Installed apps** for iPhone and Android, built from the same app on GitHub Actions (Capacitor 8 + Cap-go Health plugin). Both are free on a public repo.
  - **Android** reads Health Connect, which Garmin Connect writes to. It's signed with a key kept encrypted in the repo (one password secret), so new builds install as updates.
  - **iPhone** reads Apple Health (Apple Watch). The IPA carries the HealthKit entitlement for iPASide.
- **Watch sync:**
  - It reads steps, distance, active calories (plus exercise minutes on iPhone) per day, and sleep with deep, REM, light and awake stages.
  - Sleep is grouped by wake-up day, using one source per night, so Garmin and Samsung records are never added together.
  - Each day is one stable row, updated in place.
  - The app reads Health on open and every 10 minutes in use.
- **Me → Watch and health data:** connect, sync now, re-read 60 days, open Health Connect settings, and setup help.
- **Shortcut backup for iPhone:**
  - A code that can only add steps and sleep, made in the app.
  - The backend `ingest` action replaces the day on each run.
- **New gradient app icon**, a splash screen, and a privacy page (required by Health Connect).
- The web app is now published by a GitHub Pages workflow from `app/public`.

## 0.5.0 — 1 Dec 2026
**Fixes from iPhone testing**
- **Couldn't save a weight:** pop-up panels (Record weight and the others) could sit *under* the bottom menu on iPhone, hiding the Save button. Panels now open above everything. A test checks that Save is the top element.
- **Targets on Trends didn't match the ones you set:** days before your first saved targets used the app defaults, so 7- and 30-day views mixed defaults with your numbers. Those days now use your first set of targets. The chart also shows the target value it's drawing.
- **"Offline" pill:** the app no longer trusts the phone's "offline" flag. It tries to reach your Sheet and only says Offline if that really fails. Tapping the pill now says what's going on.
- New rows are written to the Sheet as plain text where needed, so Sheets never turns dates or times into other types after the first 1,000 rows.

**New**
- **Shared food library:** both profiles see and can edit the same foods and recipes. **Favourites are per person.** Everything else stays private.
- **Online food search** in the library: "Search online for …" looks up **Open Food Facts** (packaged products, no key) and **USDA FoodData Central** (generic foods, free key kept in Apps Script). Tap a result to preview it per 100 g, then add it to the library and log it. Missing values stay unknown.
- One-time full refresh on each phone so foods the other profile added earlier appear.

## 0.4.0 — 1 Dec 2026 (Phase 3–4 + redesign v3)
**Design**
- New look, deliberately unlike MyFitnessPal:
  - warm neutral background, Inter Display numbers
  - a gradient **calories hero card**
  - **macro tiles** that fill from the bottom
  - a compact card grid for steps, sleep, water and weight
  - meals as four tiles
- Floating bottom menu: **Today · Log · + · Trends · Me**.
- **7 gradient themes** (Aurora, Sunset, Lagoon, Citrus, Forest, Berry, Mono) plus **Light / Auto / Dark**. Old accent choices are mapped automatically.
- **Profile picture:** take a photo or choose one (cropped and shrunk on the phone), or pick a gradient style with an initial or icon.
- No sideways-scrolling chip rows anywhere: chips wrap, and the Library / Photo / Barcode row became the **2×2 log sheet**.
- The date-range chips became a **period bar**:
  - ‹ › arrows step back and forward one window.
  - Tapping the middle opens a picker with Day, 7 / 14 / 30 days, 3 / 6 months, Year, All, Custom range and "Group by" (day, week or month).
- The Today screen has a 7-day strip with a dot per day (on target, under or over) and a calendar button.

**New features**
- **Nutrition label entry:**
  - Type the values from the pack, per serving or per 100 g.
  - Choose servings or grams eaten, with "1 serving / half pack / whole pack" shortcuts.
  - Live totals; optionally save the food to your library.
  - Saturated fat is now stored.
- **Quick add:** energy, with optional macros, and no food item.
- The log sheet shows recent foods; tap + to log one again.

**Backend**
- New columns: `profiles.avatar` (validated: gradient style or a small JPEG/PNG/WebP image, ≤45,000 chars) and `foods.satfat`. Run `setup()` once after updating; it moves existing values into the new column layout (tested).

**Fixes**
- The recipe ingredient name now has its own row, so long names are readable.
- The status pill shows Saved / Syncing / Offline / Retry and tapping it syncs now.

## 0.3.0 — Phase 3–4 core
- Offline-first app, Apps Script + Sheets backend, profiles and PINs, diary, foods, recipes, targets, weight, body, water, reminders list, analytics, units, export and backup.
