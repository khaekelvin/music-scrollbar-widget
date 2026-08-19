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
interface ScrollWidgetColors {
    /** Container background */
    containerBg: string;
    /** Container foreground (titles, text) */
    containerFg: string;
    /** Container border color */
    containerBorder: string;
    /** Container border color on hover (collapsed pill) */
    containerHoverBorder: string;
    /** Theme toggle button background */
    toggleBg: string;
    /** Theme toggle icon color */
    toggleFg: string;
    /** Secondary text color (artist name) */
    artistText: string;
    /** Background behind the cover image while it loads */
    placeholderBg: string;
    /** Progress bar track color */
    trackBg: string;
    /** Progress bar fill color */
    progressFill: string;
}
interface ScrollWidgetProps {
    /** Theme mode: 'dark' or 'light'. When omitted the widget manages its own toggle. */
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
    /** Custom colors per theme mode (partial overrides of the defaults) */
    colors?: {
        dark?: Partial<ScrollWidgetColors>;
        light?: Partial<ScrollWidgetColors>;
    };
    /** Extra class names applied to the root element */
    className?: string;
}
declare const ScrollWidget: React.FC<ScrollWidgetProps>;

export { ScrollWidget, type ScrollWidgetColors, type ScrollWidgetProps, type SpotifyTrack };
