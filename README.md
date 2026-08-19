# music-scrollbar-widget

A sleek, scroll-bound **Dynamic Island** widget for React. It rides the right edge of the viewport
as your new scrollbar, with a compact pill showing a theme toggle, an animated equalizer
fed by colors sampled from album art, and a live clock. Click it and it morphs into a full
Spotify media player card.

**Use it as your site's scrollbar**.

- Scroll-bound dynamic position along the viewport Y-axis
- Dynamic Island morph: `38px × 130px` pill → `250px × 320px` player card (cubic-bezier easing)
- CORS-safe palette extraction (image fetched as Blob, sampled on a 4×4 offscreen canvas)
- Theme contrast shield (relative luminance `0.299R + 0.587G + 0.114B`) keeps colors readable on white/black
- Pure-CSS equalizer bars driven by `--bar-duration` custom properties
- Live 12-hour clock with AM/PM
- Pluggable Spotify data source (server function or REST polling)
- **Zero styling setup for consumers**: ships precompiled CSS, no Tailwind required

## Installation

```bash
npm install music-scrollbar-widget
```

`lucide-react` is installed automatically as a dependency. `react` / `react-dom` 18 or 19 are peer dependencies.

## Quick Start

```tsx
import { useState } from "react";
import { ScrollWidget } from "music-scrollbar-widget";
import "music-scrollbar-widget/styles.css";

export default function App() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  const fetchTrack = async () => {
    const res = await fetch("/api/spotify");
    return res.json();
  };

  return (
    <>
      <ScrollWidget
        theme={theme}
        onToggleTheme={() => setTheme(theme === "dark" ? "light" : "dark")}
        fetchTrack={fetchTrack}
        pollInterval={5000}
      />
      {/* your app */}
    </>
  );
}
```

The widget appears fixed to the right side of your screen.

## Use it as your scrollbar (optional)

Hiding the native scrollbar is **completely optional** — the widget works fine alongside it. You can
skip this section entirely; nothing about the widget blocks scrolling. Your page scrolls exactly as it
did before; the widget just rides the right edge as you scroll.

If you do want the widget to fully replace the browser scrollbar, hide the native one in your global
CSS. The page remains scrollable — only the visual bar is removed:

```css
/* globals.css */
html {
  scrollbar-width: none; /* Firefox */
  -ms-overflow-style: none; /* IE / legacy Edge */
  scrollbar-gutter: stable; /* keeps layout from shifting when the bar disappears */
}
html::-webkit-scrollbar {
  display: none; /* Chrome, Safari, Edge */
}
```

Tailwind users can drop the same snippet into the file where their `@tailwind` directives live.

> **Important:** this only hides the scrollbar on the `html` element, and the widget tracks
> `window.scrollY`. If your page scrolls inside an inner container (`overflow-y: auto`) instead of on
> `html`/`body`, the widget won't track correctly and hiding the native bar here will have no effect.
> In that case don't hide any scrollbars — just let the widget float alongside your inner scrollbar.

## Props API

| Prop            | Type                          | Default       | Description                                        |
| --------------- | ----------------------------- | ------------- | -------------------------------------------------- |
| `theme`         | `"dark" \| "light"`           | `"dark"`      | Current active site theme mode.                    |
| `onToggleTheme` | `() => void`                  | `undefined`   | Callback fired when the theme icon is clicked.     |
| `fetchTrack`    | `() => Promise<SpotifyTrack>` | `undefined`   | Async function fetching live track data.           |
| `pollInterval`  | `number`                      | `5000`        | Polling rate in milliseconds.                      |
| `fallbackTrack` | `SpotifyTrack`                | Default track | Default track used on initial load or fetch error. |
| `topOffset`     | `number`                      | `16`          | Fixed top offset in pixels.                        |
| `rightOffset`   | `number`                      | `4`           | Fixed right offset in pixels.                      |
| `hideOnMobile`  | `boolean`                     | `true`        | Hides component on mobile viewports (`< 768px`).   |
| `colors`        | `{ dark?, light? }`           | `undefined`   | Custom colors per theme mode (see below).          |
| `className`     | `string`                      | `undefined`   | Extra class names appended to the root element.    |

> **Theme behavior:** the widget works out of the box — if you don't pass `theme`, the toggle
> flips the widget between its own dark/light styles automatically. To sync your whole site,
> pass `theme` and `onToggleTheme` and drive the state yourself.

### `ScrollWidgetColors`

`colors` accepts partial overrides per mode; unset keys fall back to the built-in defaults.

```tsx
<ScrollWidget
  colors={{
    dark: {
      containerBg: "#1e293b",      // dark slate container
      containerFg: "#f8fafc",
      toggleBg: "#f8fafc",
      toggleFg: "#1e293b",
      progressFill: "#f59e0b",     // amber progress bar
    },
    light: {
      containerBg: "#ffffff",
      containerFg: "#0f172a",
      progressFill: "#f59e0b",
    },
  }}
/>
```

Available keys (all `string` colors):

| Key                    | Default (dark) | Default (light) | Used for                          |
| ---------------------- | -------------- | --------------- | --------------------------------- |
| `containerBg`          | `#ffffff`      | `#000000`       | Container background              |
| `containerFg`          | `#000000`      | `#ffffff`       | Title text                        |
| `containerBorder`      | `rgba(0,0,0,.1)`| `rgba(255,255,255,.1)` | Container border        |
| `containerHoverBorder` | `rgba(0,0,0,.2)`| `rgba(255,255,255,.2)` | Border on hover      |
| `toggleBg`             | `#000000`      | `#ffffff`       | Theme toggle button bg            |
| `toggleFg`             | `#ffffff`      | `#000000`       | Theme toggle icon                 |
| `artistText`           | `#52525b`      | `#a1a1aa`       | Artist / secondary text           |
| `placeholderBg`        | `#18181b`      | `#18181b`       | Cover image loading background    |
| `trackBg`              | `#e4e4e7`      | `#27272a`       | Progress bar track                |
| `progressFill`         | `#000000`      | `#ffffff`       | Progress bar fill                 |

The equalizer/accent bars are always sampled from the album art — they are not part of `colors`.
Use `className` for full layout overrides beyond colors.

### `SpotifyTrack`

```ts
interface SpotifyTrack {
  isPlaying: boolean;
  title: string;
  artist: string;
  album?: string;
  coverUrl: string; // any publicly reachable image URL (palette extraction is CORS-safe)
  progressMs: number;
  durationMs: number;
  songUrl?: string;
}
```

> **`coverUrl` must be a real, reachable image URL** — not a local path like `/cover.png` unless that
> file actually exists in your app. If the browser can't render it, the widget falls back to a
> built-in image. The default (no `fetchTrack`) uses a built-in remote image, so it works out of the box.

## Spotify Integration

The widget never talks to Spotify directly you pass a `fetchTrack` function, and the widget polls
it. Spotify credentials must stay on the server, so you need an API endpoint. Full setup:

### 1. Create a Spotify app

1. Go to the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) and log in.
2. Click **Create App**, give it a name and description.
3. Copy the **Client ID** and **Client Secret** from the app's settings page.

### 2. Add a Redirect (Callback) URI

In your app's **Settings → Redirect URIs**, add the callback URL you'll use for the one-time
authorization. It must match **exactly** what your code sends (scheme, host, port, path, trailing slash).

- Local development: `http://localhost:3000/api/spotify/callback`
  (or `http://127.0.0.1:3000/api/spotify/callback` — loopback HTTP is allowed)
- Production: `https://yourdomain.com/api/spotify/callback`
  (Spotify requires HTTPS for all non-loopback redirect URIs)

### 3. Get an authorization code

Open this URL in your browser, replacing `CLIENT_ID` and the redirect URI with your own
(the redirect URI must be URL-encoded and match step 2 exactly):

```
https://accounts.spotify.com/authorize?client_id=CLIENT_ID&response_type=code&redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fspotify%2Fcallback&scope=user-read-currently-playing%20user-read-recently-played
```

Approve access. Spotify redirects you to your callback URL with a `?code=...` query param copy that code.

### 4. Exchange the code for a refresh token

```bash
# base64 encode "client_id:client_secret"  ->  echo -n "id:secret" | base64
curl -X POST https://accounts.spotify.com/api/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -H "Authorization: Basic BASE64_OF_CLIENT_ID_COLON_CLIENT_SECRET" \
  -d "grant_type=authorization_code" \
  -d "code=PASTE_CODE_HERE" \
  -d "redirect_uri=http://localhost:3000/api/spotify/callback"
```

The response contains a `refresh_token` store it, it never expires (until revoked).

### 5. Set environment variables

```bash
SPOTIFY_CLIENT_ID=your_client_id
SPOTIFY_CLIENT_SECRET=your_client_secret
SPOTIFY_REFRESH_TOKEN=your_refresh_token
```

### 6. Add the server endpoint

Ready-made examples live in the package's [`examples/`](./examples) folder:

- **Next.js (App Router)** — [`examples/spotify-nextjs.ts`](./examples/spotify-nextjs.ts):
  save as `app/api/spotify/route.ts`
- **TanStack Start** — [`examples/spotify-tanstack-start.ts`](./examples/spotify-tanstack-start.ts):
  a `createServerFn` you can call straight from the client

Both handle token refresh, currently-playing lookup, and recently-played fallback.

### 7. Wire it up

```tsx
// Next.js / any REST endpoint
const fetchTrack = async () => {
  const res = await fetch("/api/spotify");
  return res.json();
};

// TanStack Start — call the server function directly
import { getSpotifyTrack } from "./server/spotify";
const fetchTrack = () => getSpotifyTrack();

<ScrollWidget fetchTrack={fetchTrack} pollInterval={5000} />;
```

## Using it without Spotify

`fetchTrack` is optional. Without it, the widget renders `fallbackTrack` supply your own to make
the expanded card show whatever you like:

```tsx
<ScrollWidget
  fallbackTrack={{
    isPlaying: false,
    title: "My Mixtape",
    artist: "DJ Me",
    coverUrl: "/cover.jpg",
    progressMs: 0,
    durationMs: 180000,
  }}
/>
```

## Styling notes

- The package ships a **precompiled** stylesheet (`dist/index.css`). Every class is **`rsw-` prefixed**
  (and preflight is disabled), so it cannot clobber or collide with your app's classes — even if you
  already use Tailwind or happen to have classes named `hidden`, `fixed`, `flex`, `border`, etc.
- Works with React 18 and 19, client components only (`"use client"` banner included for Next.js App Router).

## License

MIT
