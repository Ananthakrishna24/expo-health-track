# Pulse – personal health tracker

A personal iPhone app (Expo + TypeScript) that turns Apple Health data into three daily scores – **Recovery**, **Strain** and **Sleep** – with detail screens, trends and a chat coach that can look up your data and draw charts.

## What's inside

| Tab | What it shows |
| --- | --- |
| Today | Sleep, Recovery and Strain rings, today's suggested strain range, key metrics, workouts and the last 7 days |
| Trends | 1 week to 6 months of any metric, with averages and change vs the previous period |
| Coach | Chat with an AI coach that can query your days, run simple stats and draw charts |
| More | Pick the data source, set up the coach server, and read how the scores work |

Tapping a ring opens its detail screen (Recovery contributors, Strain heart-rate zones and workouts, Sleep stages and sleep need).

## Run it on your iPhone

You need Node.js 22.13 or newer on a computer, and the **Expo Go** app on your iPhone (from the App Store). This project uses Expo SDK 58, the version the App Store Expo Go supports. If Expo Go says the project is incompatible, update Expo Go from the App Store.

```bash
git clone https://github.com/Ananthakrishna24/expo-health-track
cd expo-health-track
npm install
npm start
```

Scan the QR code with the iPhone camera. The phone and computer must be on the same Wi‑Fi. If they can't be, use `npx expo start --tunnel`.

## Data sources

The app reads data through one interface (`src/data/HealthDataSource.ts`), so the source can be swapped without touching the screens.

1. **Sample data** (default) – 6 months of realistic generated data, so every screen works right away.
2. **Your Apple Health export** – on the iPhone open Health → your profile picture → *Export All Health Data*. Copy the zip to your computer, then run:

   ```bash
   npm run import-health -- path/to/export.zip
   ```

   This writes `src/data/healthExport.json` (kept out of git, because it is your personal data). Restart `npm start` and choose *Apple Health export* under More. By default the last 365 days are kept; use `--days 180` to change that.
3. **Live Apple Health** (later) – reading HealthKit directly needs a development build signed with a paid Apple Developer account and a Mac or EAS Build. A `HealthKitDataSource` using `@kingstinct/react-native-healthkit` can implement the same interface when that's available.

## Coach (AI chat)

The coach uses the Claude API. The API key must never be in the app, so a tiny server in `server/` holds it and runs on your computer. The data tools run on the phone, so your health data is only sent to the model when the coach needs it to answer.

1. Once: `npm run coach:setup`
2. Once: copy `server/.env.example` to `server/.env`. Put your Claude API key in `ANTHROPIC_API_KEY` (or leave it empty and run `ant auth login` instead), and set `APP_TOKEN` to any long random string.
3. Each time: run `npm run coach` in a second terminal, next to `npm start`. It prints the address to use, like `http://192.168.1.20:8787`.
4. In the app open **More → Coach server**. The address is usually filled in already. Type the same `APP_TOKEN`, tap **Save**, then **Test connection**.

The coach works while your computer is on and the phone is on the same Wi‑Fi. If the test can't reach the server, allow Node through your computer's firewall when it asks.

The server uses `claude-opus-5-5` with a server-side fallback model enabled, so a request that the main model declines is retried on a fallback model automatically.

## Scores

How Recovery, Strain and Sleep are calculated is explained in [docs/SCORES.md](docs/SCORES.md) and on the About screen in the app. They are our own formulas, built from published ideas (HRV against a personal baseline, heart-rate zone load, sleep need and debt), not a copy of any company's algorithm.

## Project layout

```
App.tsx                  providers + navigation
src/theme.ts             colours, spacing, recovery zones
src/data/                data interface, sample generator, export reader, context
src/scoring/scores.ts    recovery / strain / sleep calculations
src/components/          rings, cards, charts, sleep views
src/screens/             Today, Trends, Coach, More, detail and About screens
src/agent/               coach loop and the tools it can call
scripts/                 Apple Health export importer
server/                  key-holding coach server
```

Checks: `npm run typecheck` (app) and `cd server && npm run typecheck`.
