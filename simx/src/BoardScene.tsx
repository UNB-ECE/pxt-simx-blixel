import { BoardArt } from "./BoardArt"
import { useEffect, useRef, useState } from "react"
import { BLIXELS, BUTTONS, CONTROLS, MATRIX, MOTORS, PORTRAIT_VIEWBOX, SCENE_VIEWBOX, VIEWBOX } from "./layout"
import type { MicrobitButton } from "./useMicrobitMirror"
import type { Point } from "./layout"
import { pixelCss } from "./protocol.js"
import type { MotorState, SimxState } from "./protocol.js"

/** Inputs supplied by the app shell and the simx protocol hook. */
interface Props {
    state: SimxState
    showGrid: boolean
    matrix: number[]
    onButton: (button: MicrobitButton, down: boolean) => void
    onShake: () => void
    shakeAvailable: boolean
    abAvailable: boolean
    showFlatMotors?: boolean
}

/**
 * Visible purple A / green B control over the mirrored micro:bit buttons.
 * The buttons rotate with the vertical board artwork, while the letter stays
 * upright for readability.
 */
function BoardButton({
    button,
    cx,
    cy,
    r,
    onButton,
}: {
    button: "A" | "B"
    cx: number
    cy: number
    r: number
    onButton: (button: MicrobitButton, down: boolean) => void
}) {
    const [pressed, setPressed] = useState(false)
    const pressedRef = useRef(false)
    const set = (down: boolean) => {
        if (down === pressedRef.current) return
        pressedRef.current = down
        setPressed(down)
        onButton(button, down)
    }

    return (
        <g
            role="button"
            tabIndex={0}
            aria-label={`Press ${button} button`}
            className={`board-button-hit board-button-${button === "A" ? "a" : "b"}`}
            onPointerDown={event => {
                event.preventDefault()
                set(true)
            }}
            onPointerUp={() => set(false)}
            onPointerLeave={() => { if (pressedRef.current) set(false) }}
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
            <title>{button} button</title>
            <circle cx={cx} cy={cy} r={r} className="board-button-visible" />
            <text
                x={cx}
                y={cy}
                textAnchor="middle"
                dominantBaseline="central"
                className="board-button-label"
                transform={`rotate(90 ${cx} ${cy})`}
                aria-hidden="true"
            >
                {button}
            </text>
            {pressed && <circle cx={cx} cy={cy} r={r} className="board-button-pressed" />}
        </g>
    )
}

/**
 * White native-style A+B control that mirrors the combined micro:bit button.
 * Pressing sends down; releasing sends up so the native button pair produces
 * one combined event rather than independent A and B clicks.
 */
function ABControl({
    cx,
    cy,
    width,
    height,
    available,
    onButton,
}: {
    cx: number
    cy: number
    width: number
    height: number
    available: boolean
    onButton: (button: MicrobitButton, down: boolean) => void
}) {
    const [pressed, setPressed] = useState(false)
    const pressedRef = useRef(false)
    const press = (down: boolean) => {
        if (!available || down === pressedRef.current) return
        pressedRef.current = down
        setPressed(down)
        onButton("A+B", down)
    }
    return (
        <g
            role="button"
            tabIndex={available ? 0 : -1}
            aria-label="Press A+B button"
            aria-disabled={!available}
            className={`scene-control scene-control-ab${available ? "" : " scene-control-unavailable"}`}
            onPointerDown={event => {
                event.preventDefault()
                press(true)
            }}
            onPointerUp={() => press(false)}
            onPointerLeave={() => { if (pressedRef.current) press(false) }}
            onPointerCancel={() => press(false)}
            onKeyDown={event => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    if (available && !pressedRef.current) press(true)
                }
            }}
            onKeyUp={event => {
                if (event.key === "Enter" || event.key === " ") press(false)
            }}
        >
            <title>A+B button</title>
            <rect
                x={cx - width / 2}
                y={cy - height / 2}
                width={width}
                height={height}
                rx={height / 2}
                className="scene-control-surface"
            />
            <text
                x={cx}
                y={cy}
                textAnchor="middle"
                dominantBaseline="central"
                className="scene-control-label"
                aria-hidden="true"
            >
                A+B
            </text>
            {pressed && available && (
                <rect
                    x={cx - width / 2}
                    y={cy - height / 2}
                    width={width}
                    height={height}
                    rx={height / 2}
                    className="scene-control-pressed"
                />
            )}
        </g>
    )
}

/**
 * White native-style SHAKE gesture token in the top-left control cluster,
 * activating the native shake gesture on release.
 */
function ShakeControl({
    cx,
    cy,
    r,
    available,
    onShake,
}: {
    cx: number
    cy: number
    r: number
    available: boolean
    onShake: () => void
}) {
    const [pressed, setPressed] = useState(false)
    const pressedRef = useRef(false)
    const release = () => {
        if (!pressedRef.current) return
        pressedRef.current = false
        setPressed(false)
        if (available) onShake()
    }
    const down = () => {
        if (!available) return
        pressedRef.current = true
        setPressed(true)
    }
    return (
        <g
            role="button"
            tabIndex={available ? 0 : -1}
            aria-label="Shake"
            aria-disabled={!available}
            className={`scene-control scene-control-shake${pressed ? " is-pressed" : ""}${available ? "" : " scene-control-unavailable"}`}
            onPointerDown={event => {
                event.preventDefault()
                down()
            }}
            onPointerUp={release}
            onPointerLeave={() => { pressedRef.current = false; setPressed(false) }}
            onPointerCancel={() => { pressedRef.current = false; setPressed(false) }}
            onKeyDown={event => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault()
                    down()
                }
            }}
            onKeyUp={event => {
                if (event.key === "Enter" || event.key === " ") release()
            }}
        >
            <title>Shake</title>
            <circle cx={cx} cy={cy} r={r} className="scene-control-surface" />
            <path
                d={`M ${cx - r * 0.42} ${cy - r * 0.28} q ${r * 0.14} ${-r * 0.32} ${r * 0.28} 0 q ${r * 0.14} ${r * 0.32} ${r * 0.28} 0 q ${r * 0.14} ${-r * 0.32} ${r * 0.28} 0`}
                className="scene-control-icon"
            />
            <path
                d={`M ${cx - r * 0.52} ${cy - r * 0.52} q ${r * 0.17} ${-r * 0.18} ${r * 0.34} 0`}
                className="scene-control-wave"
            />
            <path
                d={`M ${cx + r * 0.18} ${cy - r * 0.06} q ${r * 0.17} ${r * 0.18} ${r * 0.34} 0`}
                className="scene-control-wave"
            />
            <text
                x={cx}
                y={cy + r * 0.48}
                textAnchor="middle"
                dominantBaseline="central"
                className="scene-control-label scene-control-label-shake"
                aria-hidden="true"
            >
                SHAKE
            </text>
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
    const spokesStyle = {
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
 * Renders the vertical board scene (rotated 90 degrees counter-clockwise),
 * mirrored micro:bit display, colored A/B controls, BLiXel LEDs, white
 * top-left SHAKE/A+B controls and the flat fallback motor indicators.
 *
 * The 3D TT motor canvas is a sibling overlay in MotorStage so the motors sit
 * in the deck below the board image instead of over the artwork.
 */
export function BoardScene({
    state,
    showGrid,
    matrix,
    onButton,
    onShake,
    shakeAvailable,
    abAvailable,
    showFlatMotors = true,
}: Props) {
    const { width, height } = VIEWBOX
    const ledWidth = MATRIX.width * width
    const ledHeight = MATRIX.height * height
    const portrait = PORTRAIT_VIEWBOX
    const scene = SCENE_VIEWBOX
    const shakeRef = useRef<SVGGElement>(null)
    const shakeTimer = useRef<number | undefined>(undefined)

    useEffect(() => () => window.clearTimeout(shakeTimer.current), [])

    const triggerShake = () => {
        const target = shakeRef.current
        const layer = target?.closest(".scene-wrap")?.querySelector<HTMLElement>(".motor3d-layer")
        const animated: Element[] = []
        if (target) animated.push(target)
        if (layer) animated.push(layer)
        animated.forEach(el => {
            el.classList.remove("is-shaking")
            void el.getBoundingClientRect()
            el.classList.add("is-shaking")
        })
        window.clearTimeout(shakeTimer.current)
        shakeTimer.current = window.setTimeout(() => {
            animated.forEach(el => el.classList.remove("is-shaking"))
        }, 600)
        onShake()
    }

    return (
        <svg
            className="board-scene"
            viewBox={`0 0 ${scene.width} ${scene.height}`}
            preserveAspectRatio="xMidYMid meet"
            role="group"
            aria-label="UNB Dev Board, showing the five BLiXel LEDs and the motors"
        >
            <desc>
                Not simulated: ESP32, micro:bit module, OLED, mikroBUS A/B, CAN, and servos.
            </desc>
            <defs>
                <radialGradient id="microbit-led-halo" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#ff3b30" stopOpacity="0.9" />
                    <stop offset="42%" stopColor="#ff3b30" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="#ff3b30" stopOpacity="0" />
                </radialGradient>
            </defs>

            {/* Original landscape coordinates are rotated 90 degrees CCW into
                the portrait viewBox: (x, y) -> (y, 1000 - x). */}
            <g transform={`translate(0 ${VIEWBOX.width}) rotate(-90)`}>
                <g ref={shakeRef} className="board-shake-target">
                    <BoardArt />

                    {showGrid && <CalibrationGrid />}

                    {/* Mirrored micro:bit 5x5 display. */}
                    {matrix.map((level, index) => {
                        const column = index % 5
                        const row = Math.floor(index / 5)
                        const x = (MATRIX.x + column * MATRIX.dx) * width
                        const y = (MATRIX.y + row * MATRIX.dy) * height
                        const intensity = Math.max(0, Math.min(1, Number(level) || 0))
                        const cx = x + ledWidth / 2
                        const cy = y + ledHeight / 2
                        if (intensity <= 0) {
                            return (
                                <rect
                                    key={index}
                                    x={x}
                                    y={y}
                                    width={ledWidth}
                                    height={ledHeight}
                                    rx={1.5}
                                    className="microbit-led-off"
                                />
                            )
                        }
                        return (
                            <g key={index} className="microbit-led-pixel">
                                <ellipse
                                    cx={cx}
                                    cy={cy}
                                    rx={ledWidth * 1.55}
                                    ry={ledHeight * 1.25}
                                    fill="url(#microbit-led-halo)"
                                    opacity={intensity}
                                    className="microbit-led-halo"
                                />
                                <rect
                                    x={x}
                                    y={y}
                                    width={ledWidth}
                                    height={ledHeight}
                                    rx={1.5}
                                    fill="#ff2d2d"
                                    opacity={0.2 + 0.8 * intensity}
                                    className="microbit-led-on"
                                />
                            </g>
                        )
                    })}

                    {/* Individual A/B controls colored purple and green. */}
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

                    {BLIXELS.map((position, index) => {
                        const pixel = state.blixel.pixels[index] || 0
                        const full = pixelCss(pixel, 255)
                        const fill = pixelCss(pixel, state.blixel.brightness)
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

                    {showFlatMotors && (
                        <>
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
                        </>
                    )}
                </g>
            </g>

            {/* White native-style controls stay upright at the top-left of the
                vertical simulator image. */}
            <ABControl
                cx={CONTROLS.AB.x * portrait.width}
                cy={CONTROLS.AB.y * portrait.height}
                width={CONTROLS.AB.width * portrait.width}
                height={CONTROLS.AB.height * portrait.height}
                available={abAvailable}
                onButton={onButton}
            />
            <ShakeControl
                cx={CONTROLS.SHAKE.x * portrait.width}
                cy={CONTROLS.SHAKE.y * portrait.height}
                r={CONTROLS.SHAKE.r * portrait.width}
                available={shakeAvailable}
                onShake={triggerShake}
            />
        </svg>
    )
}
