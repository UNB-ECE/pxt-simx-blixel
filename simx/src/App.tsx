import { useEffect } from "react"
import { BoardScene } from "./BoardScene"
import { useMicrobitMirror } from "./useMicrobitMirror"
import { useSimxMessages } from "./useSimxMessages"
import { notifyHost, sendPanelAspectRatio } from "./simxHost"
import { sceneAspectRatio } from "./layout"
import "./App.css"

const STATUS_LABEL = {
    waiting: "waiting for a program",
    live: "live",
    stopped: "program stopped",
} as const

export function App() {
    const state = useSimxMessages()
    const { matrix, press, shake, shakeAvailable, abAvailable } = useMicrobitMirror()
    const params = new URLSearchParams(window.location.search)
    const showGrid = params.has("grid")
    // Deterministic negative fixtures (D16): force an unavailable illustration
    // or invalid anchors without touching the production defaults.
    const fixture = params.get("fixture") || ""
    const illustrationUnavailable = fixture === "illustration" || fixture === "D16a-illustration"
    const anchorsInvalid = fixture === "anchors" || fixture === "D16a-anchors"
    const layout = state.presentation?.layout === "landscape" ? "landscape" : "portrait"
    const usage = state.presentation?.usage || "unknown"
    const showMotors = usage === "used"
    const aspectRatio = sceneAspectRatio(layout, showMotors)

    const presentationActive = Boolean(state.presentation?.active)
    useEffect(() => {
        // Publish scene aspect only after the current host context is accepted
        // (panel ready -> driver context/layout -> panel aspectratio).
        if (presentationActive) sendPanelAspectRatio(aspectRatio)
    }, [aspectRatio, presentationActive])

    useEffect(() => {
        notifyHost("simx-ready")
        const unavailable = () => notifyHost("simx-unavailable")
        window.addEventListener("pagehide", unavailable)
        return () => {
            window.removeEventListener("pagehide", unavailable)
            notifyHost("simx-unavailable")
        }
    }, [])

    return (
        <div className="panel" data-layout={layout} data-motor-usage={usage}>
            <section
                className="simulator-panel board-panel"
                aria-label={showMotors ? "UNB Dev Board with TT motors" : "UNB Dev Board"}
            >
                <BoardScene
                    state={state}
                    showGrid={showGrid}
                    matrix={matrix}
                    onButton={press}
                    onShake={shake}
                    shakeAvailable={shakeAvailable}
                    abAvailable={abAvailable}
                    illustrationUnavailable={illustrationUnavailable}
                    anchorsInvalid={anchorsInvalid}
                />
            </section>
            <span className="sr-only" aria-live="polite">
                {STATUS_LABEL[state.status]}
            </span>
        </div>
    )
}
