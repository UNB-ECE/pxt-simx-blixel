import { CHANNEL } from "./protocol.js"

/**
 * Posts a lifecycle message to the editor that hosts the simulator panel.
 *
 * The editor only hides its main micro:bit visualization after this panel
 * reports ready, and restores it when the panel reports unavailable. The
 * same-origin deployed editor receives these messages; a cross-origin local
 * development page silently ignores them.
 */
export function notifyHost(type: "simx-ready" | "simx-unavailable") {
    if (!window.parent || window.parent === window) return
    const params = new URLSearchParams(window.location.search)
    const origin = params.get("parentOrigin") || window.location.origin
    try {
        window.parent.postMessage({ type, channel: CHANNEL }, origin)
    } catch {
        // Cross-origin local dev: the host policy simply stays inactive.
    }
}
