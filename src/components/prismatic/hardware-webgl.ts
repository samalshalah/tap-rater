// The animated wave is drawn with WebGL. On a computer without a usable graphics card
// (and on Google's PageSpeed/Lighthouse machines) the browser draws WebGL on the CPU,
// which keeps the main thread busy for as long as the page is open. There we keep the
// static wave image instead. Visitors with a graphics card see the same animation as before.
const softwareRenderer = /swiftshader|llvmpipe|softpipe|software|basic render/i;

let cached: boolean | undefined;

export function hasHardwareWebGL(): boolean {
  if (cached !== undefined) return cached;
  try {
    const canvas = document.createElement("canvas");
    const options = { failIfMajorPerformanceCaveat: true };
    const gl = (canvas.getContext("webgl2", options) ?? canvas.getContext("webgl", options)) as WebGLRenderingContext | null;
    if (!gl) return (cached = false);
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) ?? "") : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return (cached = !softwareRenderer.test(renderer));
  } catch {
    return (cached = false);
  }
}

/** Tests only. */
export function resetHardwareWebGLCache() {
  cached = undefined;
}
