import { BoardArt } from "./BoardArt"
import { useEffect, useRef, useState } from "react"
import {
    BLIXELS,
    BUTTONS,
    MATRIX,
    VIEWBOX,
    sceneGeometry,
    type LayoutMode,
} from "./layout"
import { MotorDock } from "./MotorDock"
import type { MicrobitButton } from "./useMicrobitMirror"
import { pixelCss } from "./protocol.js"
import type { SimxState } from "./protocol.js"

/** Inputs supplied by the app shell and the simx protocol hook. */
interface Props {
    state: SimxState
    showGrid: boolean
    matrix: number[]
    onButton: (button: MicrobitButton, down: boolean) => void
    onShake: () => void
    shakeAvailable: boolean
    abAvailable: boolean
    illustrationUnavailable?: boolean
    anchorsInvalid?: boolean
}

/**
 * Visible purple A / green B control over the mirrored micro:bit buttons.
 * In the portrait scene the board artwork is rotated, so the label is
 * counter-rotated to stay upright; in landscape it stays upright naturally.
 */
function BoardButton({
    button,
    cx,
    cy,
    r,
    layout,
    onButton,
}: {
    button: "A" | "B"
    cx: number
    cy: number
    r: number
    layout: LayoutMode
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
                transform={layout === "portrait" ? `rotate(90 ${cx} ${cy})` : undefined}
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
    labelSize,
    available,
    onButton,
}: {
    cx: number
    cy: number
    width: number
    height: number
    labelSize: number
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
                style={{ fontSize: `${labelSize}px` }}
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
    labelSize,
    available,
    onShake,
}: {
    cx: number
    cy: number
    r: number
    labelSize: number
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
                style={{ fontSize: `${labelSize}px` }}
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

/**
 * Unified responsive Feature #937 SVG scene: Dev Board artwork with mirrored
 * display, colored A/B controls, BLiXel LEDs and white SHAKE/A+B controls,
 * plus a conditional 2D SVG TT motor dock when the accepted presentation
 * context reports that the running program uses the motor API.
 */
export function BoardScene({
    state,
    showGrid,
    matrix,
    onButton,
    onShake,
    shakeAvailable,
    abAvailable,
    illustrationUnavailable = false,
    anchorsInvalid = false,
}: Props) {
    const layout: LayoutMode = state.presentation?.layout === "landscape"
        ? "landscape"
        : "portrait"
    const usage = state.presentation?.usage || "unknown"
    const showMotors = usage === "used"
    const geometry = sceneGeometry(layout, showMotors)
    const controls = geometry.controls
    const { width, height } = VIEWBOX
    const ledWidth = MATRIX.width * width
    const ledHeight = MATRIX.height * height
    const shakeRef = useRef<SVGGElement>(null)
    const shakeTimer = useRef<number | undefined>(undefined)
    const [artUnavailable, setArtUnavailable] = useState(false)

    useEffect(() => () => window.clearTimeout(shakeTimer.current), [])

    const triggerShake = () => {
        const root = shakeRef.current?.closest(".simulator-panel")
        if (root) {
            root.classList.remove("is-shaking")
            void root.getBoundingClientRect()
            root.classList.add("is-shaking")
            window.clearTimeout(shakeTimer.current)
            shakeTimer.current = window.setTimeout(
                () => root.classList.remove("is-shaking"),
                600,
            )
        }
        onShake()
    }

    const portrait = layout === "portrait"
    const abLabelSize = portrait ? 24 : 22
    const shakeLabelSize = portrait ? 17 : 14
    const desc = showMotors
        ? "UNB Dev Board scene with two illustrative 2D SVG TT motors below the board. Illustrative connections — not a wiring diagram. Not simulated: ESP32, micro:bit module, OLED, mikroBUS A/B, CAN, and servos."
        : "UNB Dev Board scene with the five BLiXel LEDs and controls. Not simulated: ESP32, micro:bit module, OLED, mikroBUS A/B, CAN, and servos."

    return (
        <svg
            className="board-scene"
            data-layout={layout}
            data-motor-usage={usage}
            data-show-motors={showMotors ? "true" : "false"}
            viewBox={`0 0 ${geometry.width} ${geometry.height}`}
            preserveAspectRatio="xMidYMid meet"
            role="group"
            aria-label="UNB Dev Board"
        >
            <desc>{desc}</desc>
            <defs>
                <radialGradient id="microbit-led-halo" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#ff3b30" stopOpacity="0.9" />
                    <stop offset="42%" stopColor="#ff3b30" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="#ff3b30" stopOpacity="0" />
                </radialGradient>
            </defs>

            <rect
                x={0}
                y={0}
                width={geometry.width}
                height={geometry.height}
                className="scene-background"
            />

            {/* Board artwork and calibrated overlays in canonical V4 landscape
                coordinates, mapped into the active layout by boardTransform. */}
            <g transform={geometry.boardTransform}>
                <g ref={shakeRef} className="board-art-group">
                    <BoardArt onError={() => setArtUnavailable(true)} />
                    {artUnavailable && (
                        <text
                            x={VIEWBOX.width / 2}
                            y={VIEWBOX.height / 2}
                            textAnchor="middle"
                            className="artwork-unavailable"
                            role="note"
                        >
                            Board artwork unavailable
                        </text>
                    )}

                    {showGrid && <CalibrationGrid />}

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

                    <BoardButton
                        button="A"
                        cx={BUTTONS.A.x * width}
                        cy={BUTTONS.A.y * height}
                        r={BUTTONS.A.r * width}
                        layout={layout}
                        onButton={onButton}
                    />
                    <BoardButton
                        button="B"
                        cx={BUTTONS.B.x * width}
                        cy={BUTTONS.B.y * height}
                        r={BUTTONS.B.r * width}
                        layout={layout}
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
                </g>
            </g>

            {showMotors && (
                <MotorDock
                    state={state}
                    geometry={geometry}
                    layout={layout}
                    illustrationUnavailable={illustrationUnavailable}
                    anchorsInvalid={anchorsInvalid}
                />
            )}

            {/* White native-style controls stay upright in the top band. */}
            <ABControl
                cx={controls.ab.cx}
                cy={controls.ab.cy}
                width={controls.ab.width}
                height={controls.ab.height}
                labelSize={abLabelSize}
                available={abAvailable}
                onButton={onButton}
            />
            <ShakeControl
                cx={controls.shake.cx}
                cy={controls.shake.cy}
                r={controls.shake.r}
                labelSize={shakeLabelSize}
                available={shakeAvailable}
                onShake={triggerShake}
            />
        </svg>
    )
}
