import { AnimatePresence, motion } from "framer-motion";
import {
  Armchair,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  CalendarDays,
  ChevronDown,
  Info,
  Layers,
  X,
  Moon,
  Sun,
  Compass,
  ConciergeBell,
  Gem,
  House,
  MapPin,
  Orbit,
  RotateCcw,
  Sparkles,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import type { InteriorFeature } from "./components/InteriorScene";

// The 3D room (three.js and its helpers) is only needed once a floor is
// opened, so it is split out of the landing page's bundle and fetched on
// demand: when the visitor hovers a floor, or quietly once the page is idle.
let interiorModule: Promise<typeof import("./components/InteriorScene")> | null = null;
function loadInterior() {
  interiorModule ??= import("./components/InteriorScene");
  return interiorModule;
}
const InteriorScene = lazy(loadInterior);

/** Fetch the room code and warm its models, textures and surfaces. */
function warmInterior() {
  void loadInterior();
  void import("./three/prewarm").then((module) => module.prewarmInterior());
}
import HotelHero, { type TimeOfDay } from "./components/HotelHero";
import Gallery from "./components/Gallery";

const TIME_KEY = "aurelia:time-of-day";

/** Day or night: the visitor's last choice, else their local time. */
function useTimeOfDay() {
  const [time, setTime] = useState<TimeOfDay>(() => {
    try {
      const saved = window.localStorage.getItem(TIME_KEY);
      if (saved === "day" || saved === "night") return saved;
    } catch {
      /* storage unavailable */
    }
    const hour = new Date().getHours();
    return hour >= 7 && hour < 19 ? "day" : "night";
  });
  const choose = (next: TimeOfDay) => {
    setTime(next);
    try {
      window.localStorage.setItem(TIME_KEY, next);
    } catch {
      /* storage unavailable */
    }
  };
  return [time, choose] as const;
}

/** Sun / moon switch with a sliding thumb. */
function TimeToggle({ time, onChange, onApproach }: { time: TimeOfDay; onChange: (time: TimeOfDay) => void; onApproach?: () => void }) {
  const night = time === "night";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={night}
      aria-label={night ? "Night view. Switch to day" : "Day view. Switch to night"}
      title={night ? "Switch to day" : "Switch to night"}
      className={`time-toggle is-${time}`}
      onClick={() => onChange(night ? "day" : "night")}
      onPointerEnter={onApproach}
      onFocus={onApproach}
    >
      <span className="time-toggle-thumb" aria-hidden="true" />
      <span className="time-toggle-option time-toggle-option--day" aria-hidden="true">
        <Sun size={15} strokeWidth={1.8} />
        <span>Day</span>
      </span>
      <span className="time-toggle-option time-toggle-option--night" aria-hidden="true">
        <Moon size={14} strokeWidth={1.8} />
        <span>Night</span>
      </span>
    </button>
  );
}

/**
 * "side": the hotel stands right of the title and floor list (wide windows).
 * "center": title on top, hotel in the middle, floor chips below.
 */
function useSceneLayout() {
  const pick = () =>
    typeof window !== "undefined" && window.innerWidth >= 980 && window.innerWidth / window.innerHeight >= 1.2
      ? "side"
      : "center";
  const [layout, setLayout] = useState<"side" | "center">(pick);
  useEffect(() => {
    const update = () => setLayout(pick());
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return layout;
}
import { floors, formatRate, type FloorRate, type HotelFloor } from "./data/floors";

/**
 * Nightly price and a "Book now" call to action.
 *
 * The button is intentionally inert for now: it renders, hovers and presses
 * like a live control but does nothing. To connect it later, pass `onBook`
 * (e.g. navigate to the booking page with the floor id).
 */
function BookingPanel({ floor, rate, onBook }: { floor: HotelFloor; rate: FloorRate; onBook?: (floor: HotelFloor) => void }) {
  return (
    <motion.aside
      className="booking-panel"
      key={`booking-${floor.id}`}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
      aria-label={`${floor.name} rate`}
    >
      <div className="booking-price">
        <span className="booking-category">{rate.category}</span>
        <span className="booking-amount">
          <span className="booking-from">From</span>
          <strong>{formatRate(rate)}</strong>
          <span className="booking-unit">/ {rate.unit ?? "night"}</span>
        </span>
        <span className="booking-note">{rate.note}</span>
      </div>
      <button
        type="button"
        className="booking-button"
        onClick={onBook ? () => onBook(floor) : undefined}
        aria-label={`Book ${floor.name}, from ${formatRate(rate)} per ${rate.unit ?? "night"}`}
      >
        <span>Book now</span>
        <ArrowRight size={14} strokeWidth={1.8} />
      </button>
    </motion.aside>
  );
}

function Brand() {
  return (
    <a className="brand" href="#" aria-label="Aurelia Milano home">
      <span className="brand-mark">A</span>
      <span className="brand-copy">
        <span className="brand-name">AURELIA</span>
        <span className="brand-location">MILANO · ITALIA</span>
      </span>
    </a>
  );
}

const FLOOR_ICONS: LucideIcon[] = [ConciergeBell, UtensilsCrossed, BedDouble, Armchair, House, Gem];

function FloorRail({
  activeFloor,
  onSelect,
  onHover,
  compact = false,
}: {
  activeFloor: number | null;
  onSelect: (floorId: number) => void;
  onHover?: (floorId: number | null) => void;
  compact?: boolean;
}) {
  return (
    <nav
      className={`floor-rail${compact ? " floor-rail--compact" : ""}`}
      aria-label="Explore hotel floors"
    >
      <div className="rail-heading">
        <span>FLOORS</span>
        <span className="rail-line" />
        <span>{String(floors.length).padStart(2, "0")}</span>
      </div>
      <div className="rail-list">
        {floors.map((floor) => {
          const active = activeFloor === floor.id;
          const Icon = FLOOR_ICONS[floor.id] ?? Sparkles;
          return (
            <button
              key={floor.id}
              type="button"
              className={`rail-item${active ? " is-active" : ""}`}
              onClick={() => onSelect(floor.id)}
              onPointerEnter={onHover ? () => onHover(floor.id) : undefined}
              onPointerLeave={onHover ? () => onHover(null) : undefined}
              onFocus={onHover ? () => onHover(floor.id) : undefined}
              onBlur={onHover ? () => onHover(null) : undefined}
              aria-current={active ? "step" : undefined}
              aria-label={`Explore ${floor.level}: ${floor.shortName}`}
            >
              <span className="rail-number">
                {floor.id === 0 ? "G" : String(floor.id).padStart(2, "0")}
              </span>
              <span className="rail-name">
                {floor.name.replace(/^The /, "").replace(/ Residence$/, "")}
              </span>
              <span className="rail-dot" />
              <span className="rail-icon" aria-hidden="true"><Icon size={18} strokeWidth={1.4} /></span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

type FeatureHandler = MutableRefObject<((feature: InteriorFeature) => void) | null>;

function InteriorView({
  floor,
  onSelectFloor,
  onBack,
  onResetScene,
  featureHandler,
}: {
  floor: HotelFloor;
  onSelectFloor: (floorId: number) => void;
  onBack: () => void;
  onResetScene: () => void;
  /** The persistent 3D stage reports tapped markers through this. */
  featureHandler: FeatureHandler;
}) {
  const [selectedFeature, setSelectedFeature] = useState<InteriorFeature | null>(null);
  const [panel, setPanel] = useState<"floors" | "info" | null>(null);
  const label = floor.id === 0 ? "G" : String(floor.id).padStart(2, "0");

  useEffect(() => {
    setSelectedFeature(null);
    setPanel(null);
  }, [floor.id]);

  // Escape closes whichever panel is open.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPanel(null);
        setSelectedFeature(null);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  useEffect(() => {
    featureHandler.current = (feature) => {
      setSelectedFeature(feature);
      setPanel(null);
    };
    return () => {
      featureHandler.current = null;
    };
  }, [featureHandler]);

  const toggle = (next: "floors" | "info") => setPanel((current) => (current === next ? null : next));

  return (
    <motion.main
      className="interior-view"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.025 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="interior-vignette" />

      <button className="room-back" type="button" onClick={onBack} aria-label="Back to the building">
        <ArrowLeft size={15} strokeWidth={1.8} />
        <span>Building</span>
      </button>

      {/* Book now: opens this floor's rate and booking details. */}
      {floor.rate && (
        <button
          className="room-book"
          type="button"
          onClick={() => {
            setSelectedFeature(null);
            setPanel("info");
          }}
          aria-label={`Book ${floor.name}`}
        >
          <CalendarDays size={15} strokeWidth={1.7} />
          <span>Book now</span>
        </button>
      )}

      {/* Right-hand tools: details about this floor. */}
      <div className="room-tools" role="toolbar" aria-label="Room view tools">
        <button
          type="button"
          className={`room-tool${panel === "info" ? " is-on" : ""}`}
          onClick={() => toggle("info")}
          aria-label={`About ${floor.name}`}
          aria-expanded={panel === "info"}
          title="About this floor"
        >
          <Info size={22} strokeWidth={1.5} />
        </button>
      </div>

      {/* Reset the camera, bottom right. */}
      <button
        type="button"
        className="room-tool room-reset"
        onClick={() => {
          setSelectedFeature(null);
          setPanel(null);
          onResetScene();
        }}
        aria-label="Reset view"
        title="Reset view"
      >
        <RotateCcw size={22} strokeWidth={1.5} />
      </button>

      {/* About this floor: story, rate and booking. */}
      <AnimatePresence>
        {panel === "info" && (
          <motion.section
            key="info"
            className="room-info"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 16 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            aria-label={`About ${floor.name}`}
          >
            <button className="room-info-close" type="button" onClick={() => setPanel(null)} aria-label="Close">
              <X size={16} />
            </button>
            <p className="eyebrow"><span className="eyebrow-mark" />{floor.tag}</p>
            <h2>{floor.name}</h2>
            <p className="room-info-text">{floor.description}</p>
            <p className="room-info-detail">{floor.detail}</p>
            {floor.rate && <BookingPanel floor={floor} rate={floor.rate} />}
            <p className="room-info-hint">Drag to explore · Scroll to zoom · Tap a marker for details</p>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floor picker: the current floor, opening upward into all floors. */}
      <div className={`room-floor${panel === "floors" ? " is-open" : ""}`}>
        <AnimatePresence>
          {panel === "floors" && (
            <motion.ul
              key="menu"
              className="room-floor-menu"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.22 }}
              role="listbox"
              aria-label="Floors"
            >
              {[...floors].reverse().map((item) => {
                const Icon = FLOOR_ICONS[item.id] ?? Layers;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={item.id === floor.id}
                      className={item.id === floor.id ? "is-current" : ""}
                      onClick={() => {
                        setPanel(null);
                        onSelectFloor(item.id);
                      }}
                    >
                      <span className="room-floor-num">{item.id === 0 ? "G" : String(item.id).padStart(2, "0")}</span>
                      <span className="room-floor-name">{item.name.replace(/^The /, "")}</span>
                      <Icon size={16} strokeWidth={1.5} />
                    </button>
                  </li>
                );
              })}
            </motion.ul>
          )}
        </AnimatePresence>
        <button
          type="button"
          className="room-floor-card"
          onClick={() => toggle("floors")}
          aria-expanded={panel === "floors"}
          aria-label={`${floor.name}, ${floor.level}. Choose another floor`}
        >
          <span className="room-floor-icon"><Layers size={26} strokeWidth={1.4} /></span>
          <span className="room-floor-copy">
            <strong>{floor.name}</strong>
            <span>
              {floor.level}
              {floor.rate && (
                <>
                  {" · "}from <b>{formatRate(floor.rate)}</b> / {floor.rate.unit ?? "night"}
                </>
              )}
            </span>
          </span>
          <span className="room-floor-badge">{label}</span>
          <ChevronDown className="room-floor-chevron" size={20} strokeWidth={1.6} />
        </button>
      </div>

      <AnimatePresence>
        {selectedFeature && (
          <motion.aside
            className="feature-card"
            key={selectedFeature.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.25 }}
            aria-live="polite"
          >
            <button className="feature-card-close" type="button" onClick={() => setSelectedFeature(null)} aria-label="Close detail">
              <X size={14} />
            </button>
            <span className="feature-card-kicker"><Sparkles size={12} /> ROOM DETAIL</span>
            <strong>{selectedFeature.name}</strong>
            <span>{selectedFeature.note}</span>
          </motion.aside>
        )}
      </AnimatePresence>
    </motion.main>
  );
}

export default function App() {
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);
  const [activeFloor, setActiveFloor] = useState<number | null>(null);
  const [hoveredFloor, setHoveredFloor] = useState<number | null>(null);
  const [isEntering, setIsEntering] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [showAbout, setShowAbout] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const sceneLayout = useSceneLayout();
  const [timeOfDay, setTimeOfDay] = useTimeOfDay();
  const [warmOtherTime, setWarmOtherTime] = useState(false);
  const enterTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const featureHandler = useRef<((feature: InteriorFeature) => void) | null>(null);
  // The 3D stage stays mounted (paused and hidden) after the first visit, so
  // reopening any floor reuses its GPU context, shaders and textures.
  const [stageFloor, setStageFloor] = useState<number | null>(null);
  useEffect(() => {
    if (activeFloor !== null) setStageFloor(activeFloor);
  }, [activeFloor]);
  const shownStageFloor = activeFloor ?? stageFloor;
  const currentFloor = floors.find((floor) => floor.id === activeFloor) ?? floors[0];
  const previewFloor = floors.find(
    (floor) => floor.id === (selectedFloor ?? hoveredFloor),
  );

  useEffect(
    () => () => {
      if (enterTimer.current) clearTimeout(enterTimer.current);
    },
    [],
  );

  // Warm the 3D room: as soon as a floor is hovered, or after the landing
  // page has settled.
  useEffect(() => {
    if (hoveredFloor !== null) warmInterior();
  }, [hoveredFloor]);
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const start = () => {
      if (w.requestIdleCallback) w.requestIdleCallback(warmInterior, { timeout: 4000 });
      else warmInterior();
    };
    const timer = window.setTimeout(start, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  const exploreFloor = useCallback((floorId: number) => {
    warmInterior();
    const alreadyExploringInterior = activeFloor !== null;
    setSelectedFloor(floorId);
    setHoveredFloor(null);
    setShowAbout(false);
    setShowGallery(false);
    setIsEntering(true);
    if (enterTimer.current) clearTimeout(enterTimer.current);
    const enter = () => {
      setActiveFloor(floorId);
      setIsEntering(false);
    };
    if (alreadyExploringInterior) {
      enter();
    } else {
      enterTimer.current = setTimeout(enter, 700);
    }
  }, [activeFloor]);

  const resetCamera = () => {
    setSelectedFloor(null);
    setHoveredFloor(null);
    setIsEntering(false);
    setResetSignal((current) => current + 1);
    if (enterTimer.current) clearTimeout(enterTimer.current);
  };

  const returnToBuilding = () => {
    resetCamera();
    setActiveFloor(null);
  };

  const openAbout = () => {
    setShowAbout(true);
    setShowGallery(false);
    setSelectedFloor(null);
    setHoveredFloor(null);
    setActiveFloor(null);
    setIsEntering(false);
    if (enterTimer.current) clearTimeout(enterTimer.current);
  };

  return (
    <div className={`app-shell is-${timeOfDay}${activeFloor === null ? ` is-landing is-${sceneLayout}` : ""}`}>
      <header className="site-header">
        <Brand />
        <nav className="top-nav" aria-label="Main navigation">
          <button
            type="button"
            className={!showAbout && !showGallery ? "top-nav-link is-current" : "top-nav-link"}
            onClick={() => {
              setShowAbout(false);
              setShowGallery(false);
              setActiveFloor(null);
              resetCamera();
            }}
          >
            Explore hotel
          </button>
          <button
            type="button"
            className={showAbout && !showGallery ? "top-nav-link is-current" : "top-nav-link"}
            onClick={openAbout}
          >
            About
          </button>
          <button
            type="button"
            className={showGallery ? "top-nav-link is-current" : "top-nav-link"}
            onClick={() => {
              setShowGallery(true);
              setShowAbout(false);
            }}
          >
            Gallery
          </button>
        </nav>
        <div className="header-actions">
        <TimeToggle time={timeOfDay} onChange={setTimeOfDay} onApproach={() => setWarmOtherTime(true)} />
        <button className="header-note" type="button" onClick={() => exploreFloor(2)}>
          <CalendarDays size={13} strokeWidth={1.5} />
          <span>Book a Stay</span>
        </button>
        </div>
      </header>

      <main className="experience" id="explore">
        {/* The two views crossfade: the room starts building while the
            building view fades, rather than waiting for it to finish. */}
        {shownStageFloor !== null && (
          <div className={`interior-stage${activeFloor !== null ? " is-shown" : ""}`} aria-hidden={activeFloor === null}>
            <div className="interior-scene">
              <Suspense fallback={<div className="interior-loading" role="status">Preparing the room…</div>}>
                <InteriorScene
                  floor={floors.find((floor) => floor.id === shownStageFloor) ?? floors[0]}
                  resetSignal={resetSignal}
                  onFeatureSelect={(feature) => featureHandler.current?.(feature)}
                  active={activeFloor !== null}
                />
              </Suspense>
            </div>
          </div>
        )}
        <AnimatePresence>
          {activeFloor !== null ? (
            <InteriorView
              key="interior"
              floor={currentFloor}
              onSelectFloor={exploreFloor}
              onBack={returnToBuilding}
              onResetScene={() => setResetSignal((current) => current + 1)}
              featureHandler={featureHandler}
            />
          ) : (
            <motion.div
              key="building"
              className="building-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              <HotelHero
                floors={floors}
                layout={sceneLayout}
                time={timeOfDay}
                prefetchOther={warmOtherTime}
                selectedFloor={selectedFloor}
                hoveredFloor={hoveredFloor}
                onHover={isEntering ? () => undefined : setHoveredFloor}
                onSelect={exploreFloor}
              />

              <div className="landing-html">
              <section className="hero-title" aria-label="Aurelia Milano">
                <p className="eyebrow"><span className="eyebrow-mark" />A NEW PERSPECTIVE ON MILAN</p>
                <h1>A stay, <em>well</em><br />considered.</h1>
                <p className="hero-subtitle">
                  Experience refined comfort in the heart of Milan, where Italian
                  heritage meets modern living.
                </p>
              </section>

              <FloorRail
                activeFloor={selectedFloor ?? hoveredFloor}
                onSelect={exploreFloor}
                onHover={isEntering ? undefined : setHoveredFloor}
              />


              <button
                className={`camera-reset${hoveredFloor !== null || selectedFloor !== null ? " is-armed" : ""}`}
                type="button"
                onClick={resetCamera}
                aria-label="Reset camera position"
                title="Reset camera"
              >
                <RotateCcw size={15} strokeWidth={1.55} />
                <span>Reset view</span>
              </button>
              </div>

              {showAbout && (
                <motion.aside
                  className="about-card"
                  initial={{ opacity: 0, x: 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 18 }}
                  transition={{ duration: 0.3 }}
                >
                  <button
                    className="about-close"
                    type="button"
                    onClick={() => setShowAbout(false)}
                    aria-label="Close about panel"
                  >
                    ×
                  </button>
                  <p className="eyebrow"><span className="eyebrow-mark" />OUR POINT OF VIEW</p>
                  <h2>Rooted in Milan.<br /><em>Made for elsewhere.</em></h2>
                  <p>
                    Aurelia is a small love letter to the city: six thoughtful
                    floors, a familiar warmth, and room to see things differently.
                  </p>
                  <button
                    className="about-explore"
                    type="button"
                    onClick={() => exploreFloor(0)}
                  >
                    Begin on the ground floor <ArrowRight size={14} />
                  </button>
                </motion.aside>
              )}

            </motion.div>
          )}
        </AnimatePresence>
        <AnimatePresence>{showGallery && <Gallery key="gallery" onClose={() => setShowGallery(false)} />}</AnimatePresence>
      </main>
      <footer className="site-footer">
        <span className="footer-brand">AURELIA MILANO</span>
        <span className="footer-center">A BOUTIQUE HOTEL IN MILAN</span>
        <span className="footer-place"><MapPin size={15} strokeWidth={1.5} /> MILANO, ITALIA</span>
      </footer>
    </div>
  );
}
