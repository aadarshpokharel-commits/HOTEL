import { preloadModels, type ModelName } from "./assets";
import { preloadPBR } from "./pbr";
import { getSurface, type SurfaceKind } from "./surfaces";

// Everything the rooms need before they can appear complete: the furniture
// models and photographic texture sets (network), and the procedural surface
// textures (about a second of CPU work in total). Warming them while the
// visitor is still on the building view means a floor opens fully furnished
// instead of filling in piece by piece.

const MODELS: ModelName[] = [
  "loungeChair",
  "deskChair",
  "ottoman",
  "mediaCabinet",
  "pendant",
  "plant",
  "vaseRound",
  "vaseTall",
  "photoFrame",
];

// Most used first, so an early visit still finds the common finishes ready.
const SURFACES: SurfaceKind[] = [
  "brass",
  "rug",
  "fabric",
  "marble",
  "travertine",
  "satin",
  "linen",
  "plaster",
  "ceramic",
  "foliage",
  "oak",
  "walnut",
];

type IdleWindow = Window & { requestIdleCallback?: (cb: () => void, options?: { timeout: number }) => number };

let started = false;

export function prewarmInterior() {
  if (started) return;
  started = true;
  preloadPBR(["walnut", "wool", "parquet"]);
  preloadModels(MODELS);
  // One surface per idle slice, so the building view stays smooth meanwhile.
  const w = window as IdleWindow;
  const queue = [...SURFACES];
  const idle = (cb: () => void) => (w.requestIdleCallback ? w.requestIdleCallback(cb, { timeout: 1500 }) : window.setTimeout(cb, 16));
  const next = () => {
    const kind = queue.shift();
    if (!kind) return;
    getSurface(kind);
    idle(next);
  };
  idle(next);
}
