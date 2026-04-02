# DocAI

**DocAI** is a cross-platform document scanner built with [Expo](https://expo.dev/) and React Native. Capture photos (or pick images), send them to OpenAI’s vision API for structured extraction, then save, edit, protect with a PIN, and export your scans—all on device storage.

## Features

- **Scan** — Camera or photo library; optional document import via the system picker.
- **AI extraction** — OpenAI analyzes the image and returns structured JSON (document type, layout, transcription, etc.).
- **Library** — Browse saved scans with filters (e.g. Passport, Receipt, Invoice).
- **Edit** — Word-style rich text editing for scan content.
- **PIN lock** — Optional per-scan PIN protection (hashed with salt; unlock state in-session).
- **Export** — PDF, HTML, plain text, RTF, Word-compatible HTML, Markdown, JSON, or the original scan image (via share/print where the platform supports it).

## Screenshots

Store app screenshots in **`docs/screenshots/`** in this repo (not in `assets/images/`, which is for the Expo app bundle). Reference them from `README.md` with relative paths so they render on GitHub.

| Dashboard | Review scan → Analyze with AI |
| :---: | :---: |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Review scan before AI](docs/screenshots/review-analyze.png) |

| Rich text editor | Review & save |
| :---: | :---: |
| ![Rich editor](docs/screenshots/rich-editor.png) | ![Review save](docs/screenshots/review-save.png) |

| Export formats | PIN protection (History) |
| :---: | :---: |
| ![Export](docs/screenshots/export.png) | ![Set PIN](docs/screenshots/set-pin.png) |

## Tech stack

- **Expo SDK ~54** · **expo-router** · **TypeScript**
- **OpenAI** Chat Completions API with vision (`gpt-4o` by default)
- **AsyncStorage** + **expo-file-system** for metadata and local images

## Prerequisites

- [Node.js](https://nodejs.org/) (LTS recommended)
- [Expo CLI](https://docs.expo.dev/get-started/installation/) / `npx expo` (no global install required)
- An [OpenAI API key](https://platform.openai.com/api-keys) with access to the model you configure

## Setup

1. **Clone the repository**

   ```bash
   git clone https://github.com/MaverickHolloway3/DocAI.git
   cd DocAI
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure environment**

   Copy `.env.example` to `.env` in the project root and set your key:

   ```env
   EXPO_PUBLIC_OPENAI_API_KEY=sk-...
   ```

   Optional — override the default model:

   ```env
   EXPO_PUBLIC_OPENAI_MODEL=gpt-4o-mini
   ```

   On **Windows**, ensure the file is named exactly `.env`, not `.env.txt` (enable “File name extensions” in Explorer if needed). The app’s `app.config.js` also attempts to load `.env.txt` as a fallback.

4. **Start the dev server**

   ```bash
   npm start
   ```

   Then press `i` for iOS simulator, `a` for Android emulator, or `w` for web—or scan the QR code with [Expo Go](https://expo.dev/go).

### Scripts

| Command           | Description              |
| ----------------- | ------------------------ |
| `npm start`       | Start Expo dev server    |
| `npm run android` | Start on Android         |
| `npm run ios`     | Start on iOS             |
| `npm run web`     | Start web build          |

## Configuration notes

- API keys are read from `process.env` (`EXPO_PUBLIC_*`) and mirrored into `expo.extra` in `app.config.js` for reliability across platforms.
- **Never commit `.env`** or real API keys. `.env.example` is safe to commit as a template.
- Revoke any key that was exposed in chat, screenshots, or accidental commits.

## Project layout (high level)

| Path | Role |
| ---- | ---- |
| `app/` | Screens and routes (Expo Router) |
| `components/` | UI (editor, export modal, PIN modals, scan output) |
| `services/` | OpenAI scan, storage, export, PIN hashing |
| `types/` | Shared TypeScript types for scan results |
| `constants/` | Theming and AI system prompt text |
| `docs/screenshots/` | README / marketing screenshots (not bundled in the app) |

## License

Add a `LICENSE` file and reference it here if you publish the repo publicly.
