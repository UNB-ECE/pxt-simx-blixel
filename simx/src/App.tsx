import { useEffect, useMemo, useState } from "react"
import { BoardScene } from "./BoardScene"
import { MotorStage } from "./MotorStage"
import { supportsWebGL } from "./motor3d/webgl"
import { useMicrobitMirror } from "./useMicrobitMirror"
import { useSimxMessages } from "./useSimxMessages"
import { notifyHost } from "./simxHost"
import "./App.css"

const STATUS_LABEL = {
    waiting: "waiting for a program",
    live: "live",
    stopped: "program stopped",
} as const

export function App() {
    const state = useSimxMessages()
    const { matrix, press, shake, shakeAvailable, abAvailable } = useMicrobitMirror()
    const showGrid = new URLSearchParams(window.location.search).has("grid")
    const [motor3dFailed, setMotor3dFailed] = useState(false)
    const showFlatMotors = useMemo(
        () => !supportsWebGL() || new URLSearchParams(window.location.search).has("no3d"),
        [],
    ) || motor3dFailed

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
        <div className="panel">
            <div className="scene-wrap">
                <BoardScene
                    state={state}
                    showGrid={showGrid}
                    matrix={matrix}
                    onButton={press}
                    onShake={shake}
                    shakeAvailable={shakeAvailable}
                    abAvailable={abAvailable}
                    showFlatMotors={showFlatMotors}
                />
                <MotorStage state={state} onFallback={() => setMotor3dFailed(true)} />
            </div>
            <span className="sr-only" aria-live="polite">
                {STATUS_LABEL[state.status]}
            </span>
        </div>
    )
}
