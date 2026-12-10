import { BoardArt } from "./BoardArt"
import { BLIXELS, MOTORS, UNSUPPORTED, VIEWBOX } from "./layout"
import type { Point } from "./layout"
import { pixelCss } from "./protocol.js"
import type { MotorState, SimxState } from "./protocol.js"

interface Props {
    state: SimxState
    showGrid: boolean
}

function CalibrationGrid() {
    const { width, height } = VIEWBOX
    const lines = []
    for (let i = 1; i < 10; i += 1) {
        const x = (width * i) / 10
        const y = (height * i) / 10
        lines.push(
            <line key={`v${i}`} x1={x} y1={0} x2={x} y2={height} />,
            <line key={`h${i}`} x1={0} y1={y} x2={width} y2={y} />,
        )
    }
    return <g className="calibration-grid">{lines}</g>
}

interface MotorProps {
    label: string
    position: Point
    motor: MotorState
    enabled: boolean
}

function MotorIndicator({ label, position, motor, enabled }: MotorProps) {
    const x = position.x * VIEWBOX.width
    const y = position.y * VIEWBOX.height
    const bar = Math.max(0, Math.min(100, motor.speed))
    const direction = motor.direction === "forward"
        ? <polygon points="-44,12 -44,-12 -22,0" className="motor-arrow-shape" />
        : motor.direction === "backward"
            ? <polygon points="-22,12 -22,-12 -44,0" className="motor-arrow-shape" />
            : <rect x={-40} y={-7} width={14} height={14} rx={2} className="motor-stop-shape" />

    return (
        <g
            className={enabled ? "motor" : "motor motor-off"}
            transform={`translate(${x} ${y})`}
        >
            <title>
                {label} motor: {enabled ? "enabled" : "disabled"},{" "}
                {motor.direction} at {motor.speed}%
            </title>
            <rect x={-52} y={-30} width={104} height={60} rx={9} className="motor-box" />
            {direction}
            <rect x={-40} y={22} width={80} height={5} rx={2.5} className="speed-track" />
            <rect
                x={-40}
                y={22}
                width={(80 * bar) / 100}
                height={5}
                rx={2.5}
                className="speed-fill"
            />
        </g>
    )
}

export function BoardScene({ state, showGrid }: Props) {
    const { width, height } = VIEWBOX

    return (
        <svg
            className="board-scene"
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="xMidYMid slice"
            role="img"
            aria-label="UNB Dev Board, showing the five BLiXel LEDs and the motors"
        >
            <BoardArt />

            {showGrid && <CalibrationGrid />}

            {UNSUPPORTED.map(region => (
                <g key={region.id} className="unsupported">
                    <title>{region.label}: not simulated</title>
                    <rect
                        x={region.x * width}
                        y={region.y * height}
                        width={region.width * width}
                        height={region.height * height}
                        rx={8}
                    />
                </g>
            ))}

            {BLIXELS.map((position, index) => {
                const pixel = state.blixel.pixels[index] || 0
                const full = pixelCss(pixel, 255)
                const fill = pixelCss(pixel, state.blixel.brightness)
                // A dim command still has to be visible on the dark board: the
                // halo keeps a floor and the full-colour ring carries the hue.
                const glow = pixel === 0 ? 0 : 0.35 + 0.65 * (state.blixel.brightness / 255)
                return (
                    <g
                        key={index}
                        className="blixel"
                        transform={`translate(${position.x * width} ${position.y * height})`}
                    >
                        <title>
                            BLiXel {index + 1}: {fill}
                        </title>
                        <circle r={30} className="blixel-glow" fill={full} opacity={glow * 0.6} />
                        <circle r={15} className="blixel-base" />
                        <circle
                            r={12}
                            fill={fill}
                            stroke={pixel ? full : "transparent"}
                            strokeWidth={2.5}
                            strokeOpacity={0.95}
                            className="blixel-light"
                        />
                    </g>
                )
            })}

            <MotorIndicator
                label="L"
                position={MOTORS.left}
                motor={state.motors.left}
                enabled={state.motors.enabled}
            />
            <MotorIndicator
                label="R"
                position={MOTORS.right}
                motor={state.motors.right}
                enabled={state.motors.enabled}
            />
        </svg>
    )
}
