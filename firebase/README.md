Firebase config for project `kuvert-app` (https://console.firebase.google.com/project/kuvert-app).

- `GoogleService-Info.plist` — iOS app `com.korenapps.kuvert` (production / preview builds).
- `GoogleService-Info.dev.plist` — iOS app `com.korenapps.kuvert.dev` (development variant).

The real plists are **git-ignored** (they are client config, not secrets, but they are not needed
in the repository). Copy the `*.example` files and fill in the values from the Firebase console, or
recreate them with `firebase apps:sdkconfig IOS <app-id> --project kuvert-app -o <file>`.

- **Local builds:** put the files in this folder.
- **EAS builds:** upload them as EAS *file* environment variables. `app.config.ts` reads the path
  from `GOOGLE_SERVICES_PLIST` (production, preview) and `GOOGLE_SERVICES_PLIST_DEV` (development):

```bash
eas env:create --name GOOGLE_SERVICES_PLIST --type file --value ./firebase/GoogleService-Info.plist \
  --environment production --environment preview --visibility sensitive
eas env:create --name GOOGLE_SERVICES_PLIST_DEV --type file --value ./firebase/GoogleService-Info.dev.plist \
  --environment development --visibility sensitive
```

`app.config.ts` enables the React Native Firebase plugins only when a file is found.
