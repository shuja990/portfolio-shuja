/** Visitors who save data or use an old browser get still pictures in place of 3D. */
export function canShow3D() {
  // Add ?flat to the address to compare the page without 3D.
  if (new URLSearchParams(location.search).has("flat")) return false
  const n = navigator as { connection?: { saveData?: boolean } }
  return !n.connection?.saveData && CSS.supports("translate", "0 0 1px") && "roundRect" in CanvasRenderingContext2D.prototype
}
export const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches
