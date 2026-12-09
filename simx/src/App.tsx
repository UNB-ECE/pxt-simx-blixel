import { useState } from "react"
import { BoardScene } from "./BoardScene"
import { UNSUPPORTED } from "./layout"
import { useSimxMessages } from "./useSimxMessages"
import "./App.css"

const STATUS_LABEL = {
    waiting: "waiting for a program",
    live: "live",
    stopped: "program stopped",
} as const

export function App() {
    const state = useSimxMessages()
    const [showGrid, setShowGrid] = useState(
        () => new URLSearchParams(window.location.search).has("grid"),
    )

    return (
        <div className="panel">
            <header className="panel-header">
                <div>
                    <h1>UNB Dev Board simulator</h1>
                    <p className="subtitle">
                        BLiXel LEDs and motors · commanded state only
                    </p>
                </div>
                <span className={`status status-${state.status}`} aria-live="polite">
                    {STATUS_LABEL[state.status]}
                </span>
            </header>

            <div className="scene-wrap">
                <BoardScene state={state} showGrid={showGrid} />
            </div>

            <footer className="panel-footer">
                <ul className="legend">
                    <li><span className="dot dot-live" />BLiXel LEDs and motors</li>
                    {UNSUPPORTED.map(region => (
                        <li key={region.id}>
                            <span className="dot dot-off" />
                            {region.label}: not simulated
                        </li>
                    ))}
                </ul>
                {state.unsupported.length > 0 && (
                    <p className="unsupported-note">
                        Reported unsupported: {state.unsupported.join(", ")}
                    </p>
                )}
                {state.diagnostics.length > 0 && (
                    <details className="diagnostics">
                        <summary>protocol notes</summary>
                        <ul>
                            {state.diagnostics.map(note => (
                                <li key={note}>{note}</li>
                            ))}
                        </ul>
                    </details>
                )}
                {import.meta.env.DEV && (
                    <button
                        type="button"
                        className="grid-toggle"
                        onClick={() => setShowGrid(value => !value)}
                    >
                        {showGrid ? "hide calibration grid" : "show calibration grid"}
                    </button>
                )}
            </footer>
        </div>
    )
}
