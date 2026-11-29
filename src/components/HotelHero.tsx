import { ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type TouchEvent } from "react";
import { formatRate, type HotelFloor } from "../data/floors";

/**
 * The building view: photographs of Aurelia by day and by night, with every
 * storey made live.
 *
 * Mouse: hover a storey (or a row in the floor list) to light it, click to
 * go inside. Touch: tap to preview, tap again (or "Explore") to go inside,
 * swipe up and down on the hotel to step between floors. Keyboard: arrows
 * step, Enter goes in, Escape clears.
 *
 * Both photographs are framed so the hotel lands on the same spot on screen,
 * so switching between day and night reads as the light changing on one
 * building. Where a photograph does not reach the edge of the window, a
 * soft, blurred extension of it fills the gap.
 */

export type TimeOfDay = "day" | "night";
type Layout = "side" | "center";
type Rect = { left: number; top: number; width: number; height: number };

type Scene = {
  /** Size of the coordinate space used below (the source photograph). */
  w: number;
  h: number;
  src: string;
  srcSet: string;
  /** The same sizes as AVIF: about a third smaller at the same quality. */
  avifSrcSet: string;
  /** A small copy for the heavily blurred fill behind the photograph. */
  backdrop: string;
  alt: string;
  /** Each storey in true perspective: a front face and a side face that meet at
   *  the corner pier; floor lines rise toward the corner above eye level and
   *  fall toward it below. */
  storeys: Record<number, string>;
  centreY: Record<number, number>;
  /** The hotel's extent in the photograph. */
  hotel: { x0: number; x1: number; y0: number; y1: number; cx: number };
  /** Lamps that softly breathe (night only). */
  lamps: [x: number, y: number, r: number][];
};

const SCENES: Record<TimeOfDay, Scene> = {
  night: {
    w: 1365,
    h: 768,
    src: "/images/aurelia-hotel-2560.webp",
    srcSet: "/images/aurelia-hotel-2560.webp 2560w, /images/aurelia-hotel-3840.webp 3840w",
    avifSrcSet: "/images/aurelia-hotel-2560.avif 2560w, /images/aurelia-hotel-3840.avif 3840w",
    backdrop: "/images/aurelia-hotel-640.webp",
    alt: "Aurelia Milano at sunset: a six-storey travertine hotel with every window lit, on a lamp-lit terrace above Milan, the cathedral glowing against a violet and orange sky.",
    storeys: {
      5: "766,241 766,198 852,190 852,142 935,106 1018,95 1100,100 1192,140 1182,152 1234,196 1234,238 1115,219",
      4: "766,241 1115,219 1234,238 1234,300 1115,296 766,304",
      3: "766,304 1115,296 1234,300 1234,371 1115,371 766,371",
      2: "766,371 1115,371 1234,371 1234,433 1115,441 766,431",
      1: "766,431 1115,441 1234,433 1234,503 1115,520 766,497",
      0: "766,497 1115,520 1234,503 1234,578 1115,605 766,590",
    },
    centreY: { 5: 170, 4: 268, 3: 336, 2: 403, 1: 472, 0: 550 },
    hotel: { x0: 765, x1: 1236, y0: 94, y1: 608, cx: 1000 },
    lamps: [
      [614, 597, 9],
      [739, 621, 9],
      [929, 661, 10],
      [905, 548, 30],
      [327, 556, 7],
      [447, 556, 7],
      [1180, 584, 6],
    ],
  },
  day: {
    w: 1376,
    h: 768,
    src: "/images/aurelia-day-2560.webp",
    srcSet: "/images/aurelia-day-2560.webp 2560w, /images/aurelia-day-3840.webp 3840w",
    avifSrcSet: "/images/aurelia-day-2560.avif 2560w, /images/aurelia-day-3840.avif 3840w",
    backdrop: "/images/aurelia-day-640.webp",
    alt: "Aurelia Milano by day: a six-storey travertine hotel on a stone terrace above Milan, olive trees at the entrance, terracotta rooftops and the cathedral under a bright sky with summer clouds.",
    storeys: {
      5: "775,241 775,198 862,190 862,142 945,110 1030,94 1108,98 1205,138 1195,152 1245,196 1245,236 1128,219",
      4: "775,241 1128,219 1245,236 1245,300 1128,296 775,304",
      3: "775,304 1128,296 1245,300 1245,371 1128,371 775,371",
      2: "775,371 1128,371 1245,371 1245,433 1128,441 775,431",
      1: "775,431 1128,441 1245,433 1245,503 1128,520 775,497",
      0: "775,497 1128,520 1245,503 1245,578 1128,605 775,590",
    },
    centreY: { 5: 170, 4: 268, 3: 336, 2: 403, 1: 472, 0: 550 },
    hotel: { x0: 772, x1: 1249, y0: 91, y1: 606, cx: 1010 },
    lamps: [],
  },
};

/** Night framing (the reference): where the photograph sits in the frame. */
function frameNight(layout: Layout, W: number, H: number, band: { top: number; bottom: number }): Rect {
  const s = SCENES.night;
  const ratio = s.w / s.h;
  const hotelH = (s.hotel.y1 - s.hotel.y0) / s.h;
  if (layout === "side") {
    // Cover the frame, but never so large that the hotel loses its roof or
    // base (very wide windows).
    const fitHotel = ((H * 0.88) / hotelH) * ratio;
    const width = Math.min(Math.max(W, H * ratio), Math.max(fitHotel, H * ratio));
    const height = width / ratio;
    const hotelRight = (s.hotel.x1 / s.w) * width;
    const left = Math.max(W - width, Math.min(Math.max(0, W - width), W * 0.94 - hotelRight));
    const hotelMid = ((s.hotel.y0 + s.hotel.y1) / 2 / s.h) * height;
    const top = Math.min(0, Math.max(H - height, H * 0.5 - hotelMid));
    return { left, top, width, height };
  }
  // Fit the hotel into the free band between the title and the floor chips.
  const hotelW = (s.hotel.x1 - s.hotel.x0) / s.w;
  const bandH = Math.max(160, band.bottom - band.top);
  const width = Math.max(W, Math.min((W * 0.9) / hotelW, (bandH / hotelH) * ratio));
  const height = width / ratio;
  const top = band.top + (bandH - hotelH * height) / 2 - (s.hotel.y0 / s.h) * height;
  const left = Math.min(0, Math.max(W - width, W / 2 - (s.hotel.cx / s.w) * width));
  return { left, top, width, height };
}

/** Frame any scene so its hotel matches the night hotel's place and height. */
function frameMatching(scene: Scene, night: Rect): Rect {
  const n = SCENES.night;
  const hotelPxH = ((n.hotel.y1 - n.hotel.y0) / n.h) * night.height;
  const cx = night.left + (n.hotel.cx / n.w) * night.width;
  const cy = night.top + ((n.hotel.y0 + n.hotel.y1) / 2 / n.h) * night.height;
  const height = hotelPxH / ((scene.hotel.y1 - scene.hotel.y0) / scene.h);
  const width = height * (scene.w / scene.h);
  return {
    left: cx - (scene.hotel.cx / scene.w) * width,
    top: cy - ((scene.hotel.y0 + scene.hotel.y1) / 2 / scene.h) * height,
    width,
    height,
  };
}

/** Feather every edge of the photograph that stops short of the frame. */
function edgeMask(rect: Rect, W: number, H: number, layout: Layout): CSSProperties {
  const fade = (inside: boolean, size: number) => (inside ? `${Math.round(size)}px` : "0px");
  const fx = Math.min(rect.width * 0.14, 160);
  const fy = Math.min(rect.height * 0.14, 140);
  const left = fade(rect.left > 1, fx);
  const right = fade(rect.left + rect.width < W - 1, fx);
  const top = layout === "center" ? `${Math.round(rect.height * 0.14)}px` : fade(rect.top > 1, fy);
  const bottom = layout === "center" ? `${Math.round(rect.height * 0.14)}px` : fade(rect.top + rect.height < H - 1, fy);
  if ([left, right, top, bottom].every((v) => v === "0px")) return {};
  const image = [
    `linear-gradient(90deg, transparent 0, #000 ${left}, #000 calc(100% - ${right}), transparent 100%)`,
    `linear-gradient(180deg, transparent 0, #000 ${top}, #000 calc(100% - ${bottom}), transparent 100%)`,
  ].join(", ");
  return {
    WebkitMaskImage: image,
    maskImage: image,
    WebkitMaskComposite: "source-in",
    maskComposite: "intersect",
  } as CSSProperties;
}

const label = (floor: HotelFloor) => (floor.id === 0 ? "G" : String(floor.id).padStart(2, "0"));

function SceneLayer({
  time,
  active,
  load,
  rect,
  frameSize,
  layout,
  floors,
  lit,
  selectedFloor,
  onPointer,
  onHover,
  onActivate,
}: {
  time: TimeOfDay;
  active: boolean;
  /** False until this photograph is wanted, so it costs nothing before then. */
  load: boolean;
  rect: Rect;
  frameSize: { W: number; H: number };
  layout: Layout;
  floors: HotelFloor[];
  lit: number | null;
  selectedFloor: number | null;
  onPointer: (type: string) => void;
  onHover: (floorId: number | null) => void;
  onActivate: (floorId: number) => void;
}) {
  const s = SCENES[time];
  const covers =
    rect.left <= 1 && rect.top <= 1 && rect.left + rect.width >= frameSize.W - 1 && rect.top + rect.height >= frameSize.H - 1;
  const stageStyle: CSSProperties = {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    ...edgeMask(rect, frameSize.W, frameSize.H, layout),
    transformOrigin:
      selectedFloor !== null
        ? `${(s.hotel.cx / s.w) * 100}% ${(s.centreY[selectedFloor] / s.h) * 100}%`
        : undefined,
  };
  return (
    <div className={`hh-scene hh-scene--${time}${active ? " is-active" : ""}`} aria-hidden={!active}>
      {/* A soft, blurred extension of the photograph fills any gap. */}
      {!covers && load && (
        <div className="hh-backdrop" style={{ backgroundImage: `url(${s.backdrop})` }} />
      )}
      <div className="hh-stage" style={stageStyle}>
        <div className="hh-inner">
          {load && (
            <picture>
              <source type="image/avif" srcSet={s.avifSrcSet} sizes={`${Math.round(rect.width)}px`} />
              <img
                className="hh-photo"
                src={s.src}
                srcSet={s.srcSet}
                sizes={`${Math.round(rect.width)}px`}
                width={s.w}
                height={s.h}
                alt={active ? s.alt : ""}
                draggable={false}
                decoding="async"
                {...{ fetchpriority: active ? "high" : "low" }}
              />
            </picture>
          )}
          <svg className="hh-overlay" viewBox={`0 0 ${s.w} ${s.h}`} preserveAspectRatio="none">
            <defs>
              <radialGradient id={`hh-lamp-${time}`}>
                <stop offset="0" stopColor="#fff2cc" stopOpacity="0.9" />
                <stop offset="0.35" stopColor="#ffc46e" stopOpacity="0.4" />
                <stop offset="1" stopColor="#ff9d42" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`hh-lift-${time}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#fff3dc" stopOpacity="0.2" />
                <stop offset="1" stopColor="#ffd59a" stopOpacity="0.1" />
              </linearGradient>
              <mask id={`hh-spot-${time}`} maskUnits="userSpaceOnUse" x="0" y="0" width={s.w} height={s.h}>
                <rect width={s.w} height={s.h} fill="#fff" />
                {lit !== null && s.storeys[lit] && <polygon points={s.storeys[lit]} fill="#000" />}
              </mask>
            </defs>
            {s.lamps.length > 0 && (
              <g className="hh-lamps" aria-hidden="true">
                {s.lamps.map(([x, y, r], index) => (
                  <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={`url(#hh-lamp-${time})`} style={{ animationDelay: `${(index * 0.7) % 4}s` }} />
                ))}
              </g>
            )}
            {/* Spotlight: everything but the chosen storey recedes. */}
            <rect className={`hh-veil${lit !== null ? " is-on" : ""}`} width={s.w} height={s.h} mask={`url(#hh-spot-${time})`} />
            {floors.map((floor) => (
              <polygon
                key={floor.id}
                points={s.storeys[floor.id]}
                className={`hh-storey${lit === floor.id ? " is-lit" : ""}`}
                style={lit === floor.id ? { fill: `url(#hh-lift-${time})` } : undefined}
                role="button"
                tabIndex={-1}
                aria-label={`${floor.level}: ${floor.name}`}
                onPointerDown={(event) => onPointer(event.pointerType)}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") onHover(floor.id);
                }}
                onPointerLeave={(event) => {
                  if (event.pointerType === "mouse") onHover(null);
                }}
                onClick={() => onActivate(floor.id)}
              />
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
}

export default function HotelHero({
  floors,
  layout,
  time,
  selectedFloor,
  hoveredFloor,
  onHover,
  onSelect,
  prefetchOther = false,
}: {
  floors: HotelFloor[];
  layout: Layout;
  time: TimeOfDay;
  /** Start loading the other time of day now (e.g. the switch is hovered). */
  prefetchOther?: boolean;
  selectedFloor: number | null;
  hoveredFloor: number | null;
  onHover: (floorId: number | null) => void;
  onSelect: (floorId: number) => void;
}) {
  const frame = useRef<HTMLDivElement | null>(null);
  const [frames, setFrames] = useState<{ night: Rect; day: Rect; W: number; H: number } | null>(null);
  const lastPointer = useRef<string>("mouse");
  const lit = selectedFloor ?? hoveredFloor;
  const litFloor = floors.find((floor) => floor.id === lit) ?? null;
  const entering = selectedFloor !== null;

  // Only the photograph on show is fetched at first; the other follows once
  // the page has settled (or as soon as the day/night switch is approached),
  // so the crossfade still finds it ready.
  const [wanted, setWanted] = useState<Record<TimeOfDay, boolean>>(() => ({ day: time === "day", night: time === "night" }));
  useEffect(() => {
    setWanted((w) => (w[time] ? w : { ...w, [time]: true }));
  }, [time]);
  useEffect(() => {
    if (prefetchOther) setWanted({ day: true, night: true });
  }, [prefetchOther]);
  useEffect(() => {
    let timer = 0;
    const later = () => {
      timer = window.setTimeout(() => setWanted({ day: true, night: true }), 3000);
    };
    if (document.readyState === "complete") later();
    else window.addEventListener("load", later, { once: true });
    return () => {
      window.removeEventListener("load", later);
      window.clearTimeout(timer);
    };
  }, []);

  // Frame both photographs whenever the window (or layout) changes.
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;
    const update = () => {
      // The free band between the title and the floor list, in frame pixels.
      const box = el.getBoundingClientRect();
      const title = document.querySelector(".building-view .hero-title")?.getBoundingClientRect();
      const rail = document.querySelector(".building-view .floor-rail")?.getBoundingClientRect();
      const band = {
        top: title ? title.bottom - box.top + 4 : box.height * 0.3,
        bottom: rail ? rail.top - box.top - 10 : box.height * 0.8,
      };
      const W = el.clientWidth;
      const H = el.clientHeight;
      const night = frameNight(layout, W, H, band);
      setFrames({ night, day: frameMatching(SCENES.day, night), W, H });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [layout]);

  // Gentle depth: the picture drifts a few pixels against the mouse.
  useEffect(() => {
    let raf = 0;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const x = (event.clientX / window.innerWidth) * 2 - 1;
        const y = (event.clientY / window.innerHeight) * 2 - 1;
        frame.current?.style.setProperty("--drift-x", x.toFixed(3));
        frame.current?.style.setProperty("--drift-y", y.toFixed(3));
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
    };
  }, []);

  const ordered = floors.map((floor) => floor.id).sort((a, b) => a - b);
  const step = useCallback(
    (direction: 1 | -1) => {
      const current = hoveredFloor ?? (direction > 0 ? -1 : ordered.length);
      const index = ordered.indexOf(current);
      const next = index < 0 ? (direction > 0 ? ordered[0] : ordered[ordered.length - 1]) : ordered[index + direction];
      if (next !== undefined) onHover(next);
    },
    [hoveredFloor, ordered, onHover],
  );

  // Keyboard: arrows step through floors, Enter goes in, Escape clears.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key === "ArrowUp") {
        event.preventDefault();
        step(1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        step(-1);
      } else if (event.key === "Enter" && hoveredFloor !== null && target === document.body) {
        onSelect(hoveredFloor);
      } else if (event.key === "Escape") {
        onHover(null);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [step, hoveredFloor, onHover, onSelect]);

  // Touch: swipe up/down over the hotel to step floors.
  const swipe = useRef<{ y: number; x: number; t: number } | null>(null);
  const onTouchStart = (event: TouchEvent) => {
    const t = event.touches[0];
    swipe.current = { x: t.clientX, y: t.clientY, t: Date.now() };
  };
  const onTouchEnd = (event: TouchEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const t = event.changedTouches[0];
    const dy = t.clientY - s.y;
    const dx = t.clientX - s.x;
    if (Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx) * 1.4 && Date.now() - s.t < 700) step(dy < 0 ? 1 : -1);
  };

  const activate = (floorId: number) => {
    // Mouse: one click goes in. Touch and pen: first tap previews.
    if (lastPointer.current !== "mouse" && hoveredFloor !== floorId) onHover(floorId);
    else onSelect(floorId);
  };

  // Preview card next to the lit storey (side), or above the chips (center).
  const activeRect = frames ? frames[time] : null;
  const scene = SCENES[time];
  const cardStyle: CSSProperties | undefined =
    activeRect && litFloor && layout === "side"
      ? {
          left: Math.max(16, activeRect.left + (scene.hotel.x0 / scene.w) * activeRect.width - 18),
          top: activeRect.top + (scene.centreY[litFloor.id] / scene.h) * activeRect.height,
        }
      : undefined;

  return (
    <div
      ref={frame}
      className={`hh-frame hh-frame--${layout} is-${time}${entering ? " is-entering" : ""}`}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onPointerDown={(event) => {
        lastPointer.current = event.pointerType;
      }}
      onClick={(event) => {
        // Tap on the sky or plaza clears a touch preview.
        const target = event.target as Element;
        if (lastPointer.current !== "mouse" && !target.closest(".hh-storey, .hh-card, .hh-stepper")) onHover(null);
      }}
    >
      {frames &&
        (["night", "day"] as const).map((t) => (
          <SceneLayer
            key={t}
            time={t}
            active={time === t}
            load={wanted[t]}
            rect={frames[t]}
            frameSize={{ W: frames.W, H: frames.H }}
            layout={layout}
            floors={floors}
            lit={lit}
            selectedFloor={selectedFloor}
            onPointer={(type) => {
              lastPointer.current = type;
            }}
            onHover={onHover}
            onActivate={activate}
          />
        ))}

      {/* The change of light itself: a soft wash that sweeps across. */}
      <div key={time} className={`hh-sweep hh-sweep--${time}`} aria-hidden="true" />

      {litFloor && !entering && (
        <div
          key={`${litFloor.id}-${time}`}
          className={`hh-card hh-card--${layout}`}
          style={cardStyle}
          role="status"
          aria-live="polite"
        >
          <span className="hh-card-number">{label(litFloor)}</span>
          <span className="hh-card-copy">
            <span className="hh-card-level">{litFloor.level}</span>
            <strong>{litFloor.name}</strong>
            {litFloor.rate && (
              <span className="hh-card-rate">
                From <b>{formatRate(litFloor.rate)}</b> / {litFloor.rate.unit ?? "night"}
              </span>
            )}
          </span>
          <button type="button" className="hh-card-go" onClick={() => onSelect(litFloor.id)} aria-label={`Explore ${litFloor.name}`}>
            <span>Explore</span>
            <ArrowRight size={15} strokeWidth={1.8} />
          </button>
        </div>
      )}

      {/* Step through floors without a mouse (shown on touch screens). */}
      <div className="hh-stepper" aria-label="Step between floors">
        <button type="button" onClick={() => step(1)} aria-label="Floor above">
          <ChevronUp size={18} strokeWidth={1.8} />
        </button>
        <span>{litFloor ? label(litFloor) : "—"}</span>
        <button type="button" onClick={() => step(-1)} aria-label="Floor below">
          <ChevronDown size={18} strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}
