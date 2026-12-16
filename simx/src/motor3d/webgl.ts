let cachedSupport: boolean | undefined

/** Returns whether the browser can create a WebGL context for the 3D motor view. */
export function supportsWebGL(): boolean {
    if (cachedSupport !== undefined) return cachedSupport
    if (typeof document === "undefined") return false
    try {
        const canvas = document.createElement("canvas")
        const gl = (canvas.getContext("webgl2") || canvas.getContext("webgl")) as WebGLRenderingContext | null
        if (gl) {
            const lose = gl.getExtension("WEBGL_lose_context")
            lose?.loseContext()
        }
        cachedSupport = Boolean(gl)
    } catch {
        cachedSupport = false
    }
    return cachedSupport
}
