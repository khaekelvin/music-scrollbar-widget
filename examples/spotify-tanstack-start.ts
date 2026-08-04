/**
 * Spotify server function for TanStack Start.
 *
 * Required environment variables (.env):
 *   SPOTIFY_CLIENT_ID=your_client_id
 *   SPOTIFY_CLIENT_SECRET=your_client_secret
 *   SPOTIFY_REFRESH_TOKEN=your_refresh_token
 *
 * See README.md "Spotify Integration" for how to obtain the refresh token
 * (Spotify Dashboard app + Authorization Code flow + redirect/callback URI).
 */
import { createServerFn } from "@tanstack/react-start";

export interface SpotifyTrackData {
  isPlaying: boolean;
  title: string;
  artist: string;
  album: string;
  coverUrl: string;
  progressMs: number;
  durationMs: number;
  songUrl?: string;
}

export const getSpotifyTrack = createServerFn({ method: "GET" }).handler(
  async (): Promise<SpotifyTrackData> => {
    const clientId = process.env.SPOTIFY_CLIENT_ID;
    const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
    const refreshToken = process.env.SPOTIFY_REFRESH_TOKEN;

    const creds = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

    const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${creds}`,
      },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken!,
      }),
    });
    const { access_token } = await tokenRes.json();

    const response = await fetch(
      "https://api.spotify.com/v1/me/player/currently-playing",
      { headers: { Authorization: `Bearer ${access_token}` } }
    );

    if (response.status === 204 || response.status > 400) {
      // Fallback to recently played
      const recentRes = await fetch(
        "https://api.spotify.com/v1/me/player/recently-played?limit=1",
        { headers: { Authorization: `Bearer ${access_token}` } }
      );
      const recentData = await recentRes.json();
      const item = recentData.items?.[0]?.track;
      return {
        isPlaying: false,
        title: item?.name || "No Track Playing",
        artist: item?.artists?.map((a: any) => a.name).join(", ") || "Artist",
        album: item?.album?.name || "",
        coverUrl: item?.album?.images?.[0]?.url || "/fallback-cover.png",
        progressMs: 0,
        durationMs: item?.duration_ms || 180000,
      };
    }

    const data = await response.json();
    return {
      isPlaying: data.is_playing,
      title: data.item?.name,
      artist: data.item?.artists?.map((a: any) => a.name).join(", "),
      album: data.item?.album?.name,
      coverUrl: data.item?.album?.images?.[0]?.url,
      progressMs: data.progress_ms || 0,
      durationMs: data.item?.duration_ms || 180000,
      songUrl: data.item?.external_urls?.spotify,
    };
  }
);
