/** Returns whether the browser can create a WebGL context for the 3D motor view. */
export function supportsWebGL(): boolean {
    if (typeof document === "undefined") return false
    try {
        const canvas = document.createElement("canvas")
        const gl = canvas.getContext("webgl2") || canvas.getContext("webgl")
        return Boolean(gl)
    } catch {
        return false
    }
}
