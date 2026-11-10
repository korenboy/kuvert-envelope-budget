Firebase config for project `kuvert-app` (https://console.firebase.google.com/project/kuvert-app).

- `GoogleService-Info.plist` — iOS app `com.korenapps.kuvert` (production / preview builds).
- `GoogleService-Info.dev.plist` — iOS app `com.korenapps.kuvert.dev` (development variant).

`app.config.ts` picks the file by `APP_VARIANT` and enables the React Native Firebase plugins only
when it exists. Recreate with `firebase apps:sdkconfig IOS <app-id> --project kuvert-app -o <file>`.
