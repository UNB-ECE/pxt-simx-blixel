import boardArt from "./assets/unbdev-board.png"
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
    const arrow = motor.direction === "forward"
        ? "→"
        : motor.direction === "backward" ? "←" : "■"
    const bar = Math.max(0, Math.min(100, motor.speed))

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
            <text x={-40} y={-8} className="motor-label">{label}</text>
            <text x={-40} y={16} className="motor-arrow">{arrow}</text>
            <text x={40} y={-8} textAnchor="end" className="motor-speed">
                {motor.speed}%
            </text>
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
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label="UNB Dev Board, showing the five BLiXel LEDs and the motors"
        >
            <image href={boardArt} x={0} y={0} width={width} height={height} />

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
                    <text
                        x={(region.x + region.width / 2) * width}
                        y={(region.y + region.height / 2) * height}
                        textAnchor="middle"
                    >
                        {region.label}
                    </text>
                </g>
            ))}

            {BLIXELS.map((position, index) => {
                const pixel = state.blixel.pixels[index] || 0
                const fill = pixelCss(pixel, state.blixel.brightness)
                const glow = pixel === 0 ? 0 : (state.blixel.brightness / 255) * 0.55
                return (
                    <g
                        key={index}
                        className="blixel"
                        transform={`translate(${position.x * width} ${position.y * height})`}
                    >
                        <title>
                            BLiXel {index + 1}: {fill}
                        </title>
                        <circle r={24} className="blixel-glow" fill={fill} opacity={glow} />
                        <circle r={13} className="blixel-base" />
                        <circle r={10} fill={fill} className="blixel-light" />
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
