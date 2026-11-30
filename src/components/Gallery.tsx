import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { ArrowLeft, ArrowRight, Pause, Play, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

// A full-bleed gallery: photographs wipe in from the side they were swiped
// from, drift slowly while shown, and the caption rises word by word.

type Slide = { file: string; place: string; title: string; text: string };

const SLIDES: Slide[] = [
  {
    file: "terrace-dusk",
    place: "The rooftop · Fifth floor",
    title: "Golden hour on the terrace",
    text: "Candlelit lounges, olive trees and the Duomo's spires catching the last of the light.",
  },
  {
    file: "reception",
    place: "Reception · Ground floor",
    title: "A welcome in marble and brass",
    text: "The desk glows beneath a sculpted ring of light, with olive trees standing either side.",
  },
  {
    file: "lounge",
    place: "The lounge",
    title: "Velvet evenings",
    text: "Midnight velvet, warm brass and white hydrangeas: an unhurried place for an aperitivo.",
  },
  {
    file: "tavola",
    place: "Tavola · First floor",
    title: "Dinner under glass and gold",
    text: "Marble tables, velvet banquettes and hand-blown pendants glowing above the bar.",
  },
  {
    file: "suite-duomo",
    place: "The Suites · Third floor",
    title: "A room with the Duomo",
    text: "Floor-to-ceiling windows frame the cathedral as the city turns to rose and gold.",
  },
  {
    file: "marble-bath",
    place: "The Suites · Bath",
    title: "Calacatta and candlelight",
    text: "A freestanding stone tub, brushed-brass fittings and the softest Italian linen.",
  },
  {
    file: "terrace-morning",
    place: "The rooftop · Morning",
    title: "Over the old city",
    text: "Terracotta pots, olive trees and an uninterrupted view across Milan's rooftops.",
  },
  {
    file: "spa-bath",
    place: "Casa Aurelia · Bath",
    title: "A quiet ritual",
    text: "Fluted glass, travertine walls and a deep soaking tub, softly lit from above.",
  },
  {
    file: "salon",
    place: "The salon",
    title: "Chandeliers and chequered marble",
    text: "Midnight-blue drapes and crystal light in a grand, old-world salon.",
  },
  {
    file: "corner-room",
    place: "Casa Aurelia · Fourth floor",
    title: "Above the city",
    text: "A corner room with the cathedral close enough to count its spires.",
  },
];

const DURATION = 7000; // ms each photograph stays when playing
const EASE_WIPE = [0.77, 0, 0.175, 1] as const;
const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const pad = (n: number) => String(n).padStart(2, "0");
const src = (file: string) => `/images/gallery/${file}`;

function Photo({ slide, eager = false }: { slide: Slide; eager?: boolean }) {
  return (
    <picture>
      <source type="image/avif" srcSet={`${src(slide.file)}.avif`} />
      <img src={`${src(slide.file)}.webp`} alt={slide.title} draggable={false} decoding="async" loading={eager ? "eager" : "lazy"} />
    </picture>
  );
}

export default function Gallery({ onClose }: { onClose: () => void }) {
  const reduced = useReducedMotion();
  const [[index, direction], setPage] = useState<[number, number]>([0, 1]);
  const [playing, setPlaying] = useState(!reduced);
  const [dragging, setDragging] = useState(false);
  const thumbs = useRef<HTMLDivElement | null>(null);
  const count = SLIDES.length;
  const slide = SLIDES[index];
  const running = playing && !dragging;

  const go = useCallback((delta: number) => setPage(([i]) => [(i + delta + count) % count, delta]), [count]);
  const goTo = (i: number) => setPage(([current]) => (i === current ? [current, 1] : [i, i > current ? 1 : -1]));

  // Autoplay: advance after DURATION, restarting whenever the slide changes.
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => go(1), DURATION);
    return () => window.clearTimeout(timer);
  }, [running, index, go]);

  // Keyboard: arrows move, space pauses, Escape closes.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") go(1);
      else if (event.key === "ArrowLeft") go(-1);
      else if (event.key === "Escape") onClose();
      else if (event.key === " ") {
        event.preventDefault();
        setPlaying((p) => !p);
      } else return;
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [go, onClose]);

  // Keep the active thumbnail in view without scrolling the page.
  useEffect(() => {
    const strip = thumbs.current;
    const active = strip?.children[index] as HTMLElement | undefined;
    if (!strip || !active) return;
    strip.scrollTo({ left: active.offsetLeft - strip.clientWidth / 2 + active.clientWidth / 2, behavior: "smooth" });
  }, [index]);

  const image: Variants = reduced
    ? { enter: { opacity: 0 }, center: { opacity: 1, zIndex: 2 }, exit: { opacity: 0, zIndex: 1 } }
    : {
        enter: (d: number) => ({
          clipPath: d > 0 ? "inset(0% 0% 0% 100%)" : "inset(0% 100% 0% 0%)",
          scale: 1.18,
          zIndex: 2,
        }),
        center: {
          clipPath: "inset(0% 0% 0% 0%)",
          scale: 1,
          zIndex: 2,
          transition: { clipPath: { duration: 1.15, ease: EASE_WIPE }, scale: { duration: 1.8, ease: EASE_OUT } },
        },
        exit: (d: number) => ({
          x: d > 0 ? "-14%" : "14%",
          scale: 1.04,
          filter: "brightness(0.45)",
          zIndex: 1,
          transition: { duration: 1.15, ease: EASE_WIPE },
        }),
      };

  const caption: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: 0.055, delayChildren: reduced ? 0 : 0.45 } },
    leave: { transition: { staggerChildren: 0.02, staggerDirection: -1 } },
  };
  const word: Variants = reduced
    ? { hidden: { opacity: 0 }, show: { opacity: 1 }, leave: { opacity: 0 } }
    : {
        hidden: { y: "115%", rotate: 5 },
        show: { y: "0%", rotate: 0, transition: { duration: 1, ease: EASE_OUT } },
        leave: { y: "-115%", transition: { duration: 0.38, ease: [0.55, 0, 1, 0.45] } },
      };
  const fade: Variants = {
    hidden: { opacity: 0, y: 14, filter: "blur(6px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.9, ease: EASE_OUT } },
    leave: { opacity: 0, y: -8, filter: "blur(4px)", transition: { duration: 0.3 } },
  };

  return (
    <motion.section
      className="gallery"
      aria-label="Gallery"
      aria-roledescription="carousel"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.5, ease: EASE_OUT }}
    >
      {/* Photographs: drag or swipe sideways to move between them. */}
      <motion.div
        className="gallery-stage"
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.14}
        dragSnapToOrigin
        onDragStart={() => setDragging(true)}
        onDragEnd={(_, info) => {
          setDragging(false);
          if (info.offset.x < -70 || info.velocity.x < -500) go(1);
          else if (info.offset.x > 70 || info.velocity.x > 500) go(-1);
        }}
      >
        <AnimatePresence initial={false} custom={direction}>
          <motion.div key={index} className={`gallery-slide gallery-slide--${slide.file}`}custom={direction} variants={image} initial="enter" animate="center" exit="exit">
            <motion.div
              className="gallery-drift"
              initial={{ scale: 1 }}
              animate={{ scale: reduced ? 1 : 1.07 }}
              transition={{ duration: DURATION / 1000 + 2, ease: "linear" }}
            >
              <Photo slide={slide} eager />
            </motion.div>
          </motion.div>
        </AnimatePresence>
        <div className="gallery-shade" aria-hidden="true" />
      </motion.div>

      {/* Neighbours load quietly so the next swipe finds them ready. */}
      <div className="gallery-preload" aria-hidden="true">
        {[1, -1].map((d) => (
          <Photo key={d} slide={SLIDES[(index + d + count) % count]} eager />
        ))}
      </div>

      <button type="button" className="gallery-close" onClick={onClose} aria-label="Close gallery">
        <X size={20} strokeWidth={1.6} />
      </button>

      {/* Caption: rises word by word, leaves upward. */}
      <div className="gallery-copy" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={index} className="gallery-caption" variants={caption} initial="hidden" animate="show" exit="leave">
            <motion.p className="gallery-place" variants={fade}>
              <span className="gallery-rule" />
              {slide.place}
            </motion.p>
            <h2 className="gallery-title" aria-label={slide.title}>
              {slide.title.split(" ").map((w, i) => (
                <span className="gallery-word" key={`${w}-${i}`}>
                  <motion.span variants={word}>{w}</motion.span>
                </span>
              ))}
            </h2>
            <motion.p className="gallery-text" variants={fade}>
              {slide.text}
            </motion.p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Counter and controls. */}
      <div className="gallery-controls">
        <div className="gallery-count" aria-label={`Photograph ${index + 1} of ${count}`}>
          <span className="gallery-count-now">
            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              <motion.span
                key={index}
                custom={direction}
                initial={{ y: direction > 0 ? "100%" : "-100%", opacity: 0 }}
                animate={{ y: "0%", opacity: 1 }}
                exit={{ y: direction > 0 ? "-100%" : "100%", opacity: 0 }}
                transition={{ duration: 0.7, ease: EASE_OUT }}
              >
                {pad(index + 1)}
              </motion.span>
            </AnimatePresence>
          </span>
          <span className="gallery-count-total">/ {pad(count)}</span>
        </div>
        <button type="button" className="gallery-arrow" onClick={() => go(-1)} aria-label="Previous photograph">
          <ArrowLeft size={18} strokeWidth={1.6} />
        </button>
        <button type="button" className="gallery-arrow" onClick={() => go(1)} aria-label="Next photograph">
          <ArrowRight size={18} strokeWidth={1.6} />
        </button>
        <button
          type="button"
          className="gallery-arrow gallery-play"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pause slideshow" : "Play slideshow"}
        >
          {playing ? <Pause size={15} strokeWidth={1.8} /> : <Play size={15} strokeWidth={1.8} />}
        </button>
      </div>

      {/* Thumbnails, with the time left on the current photograph. */}
      <div className="gallery-thumbs" ref={thumbs} role="tablist" aria-label="Choose a photograph">
        {SLIDES.map((s, i) => (
          <button
            key={s.file}
            type="button"
            role="tab"
            aria-selected={i === index}
            aria-label={s.title}
            className={`gallery-thumb${i === index ? " is-active" : ""}`}
            onClick={() => goTo(i)}
          >
            <img src={`${src(s.file)}-thumb.webp`} alt="" loading="lazy" draggable={false} />
            {i === index && (
              <span
                key={`${index}-${running}`}
                className={`gallery-progress${running ? " is-running" : ""}`}
                style={{ animationDuration: `${DURATION}ms` }}
              />
            )}
          </button>
        ))}
      </div>

      <p className="gallery-hint" aria-hidden="true">
        Swipe to explore
      </p>
    </motion.section>
  );
}
