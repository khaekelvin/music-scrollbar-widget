/**
 * Spotify route handler for Next.js (App Router).
 * Save as: app/api/spotify/route.ts
 *
 * Required environment variables (.env.local):
 *   SPOTIFY_CLIENT_ID=your_client_id
 *   SPOTIFY_CLIENT_SECRET=your_client_secret
 *   SPOTIFY_REFRESH_TOKEN=your_refresh_token
 *
 * Then on the client:
 *   const fetchTrack = async () => (await fetch("/api/spotify")).json();
 *   <ScrollWidget fetchTrack={fetchTrack} />
 *
 * See README.md "Spotify Integration" for how to obtain the refresh token
 * (Spotify Dashboard app + Authorization Code flow + redirect/callback URI).
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const TOKEN_URL = "https://accounts.spotify.com/api/token";
const NOW_PLAYING_URL = "https://api.spotify.com/v1/me/player/currently-playing";
const RECENTLY_PLAYED_URL =
  "https://api.spotify.com/v1/me/player/recently-played?limit=1";

async function getAccessToken(): Promise<string> {
  const creds = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
  ).toString("base64");

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${creds}`,
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: process.env.SPOTIFY_REFRESH_TOKEN!,
    }),
    cache: "no-store",
  });

  const data = await res.json();
  return data.access_token;
}

export async function GET() {
  try {
    const accessToken = await getAccessToken();
    const headers = { Authorization: `Bearer ${accessToken}` };

    const response = await fetch(NOW_PLAYING_URL, { headers, cache: "no-store" });

    if (response.status === 204 || response.status > 400) {
      // Nothing playing right now -> fall back to most recently played track
      const recentRes = await fetch(RECENTLY_PLAYED_URL, {
        headers,
        cache: "no-store",
      });
      const recentData = await recentRes.json();
      const item = recentData.items?.[0]?.track;
      return NextResponse.json({
        isPlaying: false,
        title: item?.name ?? "No Track Playing",
        artist: item?.artists?.map((a: any) => a.name).join(", ") ?? "Artist",
        album: item?.album?.name ?? "",
        coverUrl: item?.album?.images?.[0]?.url ?? "/fallback-cover.png",
        progressMs: 0,
        durationMs: item?.duration_ms ?? 180000,
      });
    }

    const data = await response.json();
    return NextResponse.json({
      isPlaying: data.is_playing,
      title: data.item?.name,
      artist: data.item?.artists?.map((a: any) => a.name).join(", "),
      album: data.item?.album?.name,
      coverUrl: data.item?.album?.images?.[0]?.url,
      progressMs: data.progress_ms ?? 0,
      durationMs: data.item?.duration_ms ?? 180000,
      songUrl: data.item?.external_urls?.spotify,
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch track" }, { status: 500 });
  }
}
