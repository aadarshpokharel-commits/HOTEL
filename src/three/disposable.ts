import { useEffect, useMemo, type DependencyList } from "react";

type Disposable = { dispose: () => void; isBufferGeometry?: boolean; isTexture?: boolean };

function release(value: unknown): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach(release);
    return;
  }
  const item = value as Disposable;
  if ((item.isBufferGeometry || item.isTexture) && typeof item.dispose === "function") {
    item.dispose();
    return;
  }
  if (Object.getPrototypeOf(value) === Object.prototype) Object.values(value).forEach(release);
}

/**
 * useMemo for GPU resources built in code (geometries, canvas textures).
 * React Three Fiber only disposes what it creates from JSX, so anything made
 * here and passed in as a prop would otherwise stay on the GPU after its floor
 * unmounts. Plain objects and arrays of resources are released too.
 * (Disposing only frees GPU memory: three.js re-uploads if a value is reused.)
 */
export function useDisposable<T>(create: () => T, deps: DependencyList): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(create, deps);
  useEffect(() => () => release(value), [value]);
  return value;
}
