# 2026 feels like 2016.

[한국어](README.md) · [English](README.en.md)

A 2026 recap with the feel of the 2016 iPhone Photos app.
Choose twelve monthly photos and turn your year into an eighteen-second vertical video.

## How it works

1. Watch the sample recap on the welcome screen.
2. Choose one photo for each month, January through December.
3. Select **Create recap** to generate the video in your browser.
4. Preview the finished video or select **Download MP4** immediately.

Replace photos before creating your video. Returning to edit from the finished recap keeps your selected photos.

## Features

- Classic iOS Photos interface, monthly dates, thumbnail strip, and horizontal swipes
- A subtle vintage camera look with a faint warm tint and a fixed 2026 template
- 1080 × 1920 · 9:16 · 30FPS · H.264 MP4 · 18 seconds · No audio
- Free to use, with no account or watermark
- Responsive interface with Korean and English support

The interface follows your browser’s preferred supported language, with English as the fallback.
Switch languages in the header without losing photos or your finished video. The English text inside the video template stays fixed.

## Privacy

Photo processing and video generation take place in browser memory.
Photos, videos, and filenames are never uploaded, and are not saved to localStorage, IndexedDB, or other persistent browser storage.
The app uses no analytics scripts or external font servers. Its service typeface is bundled with the static site.

Refreshing or closing the tab clears selected photos and the generated video. Downloaded MP4 files remain on your device.

## Local development

Node.js 24 is recommended. Supported versions are Node.js 20.x from 20.19, or Node.js 22.12 and later.

```sh
npm ci
npm run dev
```

Open the local URL printed in the terminal. On Windows, you can also use `start-dev.cmd` after installing dependencies.

```sh
npm test
npm run build
npm run preview
```

- `npm test`: template frames, photos, playback, creation/cancellation, navigation, and language changes
- `npm run build`: automated tests → production build → deployment file checks, with output in `dist/`
- `npm run build:checks`: developer-only check pages in `.cache/checks-dist/`
- `npm run release`: deployment file validation and a Windows upload ZIP

Use `/tests/visual.html` on the development server to compare the video reference, and `/tests/encoding.html` for native MP4 encoding and decoding checks. These pages are excluded from the production build.

The entire service interface uses **Griun Ahyoung's Handwrite In 2019 Regular**, served as an original TTF from the same origin. The video template retains its original fonts. Only the selected Ahyoung font is included in production.

## Deploy to Cloudflare Pages

Connect your GitHub repository and use these settings:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | `None` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | Repository root |
| Build environment variable | `NODE_VERSION=24` |

Pushing to the production branch triggers an automatic build and deployment. No Functions, backend, or database is required.
See the [deployment guide in Korean](DEPLOYMENT.md) for Git commands, dashboard steps, and device checks.
Official references: [Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/) and [Node.js build settings](https://developers.cloudflare.com/pages/configuration/build-image/).

## Browser compatibility

Video creation requires HTTPS or localhost, Canvas 2D, and WebCodecs H.264 encoding support.
The app checks the target encoding settings and explains when they are unsupported.
Actual creation also depends on the browser, OS, device encoder, and available memory.

Keep the screen on and the tab open during creation. Leaving the screen cancels the job so you can retry.
If your browser cannot read HEIC, use JPEG/PNG. Mobile download locations vary by browser; the app does not automatically save to your photo library.

## Project structure

```text
index.html              Service interface
src/
  i18n.js               Korean/English copy and language switching
  styles.css            Responsive service styles
  photos.js             Local photo decoding
  photo-look.js         Vintage camera treatment
  state.js              Monthly photos and memory lifetimes
  preview.js            Canvas preview playback
  flow.js               Step navigation
  renderer/             Fixed video template and timeline
  export/               WebCodecs/Mediabunny MP4 creation
public/                 Static headers and open-source notices
scripts/                Development and release checks
tests/                  Automated tests and browser check pages
recap-prototype.html    Preserved original design reference
```

The original prototype is preserved separately from the service code. `node_modules/`, `dist/`, `release/`, `.cache/`, and `.tools/` are excluded from Git.

## Licenses and font credits

MP4 creation uses [Mediabunny](https://mediabunny.dev/) 1.66.8 (MPL-2.0).
The license and source information for this exact version are included in [public/licenses](public/licenses/) and the production build.

The service typeface is [Griun Ahyoung's Handwrite In 2019](https://www.griun.co.kr/fonts/ahyoungshandwritein2019).
The supplied font is not converted, subsetted, or modified. Copyright and usage information are included in the [notice file](public/licenses/NOTICE.txt).

© 2026 @dul2seo
