# proxipoint (app repo) — guide for Claude

The mobile app for Call Sign Solutions' apps. The backend (API server, database migrations,
scrapers, admin page) lives in `Dylan4Par/overwatchcore-ingest` — all backend code goes there.

## Where things stand (Dec 2026)

- **ProxiPoint is shelved.** Its last state is tagged `v0.9-proxipoint-base` in both repos. The
  code stays as the foundation for future apps.
- **SubLink is the focus:** an adult rec & competitive sports app (sub finder, free-agent
  rosters, open pickup runs), launching January 2027 in Boulder, Erie, Westminster and North
  Denver. Domain `sublink.team`; public support address `support@sublink.team`.
- SubLink is built from this app. Prefer settings (app name, icon, colors, features) over
  copying code, so a later app can reuse the same base.

## How Dylan works (follow these)

- **He runs commands on his own machines and servers** and pastes the output back. Give
  copy-paste command blocks and say where each runs (his Windows dev PC, or a server).
- **Secrets:** never ask him to paste keys or passwords; anything that touches them prints them
  masked.
- **Git:** commit as `git -c user.name=Dylan -c user.email=dylanvangorp@yahoo.com`. Open PRs
  against `main`; he reviews and merges them himself. Keep PRs focused, explained in plain words.
- **Say what you couldn't run** in your session (device builds, the emulator, real servers).

## The app

- `proxipoint-mobile/`: Expo SDK 57 with expo-router, built as a development build
  (`npm run android` / `expo run:android`). Dylan develops on Windows and tests on the Android
  emulator and his own Android phone.
- Screens in `app/` (routes) and `src/screens`; shared logic in `src/lib`, API calls in
  `src/services`, state in `src/stores`.
- Maps: MapLibre with Stadia Maps vector styles (`EXPO_PUBLIC_STADIA_API_KEY`).
- Config comes from `EXPO_PUBLIC_*` environment variables (API URLs point at
  `https://api.callsignsolutions.com`).
- Hashtags: `src/lib/hashtagList.ts` is the source list; the server keeps a copy that must match
  (see the backend repo's `CLAUDE.md`).
- iOS bundle id is `com.callsignsolutions.proxipoint`; SubLink will need its own.

## Tests

`cd proxipoint-mobile && npm test` (tsx's test runner over `src/lib/*.test.ts`) and
`npx tsc --noEmit`. As of Dec 2026, 5 tests already fail (chipRows, dropBeacon, exploreChips,
remoteEventsStore, expo-router) independent of new work; don't count those against a change.

## Older folders

`ProxiPoint/` and `overwatchcore/` at the top of this repo are from before the backend moved to
`overwatchcore-ingest`. Don't build on them. Many old `cursor/*` PRs are still open from that era.
