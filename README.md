# Alvorada

Alvorada is a Bible reading-habit app for Android, built with React Native. Each morning the apps you pick stay locked until you have read for the time you chose, and the full Bible ships with the app, so reading works offline in Portuguese, English and Spanish.

## Download

Android preview build (`v0.9.0-preview`): [download the APK](https://github.com/dmgobbi/alvorada/releases/download/v0.9.0-preview/alvorada-v0.9.0-preview.apk) or see [all releases](https://github.com/dmgobbi/alvorada/releases/latest).

## Stack

- Expo SDK 58, React Native 0.88, TypeScript, expo-router
- zustand with AsyncStorage for state
- Local Expo module in Kotlin and Swift for app blocking (Android Usage Access, iOS Screen Time)
- RevenueCat for optional yearly support
- Jest for unit and architecture tests

## Structure

```
app/            screens and navigation (expo-router)
src/lib/        pure domain logic: schedule, streaks, reading plans, quiz, pricing
src/features/   per-area hooks and view models
src/services/   adapters for blocking, purchases, notifications, haptics
src/store/      app state with versioned migrations
src/i18n/       pt, en and es messages
src/data/bible/ the Bible text as JSON per book, loaded lazily
modules/        native blocking module (Kotlin and Swift)
targets/        iOS Screen Time extensions and home screen widget
plugins/        Expo config plugins
__tests__/      unit tests
```

## Run

```bash
npm install
npm test
npx expo start --web
```

The web preview uses mock blocking and mock purchases. App blocking needs a development build on a real device.

## Bible text

| Language | Translation | Licence |
|---|---|---|
| en | World English Bible | Public domain |
| pt | Bíblia Livre | CC BY 3.0 |
| es | Reina-Valera 1909 | Public domain |
