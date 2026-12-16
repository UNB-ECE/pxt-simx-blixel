import { useCallback, useEffect, useState } from "react"
import { ledIntensityFromOpacity, matrixChanged } from "./protocol.js"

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

function isShown(element: Element | null, view: Window | null): boolean {
    if (!element) return false
    if (view) {
        const style = view.getComputedStyle(element)
        if (style.visibility === "hidden" || style.display === "none") return false
    }
    return (element as SVGElement).style?.visibility !== "hidden"
}

/**
 * Mirrors the micro:bit main simulator's LED matrix and forwards native
 * button and gesture input.
 *
 * The panel is a separate iframe and the extension channel cannot see native
 * display or input state. In the deployed editor every frame is same-origin,
 * so the panel reads the documented simulator DOM (`.sim-led` opacity for
 * intensity and `aria-label` controls for A, B, A+B and SHAKE). In local
 * development the frames are cross-origin; this hook then degrades to an idle
 * matrix and inert controls instead of failing.
 */
export function useMicrobitMirror() {
    const [matrix, setMatrix] = useState<number[]>(() => Array(LED_COUNT).fill(0))
    const [controls, setControls] = useState({ shake: false, ab: false })

    useEffect(() => {
        const read = () => {
            const doc = simulatorDocument()
            if (!doc) return
            const view = doc.defaultView
            const leds = Array.from(doc.querySelectorAll<SVGElement>(".sim-led"))
            if (leds.length >= LED_COUNT) {
                const next = leds.slice(0, LED_COUNT).map(
                    led => ledIntensityFromOpacity(parseFloat(led.style.opacity || "0")),
                )
                setMatrix(prev => (matrixChanged(prev, next) ? next : prev))
            }
            const shake = isShown(doc.querySelector('[aria-label="Shake"]'), view)
            const ab = isShown(doc.querySelector('[aria-label="A+B"]'), view)
            setControls(prev => (prev.shake === shake && prev.ab === ab ? prev : { shake, ab }))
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

    const shake = useCallback(() => {
        const doc = simulatorDocument()
        const target = doc?.querySelector('[aria-label="Shake"]')
        if (!target) return
        // Native SHAKE fires on release, matching its pointer/keyboard handler.
        target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))
        target.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }))
    }, [])

    return {
        matrix,
        press,
        shake,
        shakeAvailable: controls.shake,
        abAvailable: controls.ab,
    }
}
