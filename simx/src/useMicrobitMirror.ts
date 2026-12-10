import { useCallback, useEffect, useState } from "react"

const LED_COUNT = 25
const POLL_MS = 150

export type MicrobitButton = "A" | "B" | "A+B"

function simulatorDocument(): Document | null {
    try {
        if (!window.parent || window.parent === window) return null
        const parent = window.parent.document
        const frame =
            parent.querySelector<HTMLIFrameElement>('#simulators iframe[src*="simulator.html"]') ||
            parent.querySelector<HTMLIFrameElement>('iframe[src*="simulator.html"]')
        return frame?.contentDocument || null
    } catch {
        // Cross-origin in the local Vite dev server; the mirror stays off.
        return null
    }
}

/**
 * Mirrors the micro:bit main simulator's LED matrix and forwards button presses.
 *
 * The panel is a separate iframe and the extension channel cannot see native
 * display or button state. In the deployed editor every frame is same-origin,
 * so the panel reads the documented simulator DOM (`.sim-led` opacity) and
 * dispatches pointer events on the button elements. In local development the
 * frames are cross-origin; this hook then degrades to an idle matrix and
 * inert buttons instead of failing.
 */
export function useMicrobitMirror() {
    const [matrix, setMatrix] = useState<boolean[]>(() => Array(LED_COUNT).fill(false))

    useEffect(() => {
        const read = () => {
            const doc = simulatorDocument()
            if (!doc) return
            const leds = Array.from(doc.querySelectorAll<SVGElement>(".sim-led"))
            if (leds.length < LED_COUNT) return
            const next = leds.slice(0, LED_COUNT).map(
                led => parseFloat(led.style.opacity || "0") > 0.5,
            )
            setMatrix(prev => (prev.every((value, i) => value === next[i]) ? prev : next))
        }
        read()
        const timer = window.setInterval(read, POLL_MS)
        return () => window.clearInterval(timer)
    }, [])

    const press = useCallback((button: MicrobitButton, down: boolean) => {
        const doc = simulatorDocument()
        const target = doc?.querySelector(`[aria-label="${button}"]`)
        if (!target) return
        target.dispatchEvent(
            new PointerEvent(down ? "pointerdown" : "pointerup", { bubbles: true }),
        )
    }, [])

    return { matrix, press }
}
