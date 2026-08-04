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

export interface ScrollWidgetProps {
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

const DEFAULT_FALLBACK: SpotifyTrack = {
  isPlaying: false,
  title: "Pink + White",
  artist: "Frank Ocean",
  album: "Blonde",
  coverUrl: "/frank-ocean-blonde-cover.png",
  progressMs: 0,
  durationMs: 184000,
};

export const ScrollWidget: React.FC<ScrollWidgetProps> = ({
  theme = "dark",
  onToggleTheme,
  fetchTrack,
  pollInterval = 5000,
  fallbackTrack = DEFAULT_FALLBACK,
  topOffset = 16,
  rightOffset = 4,
  hideOnMobile = true,
}) => {
  const isDark = theme === "dark";
  const [isExpanded, setIsExpanded] = useState(false);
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
        hideOnMobile ? "hidden md:block" : "block"
      } fixed z-50 select-none transition-transform duration-150 ease-out`}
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
        className={`group relative shadow-2xl overflow-hidden origin-top-right transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isDark
            ? "bg-white text-black border border-black/10"
            : "bg-black text-white border border-white/10"
        } ${
          isExpanded
            ? "w-[250px] h-[320px] rounded-[24px] p-4 cursor-default"
            : "w-[38px] h-[130px] rounded-[20px] p-1 cursor-pointer hover:border-black/20"
        }`}
      >
        {/* COLLAPSED PILL VIEW */}
        <div
          className={`w-full h-full flex flex-col items-center justify-between origin-top-right transition-all duration-300 ${
            isExpanded
              ? "opacity-0 scale-90 pointer-events-none absolute inset-0 p-1"
              : "opacity-100 scale-100"
          }`}
        >
          {/* Theme Toggle Button */}
          <button
            type="button"
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleTheme?.();
            }}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform active:scale-90 shrink-0 cursor-pointer z-10 shadow-sm ${
              isDark ? "bg-black text-white" : "bg-white text-black"
            }`}
          >
            {isDark ? (
              <Moon className="w-3.5 h-3.5 text-white stroke-[2.2]" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-black stroke-[2.2]" />
            )}
          </button>

          {/* Equalizer Bar Visualizer */}
          <div className="w-full flex-1 flex flex-col items-center justify-start pt-1.5">
            <div className="w-7 h-[18px] bg-transparent rounded-full flex items-center justify-center gap-[2.5px] px-1 transition-transform group-hover:scale-110">
              {[
                { dur: "1.8s", delay: "0s" },
                { dur: "2.4s", delay: "0.3s" },
                { dur: "1.6s", delay: "0.6s" },
                { dur: "2.1s", delay: "0.2s" },
              ].map((bar, idx) => (
                <span
                  key={idx}
                  className="w-[2.5px] h-full rounded-full animate-visualizer-bar"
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
          <div className="flex flex-col items-center justify-center text-center py-0.5 shrink-0 w-full overflow-hidden">
            <span
              className="text-[8.5px] font-extrabold tracking-tighter leading-none transition-colors duration-300"
              style={{ color: coverColors[0] || "#3b82f6" }}
            >
              {timeString.time}
            </span>
            <span
              className="text-[7px] font-bold uppercase tracking-widest leading-none mt-0.5 opacity-80 transition-colors duration-300"
              style={{ color: coverColors[1] || coverColors[0] || "#3b82f6" }}
            >
              {timeString.period}
            </span>
          </div>
        </div>

        {/* EXPANDED PLAYER VIEW */}
        <div
          className={`w-full h-full flex flex-col justify-between origin-top-right transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            isExpanded
              ? "opacity-100 scale-100 delay-100"
              : "opacity-0 scale-95 pointer-events-none absolute inset-0 p-4"
          }`}
        >
          {/* Full Cover Image */}
          <div className="w-full aspect-square rounded-2xl relative shadow-md overflow-hidden bg-zinc-900">
            <img
              src={spotifyTrack.coverUrl}
              alt={spotifyTrack.title}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.currentTarget.src =
                  "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=600&auto=format&fit=crop";
              }}
            />
          </div>

          {/* Track Information & Waveform */}
          <div className="flex items-end justify-between px-0.5 mt-0.5">
            <div className="flex flex-col leading-tight overflow-hidden mr-2">
              <h4
                className={`text-sm font-bold tracking-tight truncate max-w-[130px] ${
                  isDark ? "text-black" : "text-white"
                }`}
              >
                {spotifyTrack.title}
              </h4>
              <p
                className={`text-xs font-medium mt-0.5 truncate max-w-[130px] ${
                  isDark ? "text-zinc-600" : "text-zinc-400"
                }`}
              >
                {spotifyTrack.artist}
              </p>
            </div>

            {/* Soundwave Bar Equalizer */}
            <div className="flex items-center gap-[2.5px] h-7 px-0.5 mb-0.5">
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
                  className="w-[2.5px] rounded-full animate-visualizer-bar transition-all duration-300"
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
          <div className="w-full flex flex-col px-0.5 mt-1 pb-1">
            <div
              className={`w-full h-[3px] rounded-full relative overflow-hidden pointer-events-none select-none ${
                isDark ? "bg-zinc-200" : "bg-zinc-800"
              }`}
            >
              <div
                className={`h-full rounded-full transition-all duration-150 ${
                  isDark ? "bg-black" : "bg-white"
                }`}
                style={{ width: `${audioProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
