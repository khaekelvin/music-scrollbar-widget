import React from 'react';

interface SpotifyTrack {
    isPlaying: boolean;
    title: string;
    artist: string;
    album?: string;
    coverUrl: string;
    progressMs: number;
    durationMs: number;
    songUrl?: string;
}
interface ScrollWidgetProps {
    /** Theme mode: 'dark' or 'light' */
    theme?: "dark" | "light";
    /** Callback triggered when user clicks theme toggle */
    onToggleTheme?: () => void;
    /** Custom track data fetcher function (returns SpotifyTrack) */
    fetchTrack?: () => Promise<SpotifyTrack>;
    /** Polling interval in milliseconds (default: 5000) */
    pollInterval?: number;
    /** Fallback track when fetch fails or is inactive */
    fallbackTrack?: SpotifyTrack;
    /** Custom position offset from top of viewport in px (default: 16) */
    topOffset?: number;
    /** Custom position offset from right edge in px (default: 4) */
    rightOffset?: number;
    /** Hide widget on mobile viewports (default: true) */
    hideOnMobile?: boolean;
}
declare const ScrollWidget: React.FC<ScrollWidgetProps>;

export { ScrollWidget, type ScrollWidgetProps, type SpotifyTrack };
