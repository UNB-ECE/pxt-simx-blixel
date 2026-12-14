import { BoardArt } from "./BoardArt"
import { useState, type CSSProperties } from "react"
import { BLIXELS, BUTTONS, MATRIX, MOTORS, UNSUPPORTED, VIEWBOX } from "./layout"
import type { MicrobitButton } from "./useMicrobitMirror"
import type { Point } from "./layout"
import { pixelCss } from "./protocol.js"
import type { MotorState, SimxState } from "./protocol.js"

/** Inputs supplied by the app shell and the simx protocol hook. */
interface Props {
    state: SimxState
    showGrid: boolean
    matrix: boolean[]
    onButton: (button: MicrobitButton, down: boolean) => void
}

/**
 * A transparent, keyboard-accessible touch target over one micro:bit button.
 *
 * The overlay forwards presses to the main micro:bit simulator through
 * `onButton`; the pressed ring is the only visible feedback the panel adds,
 * because the button artwork itself is part of the board image.
 */
function BoardButton({
    button,
    cx,
    cy,
    r,
    onButton,
}: {
    button: MicrobitButton
    cx: number
    cy: number
    r: number
    onButton: (button: MicrobitButton, down: boolean) => void
}) {
    const [pressed, setPressed] = useState(false)
    const set = (down: boolean) => {
        setPressed(down)
        onButton(button, down)
    }

    return (
        <g
            role="button"
            tabIndex={0}
            aria-label={`Press ${button} button`}
            className="board-button-hit"
            onPointerDown={event => {
                event.preventDefault()
                set(true)
            }}
            onPointerUp={() => set(false)}
            onPointerLeave={() => set(false)}
            onPointerCancel={() => set(false)}
            onKeyDown={event => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    set(true)
                }
            }}
            onKeyUp={event => {
                if (event.key === "Enter" || event.key === " ") set(false)
            }}
        >
            <circle cx={cx} cy={cy} r={r} fill="transparent" />
            {pressed && <circle cx={cx} cy={cy} r={r} className="board-button-pressed" />}
        </g>
    )
}

/**
 * Draws the optional ten-by-ten calibration grid used while aligning the
 * overlays with a new artwork revision (`?grid` in the panel URL).
 */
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

/** Inputs for one motor-channel indicator. */
interface MotorProps {
    label: string
    position: Point
    motor: MotorState
    enabled: boolean
}

/**
 * Draws the commanded state of one motor channel as a wheel: the ring shows
 * speed, the spokes spin with direction, and the marker reports forward,
 * backward or brake. It is an indicator, not a physical simulation.
 */
function MotorIndicator({ label, position, motor, enabled }: MotorProps) {
    const x = position.x * VIEWBOX.width
    const y = position.y * VIEWBOX.height
    const speed = Math.max(0, Math.min(100, motor.speed))
    const moving = enabled && motor.direction !== "brake" && speed > 0
    const duration = moving ? Math.max(0.35, 2.4 - (speed / 100) * 2.05) : 1
    const spokesStyle: CSSProperties = {
        animationName: moving ? "wheel-spin" : "none",
        animationDuration: `${duration}s`,
        animationDirection: motor.direction === "backward" ? "reverse" : "normal",
    }
    const direction = motor.direction === "forward"
        ? <polygon points="35,-8 35,8 50,0" className="motor-direction" />
        : motor.direction === "backward"
            ? <polygon points="50,-8 50,8 35,0" className="motor-direction" />
            : <rect x={35} y={-6} width={12} height={12} rx={2} className="motor-brake" />

    return (
        <g
            className={enabled ? "motor" : "motor motor-off"}
            transform={`translate(${x} ${y})`}
        >
            <title>
                {label} motor: {enabled ? "enabled" : "disabled"},{" "}
                {motor.direction} at {motor.speed}%
            </title>
            <circle r={31} className="motor-speed-track" />
            <circle
                r={31}
                pathLength={100}
                className="motor-speed-ring"
                strokeDasharray={`${speed} 100`}
                transform="rotate(-90)"
            />
            <circle r={26} className="motor-tire" />
            <circle r={20} className="motor-rim" />
            <g className="motor-spokes" style={spokesStyle}>
                {[0, 45, 90, 135].map(angle => (
                    <line
                        key={angle}
                        x1={-17}
                        y1={0}
                        x2={17}
                        y2={0}
                        transform={`rotate(${angle})`}
                        className="motor-spoke"
                    />
                ))}
            </g>
            <circle r={5} className="motor-hub" />
            {direction}
        </g>
    )
}

/**
 * Renders the board artwork and every live overlay: the mirrored micro:bit
 * display and buttons, the five BLiXel LEDs, both motor indicators, and the
 * dashed regions for hardware the panel does not simulate.
 *
 * Positions come from `layout.ts`, which is calibrated against the V4 front
 * artwork's own coordinate layer.
 */
export function BoardScene({ state, showGrid, matrix, onButton }: Props) {
    const { width, height } = VIEWBOX

    return (
        <svg
            className="board-scene"
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="xMidYMid meet"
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

            {/* Mirrored micro:bit 5x5 display. The rectangles use the same
                pixel grid as the artwork, so lit pixels sit exactly on the
                drawn matrix instead of floating over it. */}
            {matrix.map((on, index) => {
                const column = index % 5
                const row = Math.floor(index / 5)
                return (
                    <rect
                        key={index}
                        x={(MATRIX.x + column * MATRIX.dx) * width}
                        y={(MATRIX.y + row * MATRIX.dy) * height}
                        width={MATRIX.width * width}
                        height={MATRIX.height * height}
                        rx={1.5}
                        className={on ? "microbit-led-on" : "microbit-led-off"}
                    />
                )
            })}

            {/* Mirrored micro:bit buttons. The artwork carries the physical
                button faces; these targets only forward presses. */}
            <BoardButton
                button="A"
                cx={BUTTONS.A.x * width}
                cy={BUTTONS.A.y * height}
                r={BUTTONS.A.r * width}
                onButton={onButton}
            />
            <BoardButton
                button="B"
                cx={BUTTONS.B.x * width}
                cy={BUTTONS.B.y * height}
                r={BUTTONS.B.r * width}
                onButton={onButton}
            />
            <BoardButton
                button="A+B"
                cx={BUTTONS.AB.x * width}
                cy={BUTTONS.AB.y * height}
                r={BUTTONS.AB.r * width}
                onButton={onButton}
            />

            {BLIXELS.map((position, index) => {
                const pixel = state.blixel.pixels[index] || 0
                const full = pixelCss(pixel, 255)
                const fill = pixelCss(pixel, state.blixel.brightness)
                // The lens is filled with the designated colour at full
                // saturation; brightness dims the halo instead of turning the
                // package centre dark at low settings such as 20%.
                const lit = pixel !== 0 && state.blixel.brightness > 0
                const glow = lit ? 0.35 + 0.65 * (state.blixel.brightness / 255) : 0
                return (
                    <g
                        key={index}
                        className="blixel"
                        transform={`translate(${position.x * width} ${position.y * height})`}
                    >
                        <title>
                            BLiXel {index + 1}: {fill}
                        </title>
                        {lit && (
                            <>
                                <circle r={30} className="blixel-glow" fill={full} opacity={glow * 0.6} />
                                <circle
                                    r={12}
                                    fill={full}
                                    stroke={full}
                                    strokeWidth={2.5}
                                    strokeOpacity={0.95}
                                    className="blixel-light"
                                />
                            </>
                        )}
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
