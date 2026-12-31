# Boser Garage Gym

A Progressive Web App (PWA) for tracking strength training workouts in the garage gym.

**Use it now:** [https://cboser.github.io/GymGarage](https://cboser.github.io/GymGarage)

## Install on Your Phone or iPad

1. Open the link above in **Safari**
2. Tap the **Share button** (square with arrow)
3. Tap **"Add to Home Screen"**
4. It runs full-screen like a native app, works offline

## Features

- **12-Week Garage Plan** - low-impact, 20 to 30 minutes a day: 3 light strength days (5 min warmup, light moves, 6 min stretch) and 3 short PT days per week, with a 30-day check-in
- **Printable Sheets** - Print one workout or the whole week, one page per day
- **Today** - One button starts or resumes the day's workout, using the plan's real dates (Dec 28, 2026 to Mar 21, 2027)
- **Calendar** - Every day of the 12 weeks, with Full, Short, Hotel gym and Room only versions
- **Out of Town** - Add a trip in the Calendar tab and lift days default to the Hotel gym version (trips stay on the device)
- **Exercise Swaps** - Tap "Swap exercise" to pick an alternative
- **Edit Workouts** - Rename an exercise, change sets, reps or rest, add or remove exercises, and reset to the plan (saved on the device)
- **Diet** - Meal schedule, weekly menu, grocery list and a printable plan; daily goals are typed in the app and stay in the browser
- **Auto Sync (optional)** - Turn it on in the Sync tab to keep devices in step through a small private service (`sync-server/`). Off by default; data only leaves a device after you turn it on, and access needs your sync key
- **Last Time** - Your most recent weights show under each exercise
- **Warmup Section** - Custom description and timer at the start of each workout
- **Rest Timers** - Start when you check off a set, keep time while the phone sleeps, and the screen stays on during a workout where the browser allows it
- **Session Timer** - Global elapsed time for the entire workout
- **Workout History** - All saved sessions stored locally on device
- **Program Reference** - Full exercise details, form cues, and progression rules
- **Paper Sheets** - In the Sync tab, add photos of filled-in printed sheets. The app reads the marked boxes on the device, you check each page, and it is added to History. Photos are never uploaded or kept
- **Sync Between Devices** - Export/import workout data between phone and iPad
- **Offline Support** - Works without internet via Service Worker caching

## Cross-Platform Support

Works on iPhone, iPad, and any modern browser. Responsive layouts adapt to your screen:

- **Phone** - Compact single-column layout with touch-optimized controls
- **iPad Portrait** - Wider cards, larger touch targets
- **iPad Landscape** - Two-column exercise grid, side-by-side history cards, three-column program view
- **Safe area insets** - Proper padding for notched devices

## Syncing Data Between Devices

Each device stores workout data locally. To transfer between your phone and iPad:

1. On the source device: go to **Sync** tab, tap **"Copy Data"** (or **"Download Backup"**)
2. On the other device: go to **Sync** tab, paste and tap **"Paste & Import"** (or **"Import File"**)
3. Choose **Merge** to combine data from both devices without duplicates

## Files

| File | Description |
|------|-------------|
| `index.html` | Complete single-page app (HTML, CSS, JS) |
| `manifest.json` | PWA manifest for app installation |
| `sw.js` | Service Worker for offline caching |
| `icon-*.png` | App icons (180, 192, 512px) |

## Data Storage

All workout data is stored in the browser's `localStorage` under the key `bgym_history`. There is no backend server - everything stays on your device.

## Progression Rules

- **First 30 days:** no added weight
- **At the check-in (Jan 30):** ease off, stay at the same level or add a little
