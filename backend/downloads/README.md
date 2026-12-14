# Android downloads

Place the signed installable here as `anlm-nexus.apk`.

The public endpoints pick it up automatically:

- `GET /api/public/downloads/android/info` — availability, size, version
- `GET /api/public/downloads/android` — the APK itself (attachment)

Build it with the one-command helper from the repository root:

```bash
powershell -NoProfile -ExecutionPolicy Bypass -File tools/build-apk.ps1 -ServerUrl http://<your-lan-ip>:5000
```

Or let GitHub Actions build it: `.github/workflows/android-apk.yml`.

The Capacitor project lives in `mobile/android`; see `mobile/capacitor.config.ts`
for the app id (`rw.anlm.nexus`) and the server URL that the app loads.
