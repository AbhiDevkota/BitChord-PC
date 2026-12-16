<div align="center">

<br/>
<br/>

<img src="Logo.png" alt="BitChord app icon" width="200" />

# BitChord for PC

### Aesthetic YouTube Music Client for Windows, macOS, Linux and the web

<br/>

[![Latest release](https://img.shields.io/github/v/release/TeamBitChord/BitChord-PC?style=for-the-badge&labelColor=0d1117)](https://github.com/TeamBitChord/BitChord-PC/releases)
[![License](https://img.shields.io/github/license/TeamBitChord/BitChord-PC?style=for-the-badge&labelColor=0d1117)](https://github.com/TeamBitChord/BitChord-PC/blob/main/LICENSE)
[![Downloads](https://img.shields.io/github/downloads/TeamBitChord/BitChord-PC/total?style=for-the-badge&labelColor=0d1117)](https://github.com/TeamBitChord/BitChord-PC/releases)
[![Listening now](https://api.bitchord.kushagrasingh.in/api/stats/live/badge.svg)](https://api.bitchord.kushagrasingh.in/api/stats/live)

<br/>

[**Download**](#download) · [**Features**](#features) · [**Development**](#development) · [**Contributing**](#contributing) · [**Support**](#support) · [**Disclaimer**](#disclaimer)

<br/>

Looking for the phone, TV or watch app? It lives in **[kushagrasinghx/BitChord](https://github.com/kushagrasinghx/BitChord)**.

</div>

> [!IMPORTANT]
> BitChord is not affiliated with, endorsed by, or connected to YouTube or Google in any way. Use it at your own discretion.

---

<div align="center">

<h1><a id="features"></a>Features</h1>

<table>
  <tr>
    <td width="50%" valign="top">

#### Playback
- **Search, browse and play** anything on YouTube Music: Home, New, artists, albums, playlists and your Library.
- **Addons** — add, test and order HTTP sources for lossless FLAC/ALAC, with YouTube Music as fallback. Tracks are upgraded mid-song when a better copy arrives (desktop app).
- **Bit-Perfect output** — lossless tracks go to your DAC unchanged, at each track's own rate and bit depth (Windows).
- **Equal-power crossfade**, adjustable, or **Automix** — DJ-style transitions on the beat, with tempo and key analysis.
- **Karaoke** — turn the vocals down with a slider, using the same engine as the Android app.
- **Offline downloads** — a downloads library with embedded tags and artwork (desktop app).
- **Sleep timer**, version switching and a quality badge for Lossless, Hi-Res and Dolby.

#### Connectivity & Accounts
- **Sign in with your Google account** for your library, mixes and recommendations.
- **Spotify integration** — play your Spotify playlists and Liked Songs.
- **Discord Rich Presence** — track, artist, album and progress.
- **Listen Together** — host or join a party and listen in sync with friends, on PC or phone.
- **BitChord Connect** — find phones running BitChord on your network and hand playback between phone and computer.

    </td>
    <td width="50%" valign="top">

#### Experience
- **Apple Music-inspired design** — frosted sidebar, liquid-glass controls and artist-tinted pages.
- **Word-synced lyrics** in a side panel or over the full-screen player, with a per-song offset.
- **Animated artwork** and full-screen music videos.
- **Artist signatures** and Apple TV-style artist backdrops.
- **Light and dark themes**, dark by default.

#### Desktop app
- **No extension needed** — the app does the networking and sign-in work itself.
- **System tray / menu bar player** with its own popup.
- **Windows taskbar controls** — play, pause, skip, shuffle and repeat from the thumbnail.
- **Keyboard shortcuts** and media keys.
- **Resumes where you left off**, and lets go of memory while minimised.

#### In the browser
- **Runs at [bitchord.in](https://bitchord.in)** with the companion extension for Chrome, Edge, Brave and Firefox.

    </td>
  </tr>
</table>

</div>

---

<div align="center">

<h1><a id="download"></a>Download</h1>

| Platform | Get it |
|---|---|
| **Windows** (x64) | `.exe` installer from [Releases](https://github.com/TeamBitChord/BitChord-PC/releases/latest) |
| **macOS** (Apple silicon and Intel) | `.dmg` from [Releases](https://github.com/TeamBitChord/BitChord-PC/releases/latest) |
| **Linux** (x64) | `.AppImage` or `.deb` from [Releases](https://github.com/TeamBitChord/BitChord-PC/releases/latest) |
| **Web** | [bitchord.in](https://bitchord.in), with the extension from its Extension page |
| **Android** | [kushagrasinghx/BitChord](https://github.com/kushagrasinghx/BitChord/releases) |

</div>

The installers aren't code-signed yet:

- **Windows:** SmartScreen warns on first run. Choose *More info*, then *Run anyway*.
- **macOS:** Gatekeeper blocks the first launch. Right-click the app and choose *Open*, or run `xattr -cr /Applications/BitChord.app`.
- **Linux:** on distributions that restrict unprivileged user namespaces (Ubuntu 24.04 and later), the AppImage may refuse to start. Use the .deb, or start the AppImage with `--no-sandbox`.

---

<h1 align="center"><a id="development"></a>Development</h1>

A pnpm workspace with four packages:

| Package | What it is |
|---|---|
| [`app/`](app) | The site: Vite, React 19, TypeScript, React Router, TanStack Query, Zustand, Tailwind CSS v4 |
| [`extension/`](extension) | Manifest V3 extension for Chromium and Firefox, built with WXT |
| [`shared/`](shared) | The page ↔ extension bridge contract and client, and the BitChord Connect protocol |
| [`desktop/`](desktop) | The site as a Windows, macOS and Linux app (Electron), with the extension's work built in. See [`desktop/README.md`](desktop/README.md) |

| Other | |
|---|---|
| [`docs/`](docs) | Design and behaviour notes: `apple-music-dom.md` (the design measurements), `youtube-playback.md`, `youtube-signin.md`, `queue-and-player.md`, `lyrics.md`, `automix.md`, `spotify-and-discord.md`, `kira-notes.md`, and the original build brief, `web-app-build-prompt.md` |
| [`fixtures/`](fixtures) | Real captured responses for parser tests (see its README). `karaoke-vectors.json` is shared with the Android app's Kotlin tests: change both together |
| [`scripts/`](scripts) | `capture-fixtures.mjs` |

### Setup

Node 22 or newer. pnpm comes through corepack, so nothing needs a global install:

```bash
corepack pnpm install
cp app/.env.example app/.env.local   # then fill in VITE_PARTY_SERVER_URL
```

### Run the site

```bash
corepack pnpm --dir app dev
```

It serves on `http://localhost:5173`, and only there (`strictPort`): the extension trusts that exact origin.

### Run the desktop app

```bash
corepack pnpm --dir app dev        # the site on http://localhost:5173
corepack pnpm --dir desktop dev    # the app, pointed at that server, with DevTools
```

`corepack pnpm --dir desktop dist` builds the installer for the current OS into `desktop/release/`.

### Run the extension

Build both targets:

```bash
corepack pnpm --dir extension build
```

- **Chrome, Edge, Brave:** `chrome://extensions` → Developer mode → *Load unpacked* → `extension/.output/chrome-mv3`. The id is always `pkddffeebcmhhanjcigilehaeonkkfih`, pinned by the manifest `key` (`extension/dev-key/`), so the site finds it without configuration.
- **Firefox:** `about:debugging#/runtime/this-firefox` → *Load Temporary Add-on* → `extension/.output/firefox-mv3/manifest.json`.

Then open `http://localhost:5173/extension`. It shows "Installed", with the version and the transport: **Direct** on Chromium (`externally_connectable`), **Page relay** on Firefox (content script).

To offer the extension as a download from the site's Extension page, package it:

```bash
corepack pnpm --dir extension package
```

This builds both targets and writes three files to `app/public/downloads/` (git-ignored):

- `bitchord-extension-chrome.zip` and `bitchord-extension-firefox.zip`. Each holds a single folder (`bitchord-extension-<browser>/`), so extracting it in place leaves one folder to load unpacked.
- `extension.json`, with the version. The site compares it with the installed extension's version and shows **Update** in the sidebar and an update row on the Extension page when the zip is newer. Bump `version` in `extension/package.json` to publish an update.

`VITE_EXTENSION_CHROME_URL`, `VITE_EXTENSION_FIREFOX_URL` and `VITE_EXTENSION_MANIFEST_URL` override those links, for example to point at store listings. The toolbar icons (`extension/public/icon/`) are rendered from `app/public/favicon.svg` by `corepack pnpm --dir extension icons`.

### Configuration

| Variable | Where | Default |
|---|---|---|
| `VITE_PARTY_SERVER_URL` | app (`app/.env.local`, Pages env, CI secret) | None. The Listen Together server; `vite build` fails without it |
| `BITCHORD_ADDON_AUTH_URL` | desktop build (`app/.env.local`, CI secret) | None. The addon auth service, compiled into the desktop app's main process. Without it, addons that ask for BitChord auth don't work |
| `VITE_EXTENSION_ID_CHROMIUM` | app (`app/.env.local`) | The pinned dev id. Set it for a store-built extension |
| `VITE_ANDROID_APP_URL` | app | The Android app's GitHub releases page |
| `BITCHORD_SITE_ORIGINS` | extension build | `https://bitchord.in,https://bitchord-8bw.pages.dev,http://localhost:5173` (store builds leave out localhost). Comma-separated origins the extension serves; replaces the default |
| `BITCHORD_STORE_BUILD=1` | extension build | Leaves out the dev `key` for a Chrome Web Store upload |

### Checks

```bash
corepack pnpm -r typecheck
corepack pnpm -r test
corepack pnpm --dir app build
```

### CI

| Workflow | Runs on | Does |
|---|---|---|
| [Web](.github/workflows/web.yml) | Every pull request and push to `main` | Typecheck, test and build the site, the extension and the shared package |
| [Desktop](.github/workflows/desktop.yml) | Every pull request and push to `main`, *Run workflow*, and published releases | Builds the Windows, macOS and Linux installers as run artifacts. On a published release, versions them from the tag (`v1.11` → `1.11.0`) and attaches them to the release |

A release build needs the repository secrets `VITE_PARTY_SERVER_URL` and `BITCHORD_ADDON_AUTH_URL` (the variable `VITE_PARTY_SERVER_URL` is a fallback for the first).

### Deploy the site (Cloudflare Pages)

| Setting | Value |
| --- | --- |
| Root directory | `/` |
| Build command | `pnpm build:site` |
| Output directory | `app/dist` |
| Environment | `NODE_VERSION=22`, `VITE_PARTY_SERVER_URL` |

`build:site` packages the extension first, so each deploy publishes the zips and `downloads/extension.json` with the version from `extension/package.json`. The Extension page polls that file and offers the update when it's newer than the installed one.

---

<div align="center">

<h1><a id="contributing"></a>Contributing</h1>

We welcome contributions to BitChord! Please review the [Contributing Guide](https://github.com/kushagrasinghx/BitChord/blob/main/CONTRIBUTING.md) and [Code of Conduct](https://github.com/kushagrasinghx/BitChord/blob/main/CODE_OF_CONDUCT.md) before submitting a Pull Request, and run the [checks](#checks) before you push.

### Thanks to all contributors ❤

<a href="https://github.com/TeamBitChord/BitChord-PC/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=TeamBitChord/BitChord-PC" />
</a>

</div>

---

<div align="center">

<h1><a id="support"></a>Support</h1>

BitChord is free and always will be — if it's earned a spot in your rotation, you can chip in here:

<a href="https://ko-fi.com/kushagrasinghx" target="_blank" rel="noopener noreferrer"><img src="https://cdn.jsdelivr.net/gh/JMcrafter26/badges@main/src/assets/donate/kofi-singular-alt/cozy.svg" alt="Support me on Ko-fi" height="55"/></a>
<a href="https://paypal.me/kuxhagrasingh" target="_blank" rel="noopener noreferrer"><img src="https://cdn.jsdelivr.net/gh/JMcrafter26/badges@main/src/assets/donate/paypal-plural/cozy.svg" alt="Support us on PayPal" height="55"/></a>

<br/>
<img src="upi_support.jpg" alt="UPI Support" width="250" />

</div>

---

<div align="center">

<h1><a id="disclaimer"></a>Disclaimer & Legal Notice</h1>

BitChord is an independent, community-driven third-party audio player and client. It is **not** associated with Google LLC, YouTube Music, Spotify, Discord, Apple, or any of their parent companies.

* **No Media Hosting:** BitChord does not host, upload, or store copyrighted music files. It operates strictly as an interface to stream media directly from public, public-facing, or user-authenticated APIs, or to play files you have downloaded.
* **Fair Use & API Usage:** This software is created solely for personal research, educational, and fair-use purposes. The user is entirely responsible for ensuring their usage aligns with their local copyright laws and YouTube Terms of Service.
* **No Ad-Blocking Guarantee:** While BitChord focuses on providing a clean listening environment, it does not guarantee permanent bypasses or modifications to commercial third-party platform conditions.
* **Copyleft:** BitChord is free software under the GPLv3. The license does not let anyone forbid others from selling or redistributing copies, but any distribution must come with the Corresponding Source under the same license.

</div>

---

<div align="center">

<h1><a id="license"></a>License</h1>

This project is licensed under the **GNU General Public License v3.0 (GPLv3)**. See the [LICENSE](LICENSE) file for details.

</div>
