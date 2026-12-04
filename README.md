# Chichay — v0.11.0, 4 Dec 2026

A personal health and nutrition tracker for two profiles. It runs as a web app (PWA) and as installed apps: an iPhone app that reads Apple Health (Apple Watch) and an Android app that reads Health Connect (Garmin). The data lives in **your own Google Sheet**, reached through **your own Apps Script** backend. Everything here is free to run: no paid services, no API keys in the app.

```
app/public/   ← the app itself (published to GitHub Pages by a workflow)
native/       ← iPhone + Android app shells (built on GitHub Actions, free on a public repo)
.github/      ← the three build workflows: web app, Android app, iPhone app
worker/       ← worker.js: the free Cloudflare Worker that sends reminder notifications
backend/      ← Code.gs + appsscript.json (paste into Apps Script)
app/src/      ← TypeScript source (only needed if you change the code)
tests/        ← unit, backend and end-to-end tests
tools/        ← build script, local dev server, Apps Script mock
```

---

## Updating to v0.12.2
1. **Web app:** upload the new `app/public` and commit. Open the app, then close it fully and open it again (Me shows 0.12.2 at the bottom).
2. **Installed apps:** commit the whole project, then install the new Android / iPhone build. Apps installed before this don't have the new colours' styles. No backend change.

## Updating to v0.12.0
1. **Backend (required, with `setup`):** paste the new `backend/Code.gs` into Apps Script and save. Choose **`setup`** and click **Run** once: it adds two columns (`foods.icon`, `reminders.by`), keeping your data. Then **Deploy → Manage deployments → Edit → Version: New version → Deploy** (same `/exec` link).
   - Until `setup` has run, chosen food icons and reminders stay on the phone (sync shows them waiting) instead of landing in the wrong columns. Reminders for someone else need the new backend: they're sent straight to it.
2. **Web app:** upload the new `app/public` and commit. **Installed apps:** commit the whole project (the Android release shows 0.12.0).
3. Saved app colours that were removed as near-duplicates switch to the closest remaining colour automatically.

## Updating to v0.11.0
1. **Backend (required, with `setup`):** paste the new `backend/Code.gs` into Apps Script and save. Choose **`setup`** and click **Run** once: it adds the new `badges` tab and new columns (`profiles.prefs`, `reminders.meal` and `reminders.smart`, `stress_daily.still_hr`), keeping all your data in the right columns. Then **Deploy → Manage deployments → Edit → Version: New version → Deploy**.
   - Until `setup` has run, the Sheet refuses changes to the tabs that gained columns (sync shows them as waiting, with "run_setup"), instead of writing values into the wrong columns. Nothing is lost: they upload after `setup`.
2. **Web app:** upload the new `app/public` and commit. **Installed apps:** commit the whole project (the Android and iPhone apps rebuild; the Android release shows 0.11.0).
3. On each phone, open the app: the first time, a badges summary shows what you've already earned from your history.
4. **Shared badges (optional):** each of you opens Me → Badges → turn on **Shared badges**. Both must turn it on. Only counts are shared.
5. **Stress scores** for the last 30 days are worked out again on the next **Sync now** (installed apps) with the improved method. Older imported days keep their old score until you import Apple Health history again.

## Updating to v0.10.3
1. Paste the new `backend/Code.gs` into Apps Script, save, **Deploy → Manage deployments → Edit → New version** (no `setup`). Screenshot reading for a shared scale uses the Gemini key from Phase 6 step 2; without it, "Type it in" still works.
2. Upload the new `app/public` and commit the whole project (the Android and iPhone apps rebuild).
3. **Samsung:** delete any old `health-app.apk` from Downloads, open the "Android app 0.10.3" release page, download `health-app.apk` and open it from the Files app. The page shows the file size: if the downloaded file is smaller, download it again.
4. **Shared Eufy scale (second person):** the scale owner opens the Eufy app, shows the other person's latest result, takes a screenshot and sends it. The second person: Chichay → Me → Watch & health → Smart scale → **Read a Eufy screenshot** → pick it → check the numbers → Save weigh-in.

## Updating to v0.10.2
- Paste the new `backend/Code.gs` into Apps Script, save, then **Deploy → Manage deployments → Edit → New version** (no `setup` needed this time). Upload the new `app/public`, and commit the project for the installed apps.
- Older nights whose bed/wake times were stretched by a nap are left out of Regularity until they're re-sent: the Shortcut repairs the last 7 nights on its next run; importing Apple Health history again repairs older ones.

## Updating to v0.10.1
- **From 0.10.0:** upload the new `app/public` (web app) and commit the project (installed apps). No backend change.
- **From 0.9.x:** follow the 0.10.0 steps below first (the backend step is required).
- **Past heart rate on iPhone:** Health app → your picture → Export All Health Data → save `export.zip` to Files. In Chichay: Me → Watch & health → Import Apple Health history → pick the file, keep **Heart rate → stress scores** ticked → Import. Up to 60 past days; the first 7 build your baseline.

## Updating to v0.10.0 (from 0.9.x)
1. **Backend (required):** paste the new `backend/Code.gs` into Apps Script and save. Run **`setup`** once: it adds two new tabs (`stress_daily`, `meal_plan`) and a `plan_id` column on `diary`, keeping all your data. Then **Deploy → Manage deployments → Edit → Version: New version → Deploy**. The `/exec` link stays the same. Until this is done, meal plans and stress scores stay on the phone and the sync status says "waiting".
2. **Web app:** upload the new contents of `app/public` over the old files in your GitHub repo and commit (the Pages workflow publishes it). The new app icon is included.
3. **Installed apps (iPhone / Android):** commit the whole project (including `native/` and `native/assets/`) so the GitHub workflows build new apps with the new icon and the heart-rate permission. Install them as before.
4. **Heart rate for the stress score:** on each phone, open the installed app → **Me → Watch & health → Sync now**. The phone asks once for heart-rate access; allow it. The stress score appears after 7 days of heart-rate data (it first learns your usual resting heart rate).
5. **Phones:** close the app fully and open it again. Repeat once if it still shows 0.9.1 (Me shows the version at the bottom).

See `HANDOFF.md` for how the new features work inside the code.

---

## Setup (about 20 minutes, one time)

### 1. Backend: Google Sheet + Apps Script
1. Go to sheets.google.com and create a blank spreadsheet. Name it something like **Health App Data**.
2. Open **Extensions → Apps Script**.
3. In the editor, replace everything in `Code.gs` with the contents of `backend/Code.gs`.
4. Click the gear (**Project Settings**) and tick **Show "appsscript.json" manifest file in editor**. Go back to the editor and replace that file's contents with `backend/appsscript.json`. This sets the time zone to Asia/Manila.
5. Choose the function **`setup`** in the toolbar and click **Run**. Approve the permission prompt. It is your own script, and Google warns about every script that isn't published.
   - Open **Execution log** and copy the **setup code**, for example `7F3A9C21`. You'll need it once per profile.
   - This creates the tabs (profiles, foods, diary, weights…) and the hidden `_auth`, `_sessions` and `_log` tabs. Don't edit those by hand.
6. Choose **`installBackupTrigger`** and click **Run**. This turns on a nightly copy of the Sheet to your Drive; the last 14 copies are kept.
7. Click **Deploy → New deployment → type: Web app**:
   - *Execute as:* **Me**
   - *Who has access:* **Anyone**. The app still needs a profile PIN for every request; "Anyone" only lets the phone reach the script without a Google sign-in.
   - Click **Deploy** and copy the **Web app URL**, which ends in `/exec`.

> **Updating the backend later:** paste the new `Code.gs`, then use **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. This keeps the same `/exec` URL. If a release adds columns, as this one does (`avatar`, `satfat`), run **`setup`** once more; your data is kept.

### 1b. Optional: switch on USDA food search (free, 5 minutes)
Open Food Facts (packaged products) works with no setup. USDA FoodData Central covers generic foods like rice, chicken, eggs and fruit. It needs a **free** key:
1. Go to **api.data.gov/signup**, enter your name and email, and copy the key it emails you. There's no card and no cost; the limit is 1,000 searches an hour.
2. In Apps Script, open **Project Settings** (gear icon), go to **Script Properties**, choose **Add script property**, set the name to `FDC_API_KEY` and paste the key as the value. Click **Save**.

The key stays inside your Apps Script and is never sent to the phones. Until it's added, the app shows "USDA search isn't switched on yet".

### 2. Host the app (GitHub Pages, free)
The repo holds the **whole project** (this folder), and GitHub builds everything from it. See **Phase 5 setup** below for the exact steps. In short: push the project, then set **Settings → Pages → Source: GitHub Actions**. Your *data* is never in the repo, only the app code.

### 3. Install on the phones
- **iPhone (Safari):** open the URL → **Share → Add to Home Screen**.
- **Samsung S24 Ultra (Chrome):** open the URL → **⋮ → Add to Home screen → Install**.

### 4. First run on each phone
1. Paste the `/exec` URL and tap **Connect**.
2. Tap **New profile**, enter the name, a 4–8 digit PIN and the setup code.
3. On the second phone, connect with the same URL and create the second profile. A phone that has already signed in stays signed in for 180 days.
4. Under **Me**, fill in date of birth, sex and height, log a weight, then open **Targets → Use all recommended**.

---

## Phase 6 setup: barcode, photo estimates, reminders (v0.7.0)

Copy the new files into your GitHub Desktop folder, then commit and push, as before. The web app and the Android app rebuild on their own. Then do these steps. Only step 1 is required; steps 2 and 3 switch on optional features, and you can do them any time.

### 1. Update the backend (required)
1. Paste the new `backend/Code.gs` into Apps Script and save.
2. Run **`setup`** once. It adds the hidden `_push` tab and keeps your data. Approve the permission prompt if one appears.
3. Go to **Deploy → Manage deployments → Edit → Version: New version → Deploy**.

**Barcode scanning needs nothing else.** Open the **+** button and tap **Scan barcode**, then allow the camera. The app checks your shared library first, then Open Food Facts. If the product isn't listed there, enter it from the label once; it's saved with its barcode, so the next scan (by either of you) finds it.

### 2. Photo estimates: a free Gemini key (5 minutes)
1. Go to **aistudio.google.com**, sign in with your Google account, and choose **Get API key → Create API key**. It's free, with no card. Copy the key.
2. In Apps Script, go to **Project Settings → Script Properties → Add script property**. Set the name to `GEMINI_API_KEY` and paste the key as the value. Click **Save**.
3. In the app, open **+ → Snap a meal**. The first time, it explains what happens to the photo; tap **I understand**.

Things to know:
- **On the free tier, Google may use what you send to improve its products.** The app asks before every photo, and doesn't keep the photo itself.
- Free requests are limited per day. When they run out, the app says so and offers to log by hand.
- The app uses `gemini-3.5-flash` and falls back to `gemini-2.5-flash`, then `gemini-3.1-flash-lite`. To force one model, add a script property `GEMINI_MODEL`.

### 3. Reminder notifications (optional; the calendar option works without this)
**Android app (Samsung):** no setup needed. Go to **Me → Reminders → Turn on alerts on this phone**. The alerts ring even offline. Also set **Settings → Apps → Chichay → Battery → Unrestricted**, or Samsung may delay them.

**iPhone web app:** a free Cloudflare Worker sends the notifications.
1. **Make keys:** on your PC, open `https://<your-username>.github.io/<repo>/push-setup.html` and click **Make keys**. Keep that tab open.
2. **Apps Script → Project Settings → Script Properties:** add `VAPID_PUBLIC` and `PUSH_SECRET`, copied from that page.
3. **Cloudflare** (the same account you use for Dayframe):
   - Go to **Workers & Pages → Create → Create Worker**. Name it `health-reminders` and click **Deploy**.
   - Click **Edit code**, replace everything with `worker/worker.js` from this project, and click **Deploy**.
   - Under **Settings → Variables and Secrets**, add four variables:

     | Name | Value | Type |
     |---|---|---|
     | `APPS_SCRIPT_URL` | your `/exec` address | Text |
     | `VAPID_SUBJECT` | `mailto:` followed by your email | Text |
     | `PUSH_SECRET` | from the keys page | Secret |
     | `VAPID_PRIVATE_JWK` | from the keys page | Secret |

   - Under **Settings → Trigger Events → Add → Cron Triggers**, enter `*/5 * * * *` (every 5 minutes).
   - Copy the Worker's address (it looks like `https://health-reminders.<something>.workers.dev`).
4. **Apps Script → Script Properties:** add `WORKER_URL` with that address. This makes **Send a test** arrive straight away.
5. **On the iPhone:** open the Home Screen app, then go to **Me → Reminders → Turn on notifications → Allow**, and tap **Send a test**. The app shows what happened:
   - "Test sent" means the notification left. If it doesn't appear, check iPhone **Settings → Notifications → Chichay**.
   - Otherwise it says which setting to fix: a missing Worker setting, a different `PUSH_SECRET`, or mismatched keys.

Notifications arrive within about 5 minutes of the reminder time, as long as the phone has internet. The Cloudflare free plan covers this many times over.

**Calendar (either phone):** go to **Me → Reminders → Add reminders to Calendar** and choose Calendar. The events repeat on the same days, with an alert at the reminder time. This is the most dependable option for medication. After changing reminders, delete the old events and add them again.

---

## Phase 5 setup: watch data (v0.6.0)

Watch data only comes into the **installed** apps. The web version (PWA) still works and shows the steps and sleep once they've synced to your Sheet.

| Who | Watch → phone | Read by | Installed with |
|---|---|---|---|
| You | Apple Watch → Apple Health | iPhone app (`HealthApp.ipa`) | iPASide on your Windows PC, as with Dayframe |
| Second profile | Garmin → Garmin Connect → Health Connect | Android app (`health-app.apk`) | Directly on the Samsung |

### A0. Update the backend
Paste the new `backend/Code.gs` into Apps Script, save, then go to **Deploy → Manage deployments → Edit → Version: New version → Deploy**. This adds the Shortcut code. There are no new columns this time, so you don't need to run `setup`.

### A. Put the whole project in your GitHub repo (once)
The repo now holds this whole folder, not just `app/public`. The easiest tool is **GitHub Desktop** (free, Windows):
1. Install GitHub Desktop and sign in. Choose **File → Clone repository**, pick your repo and a folder.
2. **Before pushing anything**, in the repo on github.com go to **Settings → Secrets and variables → Actions → New repository secret**. Name it `ANDROID_KEY_PASSWORD` and set the value to a long password you make up. **Save it in your password manager.** It protects the Android signing key: with it, each new APK installs as an update; lose it and the next APK must replace the app.
3. In the cloned folder, delete the old files (`index.html`, `css`, `js`, `icons`… everything **except** the hidden `.git` folder).
4. Unzip `health-app-v0.6.0.zip` and copy everything **inside** its `healthapp` folder into the cloned folder. You should see `app`, `backend`, `native`, `tests`, `tools`, `.github`, `README.md`…
5. In GitHub Desktop, type a summary (for example "v0.6.0"), click **Commit to main**, then **Push origin**.
6. On github.com: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The web app address stays the same.
7. Open the **Actions** tab. Three workflows run: *Web app (GitHub Pages)* (about 1 min), *Android app* (about 8 min), *iPhone app* (about 15 min). A green tick means done. If one fails, open it and send me the red step's last lines.

Each later update is the same: copy the new files in, commit and push. The apps rebuild by themselves. The web app keeps working throughout.

### B. Samsung + Garmin (Android app)
1. In **Garmin Connect**, turn on **Health Connect** sharing (in its settings, under connected apps). Allow at least Steps, Distance, Calories and Sleep.
2. On the Samsung, open `https://github.com/<your-username>/<repo>/releases/tag/android-latest` and tap **health-app.apk**. If asked, allow your browser to "install unknown apps".
3. Open **Chichay**, paste your `/exec` address, and sign in to the profile with its usual PIN.
4. Go to **Me → Watch and health data → Connect**, allow everything Health Connect shows, then **Sync now**.
5. In **Health Connect → Data and access → Steps → Data sources and priority**, move **Garmin Connect to the top**. Do the same for **Sleep**. This makes the phone's own step counter stop competing with the watch. For sleep, the app already prefers Garmin.
6. The app reads Health Connect when it opens, and again after 10 minutes in use. To update later, open the same release page and install again; you stay signed in.

### C. iPhone + Apple Watch (iPhone app): **the Phase 5 check**
1. On your PC, open `https://github.com/<your-username>/<repo>/releases/tag/ios-latest` and download **HealthApp.ipa**.
2. Install it with **iPASide** using your Apple ID, as you did for Dayframe. On the iPhone, trust it under **Settings → General → VPN & Device Management**. Turn on **Developer Mode** if iOS asks (**Settings → Privacy & Security**).
3. Open **Chichay**, connect with your `/exec` address and sign in.
4. Go to **Me → Watch and health data**:
   - **If it says "Apple Health · Not connected yet"**, tap **Connect**, turn on all categories, then **Sync now**. ✅ The native route works. Re-install with iPASide every 7 days, before the free signing expires; your data is in the Sheet either way.
   - **If it says "not available", or Connect fails with a message about a missing HealthKit entitlement**, iPASide didn't keep Apple Health access when it signed with your free Apple ID. Use the Shortcut backup below and send me the exact message.

### D. iPhone backup: Shortcut (only if C fails, or while the app's 7 days have lapsed)
Get a code first: in the web app or iPhone app, go to **Me → Watch and health data → Create a Shortcut code**. Copy the **address** and the **code**. The code can only add steps and sleep for that profile; it can't read anything.

In the **Shortcuts** app, tap **+** and add these actions in order:
> **Recommended (v0.8.1): send raw records.** Summing in the Shortcut double-counts records that the iPhone and the Watch both wrote, and a Shortcut that sends no `date` is filed under the Apps Script project's time zone. Instead, send the records and let the backend rebuild each day:
> 0. iPhone Settings → Apps → Shortcuts → Advanced → **Allow Sharing Large Amounts of Data** (otherwise iOS refuses to send a few hundred records).
> 1. **Find Health Samples**: Type **Steps**, Start Date **is in the last 2 days**, Group By **None**, no Source filter. (Grouped totals from Shortcuts still add iPhone + Watch together.)
> 2. **Repeat with Each** → **Text** `[Start Date]|[End Date]|[Value]|[Source]` (Repeat Item details; both dates **ISO 8601** with **Include ISO 8601 Time**) → **Add to Variable** `StepLines`.
> 3. Same for **Sleep**, last **7 days**, into `SleepLines`.
> 4. **Get Contents of URL** (POST, JSON): `action` = ingest, `token`, `steps_samples` = StepLines, `sleep_samples` = SleepLines, `date` = Current Date formatted `yyyy-MM-dd`, plus `active_kcal` etc. as before.
> 5. **Get Dictionary Value** `summary` → **Show Result**.
>
> Steps: every source is ranked (Watch, then iPhones, then other apps); a lower-ranked record that overlaps a higher-ranked one is dropped whole, so phone steps count only when the Watch recorded nothing then (tested: 1,888 vs 1,885 in Health). Add `steps_priority` = `iPhone` if your Health Data Sources list puts the iPhone first. The `summary` shows the totals both ways and the raw total per source. The oldest day in the records is skipped because "last N days" only covers part of it. Sleep: In Bed and Awake are ignored, Watch records win for a night the Watch tracked, overlaps are merged, and the night belongs to the day you woke up. Each listed day is rebuilt, so earlier wrong days are repaired.

**Smart scale (Eufy A1 etc.):** EufyLife → Me → Third-party service → Apple Health (iPhone) / Google Fit via Health Connect (Android). Android: Chichay reads Weight and Body fat from Health Connect itself. iPhone: add to the Shortcut Find Health Samples for **Weight** (Unit kg), **Body Fat Percentage** (Unit %) and optionally **Lean Body Mass** (kg), last 7 days, each as `start|end|value|source` lines, sent as `weight_samples`, `fat_samples`, `lean_samples`. Each weigh-in is its own row (id from its exact time); deleted readings never come back; readings matching a hand-typed weight that day (±0.2 kg / ±0.3 %) are skipped.

**Past data:** Health app → your picture → *Export All Health Data* → *Save to Files*, then in Chichay: Me → Watch & health → *Import Apple Health history* → pick `export.zip`. Optional "Import from" date. Nothing but the daily totals leaves the phone.

Older single-number method:

1. **Find Health Samples**: Type **Steps**, Start Date **is today**, **Source is** *your Apple Watch*, **Group By: Day**. Without the Source filter, steps recorded by both the iPhone and the Watch can be added together (seen in testing: 4,056 in the app vs 2,619 in Health). If you sometimes leave the Watch off, remove the Source filter on those days.
2. **Get Details of Health Samples**: **Value**. Then **Set Variable** `steps`.
3. Repeat 1–2 for **Active Energy** → variable `kcal`.
4. **Get Contents of URL**:
   - URL: the **address**
   - Method: **POST**
   - Request Body: **JSON**
   - Fields: `action` = `ingest`, `token` = the **code**, `steps` = variable `steps`, `active_kcal` = variable `kcal`
5. Optional, for sleep: **Find Health Samples** of type **Sleep**, Start Date **in the last 1 day**, **Source is** *your Apple Watch*, Value **is not In Bed** and **is not Awake**. Then **Get Details: Duration**, **Calculate Statistics: Sum**, **Calculate** ÷ 60, and send it as `asleep_min`. Safer alternative: **Repeat with Each** sample → **Text** `[Start Date]/[End Date]` (ISO 8601 format) → **Add to Variable**, then send the combined text as `sleep_spans`; the backend merges overlapping periods so nothing is counted twice. Totals over 20 hours are refused.

Then go to **Automation → + → App → Health (or any app you open daily) → Is Opened → Run Immediately** and run this Shortcut. iPhone blocks Health reading while locked, so a time-of-day automation only works if the phone happens to be unlocked. Running it again on the same day replaces that day, never adds to it.

---

## Updating from v0.4.0
1. **Backend:** paste the new `backend/Code.gs` into Apps Script and save. Run **`setup`** once: it adds the `favs` column, keeps your data, and asks you to approve one new permission ("connect to an external service"), which the online food search needs. Then go to **Deploy → Manage deployments → Edit → Version: New version → Deploy**. The `/exec` link stays the same.
2. **App:** in your GitHub repo, upload the new contents of `app/public` over the old files and commit.
3. **Phones:** open the app, close it fully (swipe it away), then open it again. If it still shows the old version, repeat once. The app updates its offline copy in the background.

---

## What's in this build

| Area | Status | Notes |
|---|---|---|
| Two private profiles, PIN sign-in, 5-try lockout | ✅ Built, tested | Rows are filtered by profile on the server; the second profile can't read the first profile's data (tested) |
| Works offline, syncs to your Sheet | ✅ Built, tested | Saves on the phone first, then syncs within about 1 s, every 60 s, and when back online. Tested with no duplicates |
| Today screen: calories hero, macro tiles, week strip, cards, meals | ✅ Built, tested | Cards can be reordered and hidden ("Customize cards") |
| Diary, copy day before, edit, duplicate, delete | ✅ Built, tested | |
| **Shared food library** for both profiles; favourites stay per person | ✅ New in 0.5, tested | Diaries, weights, targets, body data and photos stay private to each profile |
| **Online food search**: Open Food Facts (packaged) and USDA (generic) | ✅ New in 0.5 | Shows a preview per 100 g, then adds to the shared library. Tested with sample answers, because this build machine can't reach the internet. USDA needs the free key (step 1b) |
| Portions by g / ml / oz / piece / tbsp / tsp / cup / serving | ✅ Built, tested | |
| **Nutrition label entry** (per serving or per 100 g) | ✅ New, tested | Blank values stay *unknown*, never 0. "Save to my foods" stores it per 100 g with a serving size |
| **Quick add** (energy and macros only) | ✅ New, tested | |
| Recipe calculator (cooked weight as the denominator) | ✅ Built, tested | |
| Targets: manual and recommended (Mifflin-St Jeor), goal weight, healthy range | ✅ Built, tested | Includes steps, water and sleep targets |
| Weight, waist, body composition, BMI/BMR | ✅ Built, tested | |
| Water | ✅ Built, tested | |
| **Period picker** (‹ period › plus a picker sheet, custom range, group by) | ✅ New, tested | Replaces the range chips everywhere |
| **Profile picture** (camera, gallery or gradient style) | ✅ New, tested | Photos are cropped and shrunk on the phone to about 10–20 KB |
| **Gradient themes** (40 since v0.10) and Light / Auto / Dark | ✅ Built, tested | Each profile keeps its own |
| Units (kcal/kJ, kg/lb, cm/in, ml/fl oz, g/oz) | ✅ Built, tested | |
| Reminders list | ✅ Built, tested | Alerts: see "Reminder alerts" |
| Trends (food, steps, sleep, weight, water) and CSV export; JSON backup and restore | ✅ Built, tested | |
| **Garmin → Health Connect → Android app** | ✅ New in 0.6: code tested, **device not tested yet** | Steps, distance, active calories by day; sleep with stages, Garmin preferred over other sources. Tested with a stand-in plugin. The APK is built on GitHub; the first real test is on the Samsung |
| **Apple Watch → Apple Health → iPhone app** | ⚠️ New in 0.6: code tested, **depends on the Phase 5 check** | Same reading code plus exercise minutes. Works if iPASide keeps the HealthKit entitlement on a free Apple ID (step C) |
| **Shortcut backup** for iPhone | ✅ Backend tested | The code can only add steps and sleep. The Shortcut itself is built by hand (step D) and wasn't testable here |
| Steps and sleep screens, Today cards, Trends | ✅ Built, tested | Show synced watch data; manual entry is still there and labelled. Nothing is ever made up |
| **Barcode scanning** | ✅ New in 0.7, tested | Camera → your library → Open Food Facts → or enter from the label (barcode saved). Our own EAN-13/UPC-A/EAN-8 reader runs on iPhone; Android Chrome uses its built-in one. Tested through a fake camera video in Chrome |
| **Photo estimates** (Gemini free tier) | ✅ New in 0.7: tested with sample Gemini answers | Consent before every photo; review and edit grams; items that match your library use your library's numbers; saved as "AI estimate". Needs the free key (Phase 6, step 2) |
| **Chichay Sleep Score** (v0.10) | ✅ New, tested | One score for Apple Watch and Garmin from data both send: Duration 45 (vs each person's sleep target, 8 h by default), Continuity 20, Regularity 20, Sleep stages 15. Bands Excellent 90+, Good 80–89, Fair 60–79, Poor <60. Sleep screen, Today badge, Trends Hours/Score |
| **Chichay Stress Score** (v0.10) | ✅ New: code tested, **device not tested yet** | From heart rate, resting heart rate, steps and sleep times (Garmin doesn't share its own stress score or HRV with Health Connect, Apple has no stress score). Daytime 75% + overnight 25%, compared with your own last 30 days. Needs the installed app (or, on iPhone, the Apple Health export import since v0.10.1) and 7 days of data. Not available through the iPhone Shortcut |
| **Meal plan** (v0.10) | ✅ New, tested | Log tab → Meal plan. Plan from the shared food library, tick what you ate (logged automatically), Skip what you didn't, other amounts, "Also eaten" for unplanned food, copy the day before. Shows on the Calories card |
| **Me redesign + Appearance** (v0.10) | ✅ New, tested | Grouped settings with current values, one Daily targets card; Appearance screen with 52 app colours (by family, incl. Bold & dark) and 38 calorie-arc colours |
| **Shared Eufy scale** (v0.10.3) | ✅ New, tested (screenshot reading tested against a stand-in Gemini reply) | Second person adds weigh-ins from a Eufy screenshot or by typing |
| **Quick tour** (v0.10.3) | ✅ New, tested | Once for new profiles; replay from Me |
| **Reminder alerts** | ✅ New in 0.7 | Calendar file: tested. iPhone web app: Web Push through your Cloudflare Worker (encryption checked against the RFC 8291 example; real delivery needs the step 3 setup). Android app: on-phone alarms (tested with a stand-in plugin) |

## Known limitations
- **Stress score is an estimate from heart rate only.** Coffee, heat, standing for a long time or getting sick also raise heart rate. Whether Garmin passes all-day heart rate (not only workouts) to Health Connect needs checking on the Samsung; if it only passes workouts, Android stress scores will be sparse. General wellness information, not a medical assessment.
- **Sleep stages from watches are approximate**, which is why stages count for only 15 of 100 points.
- **Photo estimates are estimates.** Gemini guesses portion size from a picture. Check the grams, and prefer your library's numbers when the app offers them. On the free tier, Google may use the photos you send.
- **iPhone notifications depend on internet and on Apple's push service.** They usually arrive within 5 minutes, but delivery isn't guaranteed. For medication, use the calendar option.
- If you delete the Home Screen app or clear Safari's website data, turn notifications on again in Reminders.
- The **food library is shared**. Either of you can add or correct a food, and the change shows for both. "Delete all my data" keeps the shared foods, because the other profile may be using them.
- Online data comes from the sources as listed, and coverage of Philippine brands on Open Food Facts is patchy. If something is missing, use **Nutrition label**; it then goes into the shared library for next time.
- Apps Script free quotas are far above two people's daily use. A sync takes about 1–3 s because Apps Script is slow to start.
- A web app can't read Apple Health or Health Connect, so watch data needs the installed apps (or the iPhone Shortcut).
- **Free Apple signing lasts 7 days and allows 3 sideloaded apps per device.** Re-install with iPASide weekly. Nothing is lost when it lapses: the web app and the Sheet keep working, and the next install catches up the last 30 days or more.
- Watch data is read when an installed app is opened (and every 10 minutes while it's open), not in the background. Open the app once a day and it catches up.
- Health Connect normally gives an app the last 30 days from when access was first allowed. Older history needs an extra permission this build doesn't ask for.
- The native builds use Capacitor 8 and Cap-go's Health plugin, fetched on GitHub's build machines. I couldn't compile them here (no internet on my build machine), so the first GitHub run is the first real compile. If a step fails, send me its log.
- A profile photo is stored in one Sheet cell, so it's kept small on purpose. It's visible to anyone who can open your Sheet, which is only you.

## Tests (run in this build)
- **v0.12:** `node --test --experimental-strip-types tests/v012.test.ts`: 5 pass (Katch-McArdle vs Mifflin-St Jeor, BMI-25 protein weight, time-to-goal range and learned maintenance in the plan, learned maintenance maths and its data minimums, food icon choice). `node tests/e2e-v012.js`: 8 steps pass (Food log select + copy, Foods page + icon saved to the Sheet, multi-day planning with macros and Week view + Clear with Undo, a reminder for another profile, the Trends tile fix, Me groups + Watch & health layout, calculator learned maintenance). `tests/backend.test.js` 37 (adds reminders for others incl. opt-out and push text, foods.icon). `calc.test.ts` 17 (protein now from a BMI-25 weight). `e2e.js` 25, `e2e-v010.js` 21 (59 app colours), `e2e-v011.js` 10 updated for the new layout and pass.
- **v0.11:** `node --test --experimental-strip-types tests/v011.test.ts`: 10 pass (moods by time of day, learned usual pace incl. late eaters, finished-day moods; 50 badges / 145 levels, streaks, Kain Na!, Sakto!, Balik-Loob, Suwerte, Noche Buena, nothing rewards eating less, never taken away, goal levels both directions, steps/water/explorer; Next up shares, frequent foods; insights and weekly recap)
- **v0.11:** `node tests/e2e-v011.js`: 10 steps pass (first-open badges summary, calorie card face, Next up and Not set up yet, badges screen + Sheet rows, Food log Same as yesterday, weekly recap, smart Dinner reminder saved with its usual time, face off in Appearance, drag that follows the finger)
- **v0.11:** `tests/scores.test.ts` 14 (adds sleep efficiency, REM 18–27 %, calm awake heart rate, cycling/recovery as activity, single-reading blocks left out); `tests/backend.test.js` 35 (adds badges tab, setup guard, together counts, smart reminders); `tests/notify.test.mjs` adds smart Android alarms. `e2e.js` (25) and `e2e-v010.js` (21) still pass.
- **v0.10:** `node --test --experimental-strip-types tests/scores.test.ts`: 8 pass (sleep score parts, curves, missing-stage sharing, per-person target, bands; stress baseline, rest vs tense day, walking/sleep not scored, block levels, raised sleeping heart rate)
- **v0.10:** `node tests/e2e-v010.js`: 21 steps pass (v0.10.2 adds stepping back through sleep/stress days and the Trends weight line; v0.10.3 adds sleep stages per night, stress block labels, fiber in the log, planning ahead, shared-scale weigh-ins and the quick tour) (steps totals with two rows per day, 365-column year chart, sleep score card, stress empty state, meal plan tick/skip/library, plan on the Calories card, Sheet rows with plan_id, Me rows, 40 + 28 colours; v0.10.1: Trends tabs and tile grid, planned amount 130 → 150 g, streak badge, Apple Health export with heart rate → stress scores synced)
- **v0.10.1:** `node --test --experimental-strip-types tests/healthimport.test.ts`: 4 pass (now runs against the built module; adds heart rate → stress rows, 60-day limit, baseline seeding)
- `node --test tests/calc.test.ts` now 17 (adds the one-row-per-day rule and the logging streak), `tests/backend.test.js` 29 (adds stress_daily / meal_plan sync and validation), `tests/e2e.js` 25 steps (adds heart rate → stress through the Health Connect stand-in)
- Not passing in this sandbox, same as in 0.9.1: `tests/e2e-phase6.js` (needs a live Open Food Facts lookup)
- `node --test --experimental-strip-types tests/calc.test.ts`: 15 pass (portion maths, recipes, Mifflin-St Jeor, floors, unit conversion)
- `node --test tests/backend.test.js`: 20 pass (photo estimate with hidden key, checked JSON and model fallback; barcode lookup; reminder notifications due in Manila time across midnight, weekdays, start and end dates, tests, dead subscriptions; Shortcut code: adds a day, replaces on re-run, can do nothing else; setup, PIN hashing and lockout, profile isolation, shared food library, validation, avatar and saturated-fat checks, column migration, USDA proxy with hidden key and caching)
- `node --test tests/online.test.mjs`: Open Food Facts parsing (kcal or kJ, salt → sodium, unknowns kept unknown)
- `TZ=Asia/Manila node --test tests/healthcore.test.mjs`: 4 pass (local-day buckets; Apple Watch night with stages, ignoring in-bed time and iPhone in-bed records; Garmin preferred over Samsung without double counting; naps)
- `node --test tests/barcode.test.mjs`: 3 pass. Reads EAN-13, UPC-A and EAN-8 from noisy, blurred, unevenly lit and upside-down images; never invents a code from noise or a damaged barcode.
- `node --test tests/worker.test.mjs`: 4 pass. Encryption matches RFC 8291's example byte for byte; a phone-side decrypt works; the VAPID token verifies; the run sends what's due and removes dead subscriptions.
- `node --test tests/ics.test.mjs tests/notify.test.mjs`: 3 pass. Calendar events with the right days, first date, end date and alert, with long lines folded; Android alarms on the right weekdays.
- `node tests/e2e-phase6.js`: 9 steps pass. A real camera scan from a fake video; library hit on the second scan; unknown barcode → label → found next time; photo estimate with consent, edited grams and a library match; calendar download; the Android alarms.
- `node --test tests/native.test.mjs`: 4 pass (the Android and iOS project patches, a loud failure if the Capacitor template changes, the HealthKit-only entitlement)
- `node tests/e2e.js`: 24 steps pass in headless Chrome against the real `Code.gs`, including:
  - Phase 5: a Garmin/Health Connect stand-in plugin. 30 days of steps; last night's sleep taken from Garmin, not Samsung; re-sync adds no duplicates; private to that profile
  - sheet buttons sitting above the menu
  - Trends using your own targets
  - the shared library with private favourites
  - online search with a stand-in Open Food Facts answer

  It also covers:
  - create profile, details, weight
  - food at 143.3 kcal, recipe at 170.7 kcal per 100 g, recommended targets at 1,830 kcal
  - water, sync to the Sheet, reload, offline then online
  - second profile isolated, lb / kJ units
  - nutrition label at 225 kcal, quick add, period picker
  - photo upload (9 KB), theme and dark mode
  - wrong PIN, no script errors

## Rebuilding (only if you edit the code)
`node tools/build.js` compiles `app/src` into `app/public/js` and refreshes the offline cache list. `node tools/dev-server.js` runs the app on :8080 with the real `Code.gs` on :8081.

Fonts: Inter / Inter Display (SIL Open Font License 1.1; see `app/public/fonts/LICENSE-Inter.txt`).
