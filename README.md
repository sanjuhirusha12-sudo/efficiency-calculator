# Efficiency Calculator

A modern Android-ready Expo app for factory production efficiency.

## Features
- Achievement calculator
- Production forecast from 55% to 100%
- Animated-style efficiency gauge
- Save records locally
- History screen
- Default settings
- Offline operation

## Run
```bash
npm install
npx expo start
```

## Build an installable Android APK
```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

The `preview` profile in `eas.json` outputs an APK that can be installed directly on Android.
