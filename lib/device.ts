/** Old phones and visitors who save data get still pictures in place of 3D. */
export function canShow3D() {
  // Add ?flat to the address to compare the page without 3D.
  if (new URLSearchParams(location.search).has("flat")) return false
  const n = navigator as { deviceMemory?: number; connection?: { saveData?: boolean } }
  if ((n.deviceMemory ?? 8) < 2 || n.connection?.saveData) return false
  try {
    const gl = document.createElement("canvas").getContext("webgl2")
    gl?.getExtension("WEBGL_lose_context")?.loseContext()
    return Boolean(gl)
  } catch {
    return false
  }
}
export const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches
