# music-scrollbar-widget

A sleek, scroll-bound **Dynamic Island** widget for React. It rides the right edge of the viewport
in sync with your scroll position — a compact pill showing a theme toggle, an animated equalizer
fed by colors sampled from album art, and a live clock. Click it and it morphs into a full
Spotify media player card.

**Use it as your site's scrollbar** — pair it with hidden native scrollbars (one CSS rule, shown below).

- Scroll-bound dynamic position along the viewport Y-axis
- Dynamic Island morph: `38px × 130px` pill → `250px × 320px` player card (cubic-bezier easing)
- CORS-safe palette extraction (image fetched as Blob, sampled on a 4×4 offscreen canvas)
- Theme contrast shield (relative luminance `0.299R + 0.587G + 0.114B`) keeps colors readable on white/black
- Pure-CSS equalizer bars driven by `--bar-duration` custom properties
- Live 12-hour clock with AM/PM
- Pluggable Spotify data source (server function or REST polling)
- **Zero styling setup for consumers** — ships precompiled CSS, no Tailwind required

## Installation

```bash
npm install music-scrollbar-widget
```

`lucide-react` is installed automatically as a dependency. `react` / `react-dom` 18 or 19 are peer dependencies.

## Quick Start

```tsx
import { useState } from "react";
import { ScrollWidget } from "music-scrollbar-widget";
import "music-scrollbar-widget/styles.css"; // required once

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
      {/* ...your app */}
    </>
  );
}
```

That's it — the widget appears fixed to the right edge of the viewport and travels down as you scroll.

## Use it as your scrollbar (hide the native one)

To let the widget fully replace the browser scrollbar, hide the native scrollbar in your global CSS.
The page remains scrollable — only the visual bar is removed:

```css
/* globals.css */
html {
  scrollbar-width: none; /* Firefox */
  -ms-overflow-style: none; /* IE / legacy Edge */
}
html::-webkit-scrollbar {
  display: none; /* Chrome, Safari, Edge */
}
```

Tailwind users can drop the same snippet into the file where their `@tailwind` directives live.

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

### `SpotifyTrack`

```ts
interface SpotifyTrack {
  isPlaying: boolean;
  title: string;
  artist: string;
  album?: string;
  coverUrl: string; // any image URL — palette extraction is CORS-safe
  progressMs: number;
  durationMs: number;
  songUrl?: string;
}
```

## Spotify Integration

The widget never talks to Spotify directly — you pass a `fetchTrack` function, and the widget polls
it. Spotify credentials must stay on the server, so you need a tiny API endpoint. Full setup:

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

### 3. Get an authorization code (one-time)

Open this URL in your browser, replacing `CLIENT_ID` and the redirect URI with your own
(the redirect URI must be URL-encoded and match step 2 exactly):

```
https://accounts.spotify.com/authorize?client_id=CLIENT_ID&response_type=code&redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fspotify%2Fcallback&scope=user-read-currently-playing%20user-read-recently-played
```

Approve access. Spotify redirects you to your callback URL with a `?code=...` query param — copy that code.

### 4. Exchange the code for a refresh token (one-time)

```bash
# base64 encode "client_id:client_secret"  ->  echo -n "id:secret" | base64
curl -X POST https://accounts.spotify.com/api/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -H "Authorization: Basic BASE64_OF_CLIENT_ID_COLON_CLIENT_SECRET" \
  -d "grant_type=authorization_code" \
  -d "code=PASTE_CODE_HERE" \
  -d "redirect_uri=http://localhost:3000/api/spotify/callback"
```

The response contains a `refresh_token` — store it, it never expires (until revoked).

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

`fetchTrack` is optional. Without it, the widget renders `fallbackTrack` — supply your own to make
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

- The package ships a **precompiled** stylesheet (`dist/index.css`) containing only the utilities
  the component uses — no preflight/reset, so it cannot clobber your app's styles.
- Works with React 18 and 19, client components only (`"use client"` banner included for Next.js App Router).

## License

MIT
