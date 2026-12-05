import { afterEach, describe, expect, it, vi } from "vitest";
import { hasHardwareWebGL, resetHardwareWebGLCache } from "@/components/prismatic/hardware-webgl";

const UNMASKED_RENDERER_WEBGL = 0x9246;

function fakeCanvas(renderer: string | null, options: { webgl2?: boolean } = {}) {
  const loseContext = vi.fn();
  const gl = renderer === null ? null : {
    getExtension: (name: string) => name === "WEBGL_debug_renderer_info" ? { UNMASKED_RENDERER_WEBGL } : name === "WEBGL_lose_context" ? { loseContext } : null,
    getParameter: (id: number) => id === UNMASKED_RENDERER_WEBGL ? renderer : null
  };
  const getContext = vi.fn((type: string, attributes?: { failIfMajorPerformanceCaveat?: boolean }) => {
    expect(attributes?.failIfMajorPerformanceCaveat).toBe(true);
    return type === "webgl2" && options.webgl2 === false ? null : gl;
  });
  vi.stubGlobal("document", { createElement: () => ({ getContext }) });
  return { getContext, loseContext };
}

afterEach(() => {
  resetHardwareWebGLCache();
  vi.unstubAllGlobals();
});

describe("hasHardwareWebGL", () => {
  it("animates the wave on a real graphics card and frees the test context", () => {
    const { loseContext } = fakeCanvas("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)");
    expect(hasHardwareWebGL()).toBe(true);
    expect(loseContext).toHaveBeenCalledOnce();
  });

  it("falls back to WebGL 1 when WebGL 2 is unavailable", () => {
    fakeCanvas("Apple M2", { webgl2: false });
    expect(hasHardwareWebGL()).toBe(true);
  });

  it.each([
    "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
    "llvmpipe (LLVM 15.0.7, 256 bits)",
    "ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)"
  ])("keeps the static wave on a software renderer: %s", (renderer) => {
    fakeCanvas(renderer);
    expect(hasHardwareWebGL()).toBe(false);
  });

  it("keeps the static wave when the browser refuses a fast WebGL context", () => {
    fakeCanvas(null);
    expect(hasHardwareWebGL()).toBe(false);
  });

  it("checks once per page", () => {
    const { getContext } = fakeCanvas("Apple M2");
    hasHardwareWebGL();
    hasHardwareWebGL();
    expect(getContext).toHaveBeenCalledTimes(1);
  });
});
