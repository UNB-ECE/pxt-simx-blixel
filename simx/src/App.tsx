import { BoardScene } from "./BoardScene"
import { useMicrobitMirror } from "./useMicrobitMirror"
import { useSimxMessages } from "./useSimxMessages"
import "./App.css"

const STATUS_LABEL = {
    waiting: "waiting for a program",
    live: "live",
    stopped: "program stopped",
} as const

export function App() {
    const state = useSimxMessages()
    const { matrix, press } = useMicrobitMirror()
    const showGrid = new URLSearchParams(window.location.search).has("grid")

    return (
        <div className="panel">
            <BoardScene
                state={state}
                showGrid={showGrid}
                matrix={matrix}
                onButton={press}
            />
            <span className="sr-only" aria-live="polite">
                {STATUS_LABEL[state.status]}
            </span>
        </div>
    )
}
