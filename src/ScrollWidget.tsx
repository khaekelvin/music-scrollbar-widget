import React, { useState, useEffect, useRef, useMemo } from "react";
import { Sun, Moon } from "lucide-react";

export interface SpotifyTrack {
  isPlaying: boolean;
  title: string;
  artist: string;
  album?: string;
  coverUrl: string;
  progressMs: number;
  durationMs: number;
  songUrl?: string;
}

export interface ScrollWidgetColors {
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

export interface ScrollWidgetProps {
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

const DEFAULT_DARK: ScrollWidgetColors = {
  containerBg: "#ffffff",
  containerFg: "#000000",
  containerBorder: "rgba(0, 0, 0, 0.1)",
  containerHoverBorder: "rgba(0, 0, 0, 0.2)",
  toggleBg: "#000000",
  toggleFg: "#ffffff",
  artistText: "#52525b",
  placeholderBg: "#18181b",
  trackBg: "#e4e4e7",
  progressFill: "#000000",
};

const DEFAULT_LIGHT: ScrollWidgetColors = {
  containerBg: "#000000",
  containerFg: "#ffffff",
  containerBorder: "rgba(255, 255, 255, 0.1)",
  containerHoverBorder: "rgba(255, 255, 255, 0.2)",
  toggleBg: "#ffffff",
  toggleFg: "#000000",
  artistText: "#a1a1aa",
  placeholderBg: "#18181b",
  trackBg: "#27272a",
  progressFill: "#ffffff",
};

const FALLBACK_COVER_URL =
  "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=600&auto=format&fit=crop";

const DEFAULT_FALLBACK: SpotifyTrack = {
  isPlaying: false,
  title: "Pink + White",
  artist: "Frank Ocean",
  album: "Blonde",
  coverUrl: FALLBACK_COVER_URL,
  progressMs: 0,
  durationMs: 184000,
};

export const ScrollWidget: React.FC<ScrollWidgetProps> = ({
  theme,
  onToggleTheme,
  fetchTrack,
  pollInterval = 5000,
  fallbackTrack = DEFAULT_FALLBACK,
  topOffset = 16,
  rightOffset = 4,
  hideOnMobile = true,
  colors,
  className,
}) => {
  // Theme is controlled when the consumer passes `theme`; otherwise the widget
  // manages its own dark/light toggle so it works out of the box.
  const isThemeControlled = theme !== undefined;
  const [internalTheme, setInternalTheme] = useState<"dark" | "light">("dark");
  const resolvedTheme = isThemeControlled ? theme : internalTheme;
  const isDark = resolvedTheme === "dark";

  const [isExpanded, setIsExpanded] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [spotifyTrack, setSpotifyTrack] = useState<SpotifyTrack>(fallbackTrack);
  const [audioProgress, setAudioProgress] = useState(35);
  const [timeString, setTimeString] = useState({ time: "12:00", period: "AM" });
  const [scrollProgress, setScrollProgress] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(
    typeof window !== "undefined" ? window.innerHeight : 800
  );
  const [rawColors, setRawColors] = useState<Array<{ r: number; g: number; b: number }>>([
    { r: 52, g: 211, b: 153 }, // emerald-400
    { r: 45, g: 212, b: 191 }, // teal-400
    { r: 251, g: 191, b: 36 }, // amber-400
  ]);

  const containerRef = useRef<HTMLDivElement | null>(null);

  const palette = useMemo<ScrollWidgetColors>(() => {
    const base = isDark ? DEFAULT_DARK : DEFAULT_LIGHT;
    const override = isDark ? colors?.dark : colors?.light;
    return override ? { ...base, ...override } : base;
  }, [isDark, colors]);

  const handleToggleTheme = () => {
    if (isThemeControlled) {
      onToggleTheme?.();
    } else {
      setInternalTheme((t) => (t === "dark" ? "light" : "dark"));
    }
  };

  // 1. Theme Contrast Shield: Auto-adjust luminance for readability on white/black component backgrounds
  const coverColors = useMemo(() => {
    return rawColors.map(({ r, g, b }) => {
      const brightness = 0.299 * r + 0.587 * g + 0.114 * b;
      if (isDark) {
        // Dark theme: Component container is WHITE.
        // If color is too light (brightness > 190), darken so lines stand out on white.
        if (brightness > 190) {
          const scale = 160 / Math.max(brightness, 1);
          return `rgb(${Math.floor(r * scale)}, ${Math.floor(g * scale)}, ${Math.floor(b * scale)})`;
        }
      } else {
        // Light theme: Component container is BLACK.
        // If color is too dark (brightness < 70), brighten so lines stand out on black.
        if (brightness < 70) {
          const minVal = 95;
          return `rgb(${Math.max(r, minVal)}, ${Math.max(g, minVal)}, ${Math.max(b, minVal)})`;
        }
      }
      return `rgb(${r}, ${g}, ${b})`;
    });
  }, [rawColors, isDark]);

  // 2. CORS-Safe Canvas Palette Extractor (Fetches image as Blob)
  useEffect(() => {
    if (!spotifyTrack.coverUrl) return;
    let active = true;
    let objectUrl: string | null = null;

    fetch(spotifyTrack.coverUrl)
      .then((res) => res.blob())
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        const img = new Image();
        img.onload = () => {
          if (!active) return;
          try {
            const canvas = document.createElement("canvas");
            canvas.width = 4;
            canvas.height = 4;
            const ctx = canvas.getContext("2d");
            if (!ctx) return;
            ctx.drawImage(img, 0, 0, 4, 4);
            const data = ctx.getImageData(0, 0, 4, 4).data;
            const extracted: Array<{ r: number; g: number; b: number }> = [];
            const sampleOffsets = [0, 3 * 4, 7 * 4, 11 * 4, 15 * 4];
            for (const offset of sampleOffsets) {
              const r = data[offset];
              const g = data[offset + 1];
              const b = data[offset + 2];
              const a = data[offset + 3];
              if (a > 0) {
                extracted.push({ r, g, b });
              }
            }
            if (extracted.length >= 3 && active) {
              setRawColors(extracted);
            }
          } catch {
            // Keep current fallback colors on error
          }
        };
        img.src = objectUrl;
      })
      .catch(() => {
        // Keep current fallback colors on fetch failure
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [spotifyTrack.coverUrl]);

  // 3. Live 12-Hour Clock Engine
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      let hours = now.getHours();
      const minutes = now.getMinutes();
      const period = hours >= 12 ? "PM" : "AM";
      hours = hours % 12 || 12;
      const formattedHours = hours < 10 ? `0${hours}` : `${hours}`;
      const formattedMinutes = minutes < 10 ? `0${minutes}` : `${minutes}`;
      setTimeString({
        time: `${formattedHours}:${formattedMinutes}`,
        period,
      });
    };
    updateTime();
    const interval = setInterval(updateTime, 10000);
    return () => clearInterval(interval);
  }, []);

  // 4. Viewport Scroll Position Tracking
  useEffect(() => {
    const handleScroll = () => {
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight <= 0) {
        setScrollProgress(0);
        return;
      }
      const currentScroll = window.scrollY;
      const progress = Math.min(Math.max(currentScroll / totalHeight, 0), 1);
      setScrollProgress(progress);
      setViewportHeight(window.innerHeight);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    handleScroll();
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  // 5. Close on Outside Click
  useEffect(() => {
    if (!isExpanded) return;
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsExpanded(false);
      }
    };
    document.addEventListener("pointerdown", handleClickOutside);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside);
    };
  }, [isExpanded]);

  // 6. Live Track Polling
  useEffect(() => {
    if (!fetchTrack) return;
    const executeFetch = async () => {
      try {
        const data = await fetchTrack();
        if (data && data.title) {
          setSpotifyTrack(data);
          if (data.durationMs > 0 && data.progressMs > 0) {
            setAudioProgress(Math.round((data.progressMs / data.durationMs) * 100));
          }
        }
      } catch {
        // Retain current track
      }
    };
    executeFetch();
    const interval = setInterval(executeFetch, pollInterval);
    return () => clearInterval(interval);
  }, [fetchTrack, pollInterval]);

  const widgetHeight = isExpanded ? 320 : 130;
  const maxTravel = Math.max(0, viewportHeight - widgetHeight - topOffset * 2);
  const translateY = scrollProgress * maxTravel;

  return (
    <aside
      aria-label="Floating Media Player Widget"
      className={`${
        hideOnMobile ? "rsw-hidden md:rsw-block" : "rsw-block"
      } rsw-fixed rsw-z-50 rsw-select-none rsw-transition-transform rsw-duration-150 rsw-ease-out ${
        className ?? ""
      }`}
      style={{
        top: `${topOffset}px`,
        right: `${rightOffset}px`,
        transform: `translateY(${translateY}px)`,
      }}
    >
      {/* Morphing Dynamic Container */}
      <div
        ref={containerRef}
        onClick={() => !isExpanded && setIsExpanded(true)}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`rsw-group rsw-relative rsw-shadow-2xl rsw-overflow-hidden rsw-origin-top-right rsw-transition-all rsw-duration-500 rsw-ease-[cubic-bezier(0.16,1,0.3,1)] rsw-border ${
          isExpanded
            ? "rsw-w-[250px] rsw-h-[320px] rsw-rounded-[24px] rsw-p-4 rsw-cursor-default"
            : "rsw-w-[38px] rsw-h-[130px] rsw-rounded-[20px] rsw-p-1 rsw-cursor-pointer"
        }`}
        style={{
          background: palette.containerBg,
          color: palette.containerFg,
          borderColor: isHovered ? palette.containerHoverBorder : palette.containerBorder,
        }}
      >
        {/* COLLAPSED PILL VIEW */}
        <div
          className={`rsw-w-full rsw-h-full rsw-flex rsw-flex-col rsw-items-center rsw-justify-between rsw-origin-top-right rsw-transition-all rsw-duration-300 ${
            isExpanded
              ? "rsw-opacity-0 rsw-scale-90 rsw-pointer-events-none rsw-absolute rsw-inset-0 rsw-p-1"
              : "rsw-opacity-100 rsw-scale-100"
          }`}
        >
          {/* Theme Toggle Button */}
          <button
            type="button"
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleToggleTheme();
            }}
            className="rsw-w-7 rsw-h-7 rsw-rounded-full rsw-flex rsw-items-center rsw-justify-center rsw-transition-transform active:rsw-scale-90 rsw-shrink-0 rsw-cursor-pointer rsw-z-10 rsw-shadow-sm"
            style={{ background: palette.toggleBg, color: palette.toggleFg }}
          >
            {isDark ? (
              <Moon className="rsw-w-3.5 rsw-h-3.5 rsw-stroke-[2.2]" style={{ color: palette.toggleFg }} />
            ) : (
              <Sun className="rsw-w-3.5 rsw-h-3.5 rsw-stroke-[2.2]" style={{ color: palette.toggleFg }} />
            )}
          </button>

          {/* Equalizer Bar Visualizer */}
          <div className="rsw-w-full rsw-flex-1 rsw-flex rsw-flex-col rsw-items-center rsw-justify-start rsw-pt-1.5">
            <div className="rsw-w-7 rsw-h-[18px] rsw-bg-transparent rsw-rounded-full rsw-flex rsw-items-center rsw-justify-center rsw-gap-[2.5px] rsw-px-1 rsw-transition-transform group-hover:rsw-scale-110">
              {[
                { dur: "1.8s", delay: "0s" },
                { dur: "2.4s", delay: "0.3s" },
                { dur: "1.6s", delay: "0.6s" },
                { dur: "2.1s", delay: "0.2s" },
              ].map((bar, idx) => (
                <span
                  key={idx}
                  className="rsw-w-[2.5px] rsw-h-full rsw-rounded-full rsw-animate-visualizer-bar"
                  style={
                    {
                      background: `linear-gradient(to top, ${coverColors[idx % coverColors.length]}, ${coverColors[(idx + 1) % coverColors.length]}, ${coverColors[(idx + 2) % coverColors.length]})`,
                      "--bar-duration": bar.dur,
                      animationDelay: bar.delay,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          </div>

          {/* Bottom Live Clock */}
          <div className="rsw-flex rsw-flex-col rsw-items-center rsw-justify-center rsw-text-center rsw-py-0.5 rsw-shrink-0 rsw-w-full rsw-overflow-hidden">
            <span
              className="rsw-text-[8.5px] rsw-font-extrabold rsw-tracking-tighter rsw-leading-none rsw-transition-colors rsw-duration-300"
              style={{ color: coverColors[0] || "#3b82f6" }}
            >
              {timeString.time}
            </span>
            <span
              className="rsw-text-[7px] rsw-font-bold rsw-uppercase rsw-tracking-widest rsw-leading-none rsw-mt-0.5 rsw-opacity-80 rsw-transition-colors rsw-duration-300"
              style={{ color: coverColors[1] || coverColors[0] || "#3b82f6" }}
            >
              {timeString.period}
            </span>
          </div>
        </div>

        {/* EXPANDED PLAYER VIEW */}
        <div
          className={`rsw-w-full rsw-h-full rsw-flex rsw-flex-col rsw-justify-between rsw-origin-top-right rsw-transition-all rsw-duration-400 rsw-ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isExpanded
              ? "rsw-opacity-100 rsw-scale-100 rsw-delay-100"
              : "rsw-opacity-0 rsw-scale-95 rsw-pointer-events-none rsw-absolute rsw-inset-0 rsw-p-4"
          }`}
        >
          {/* Full Cover Image */}
          <div
            className="rsw-w-full rsw-aspect-square rsw-rounded-2xl rsw-relative rsw-shadow-md rsw-overflow-hidden"
            style={{ background: palette.placeholderBg }}
          >
            <img
              src={spotifyTrack.coverUrl}
              alt={spotifyTrack.title}
              className="rsw-w-full rsw-h-full rsw-object-cover"
              onError={(e) => {
                if (e.currentTarget.src === FALLBACK_COVER_URL) return;
                e.currentTarget.src = FALLBACK_COVER_URL;
              }}
            />
          </div>

          {/* Track Information & Waveform */}
          <div className="rsw-flex rsw-items-end rsw-justify-between rsw-px-0.5 rsw-mt-0.5">
            <div className="rsw-flex rsw-flex-col rsw-leading-tight rsw-overflow-hidden rsw-mr-2">
              <h4
                className="rsw-text-sm rsw-font-bold rsw-tracking-tight rsw-truncate rsw-max-w-[130px]"
                style={{ color: palette.containerFg }}
              >
                {spotifyTrack.title}
              </h4>
              <p
                className="rsw-text-xs rsw-font-medium rsw-mt-0.5 rsw-truncate rsw-max-w-[130px]"
                style={{ color: palette.artistText }}
              >
                {spotifyTrack.artist}
              </p>
            </div>

            {/* Soundwave Bar Equalizer */}
            <div className="rsw-flex rsw-items-center rsw-gap-[2.5px] rsw-h-7 rsw-px-0.5 rsw-mb-0.5">
              {[
                { dur: "1.8s", delay: "0.0s" },
                { dur: "2.6s", delay: "0.2s" },
                { dur: "1.5s", delay: "0.5s" },
                { dur: "3.1s", delay: "0.1s" },
                { dur: "2.2s", delay: "0.4s" },
                { dur: "2.7s", delay: "0.1s" },
                { dur: "1.9s", delay: "0.6s" },
                { dur: "2.9s", delay: "0.3s" },
                { dur: "2.1s", delay: "0.7s" },
                { dur: "1.7s", delay: "0.2s" },
                { dur: "2.8s", delay: "0.4s" },
              ].map((bar, i) => (
                <span
                  key={i}
                  className="rsw-w-[2.5px] rsw-rounded-full rsw-animate-visualizer-bar rsw-transition-all rsw-duration-300"
                  style={
                    {
                      background: `linear-gradient(to top, ${coverColors[i % coverColors.length]}, ${coverColors[(i + 1) % coverColors.length]}, ${coverColors[(i + 2) % coverColors.length]})`,
                      "--bar-duration": bar.dur,
                      animationDelay: bar.delay,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          </div>

          {/* Timeline Progress Bar (Read-only) */}
          <div className="rsw-w-full rsw-flex rsw-flex-col rsw-px-0.5 rsw-mt-1 rsw-pb-1">
            <div
              className="rsw-w-full rsw-h-[3px] rsw-rounded-full rsw-relative rsw-overflow-hidden rsw-pointer-events-none rsw-select-none"
              style={{ background: palette.trackBg }}
            >
              <div
                className="rsw-h-full rsw-rounded-full rsw-transition-all rsw-duration-150"
                style={{ width: `${audioProgress}%`, background: palette.progressFill }}
              />
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
