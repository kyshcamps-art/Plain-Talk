# Plain Talk 📄

A mobile app that reads confusing documents — leases, contracts, bank letters, legal notices — and explains them in plain English using AI.

Built with Expo + React Native.

## What it does

Upload a PDF or a photo from your camera roll and Plain Talk will break it down into:

- **What is this?** — a one-liner on what you're looking at
- **What does it actually mean for you?** — plain English bullet points
- **What do you need to do?** — clear action items (or "nothing right now")
- **Bottom line** — one sentence summary

## Features

- 📄 Upload PDFs or 🖼️ photos of documents
- 🧠 AI-powered explanation via Claude (Anthropic)
- 📋 History — all your past decoded docs saved locally
- 👆 Swipe to delete from history
- 🎉 Confetti + success chime when a doc finishes decoding
- 📳 Haptic feedback throughout
- 🌙 Dark mode UI

## Tech stack

- [Expo](https://expo.dev) SDK 54
- React Native 0.81
- [Anthropic Claude API](https://www.anthropic.com) (Haiku model)
- `expo-document-picker` — PDF uploads
- `expo-image-picker` — camera roll photos
- `expo-av` — success sound
- `expo-haptics` — tactile feedback
- `expo-linear-gradient` — UI gradients
- `react-native-gesture-handler` — swipe to delete
- `@react-native-async-storage/async-storage` — local history + key storage

## Getting started

### 1. Clone and install

```bash
git clone https://github.com/YOUR_USERNAME/plain-talk.git
cd plain-talk
npm install
```

### 2. Get an Anthropic API key

Sign up at [console.anthropic.com](https://console.anthropic.com), create a key, and add a few dollars of credits.

### 3. Run the app

```bash
npx expo start
```

Scan the QR code with [Expo Go](https://expo.dev/go) on your phone.

### 4. Add your API key in-app

Tap **🔑 Set API key** on the home screen and paste your key. It's stored locally on your device only.

## Project structure

```
plain-talk/
├── App.js          # entire app (single file)
├── assets/
│   ├── success.wav # success chime (generated)
│   └── ...
├── app.json        # Expo config
└── package.json
```

## Notes

- The API key is stored locally using AsyncStorage — it never leaves your device
- Each document decode costs a fraction of a cent with the Haiku model
- Works on iOS and Android via Expo Go
