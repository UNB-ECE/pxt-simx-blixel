import { useEffect, useRef, useState } from "react"
import { advanceWheelAngle, isMotorDriven } from "./motorModel.js"
import {
    DOCK,
    MOTOR_ANCHORS_LOCAL,
    MOTOR_BOARD_ANCHORS,
    boardPointToScene,
    motorDockCenters,
    validateMotorAnchors,
    type LayoutMode,
    type Point,
    type SceneGeometry,
} from "./layout"
import type { MotorSide, MotorState, SimxState } from "./protocol.js"

const CHANNEL_LABELS: Record<MotorSide, string> = {
    left: "Motor 1 / Left",
    right: "Motor 2 / Right",
}

const WIRE_COLORS: Record<MotorSide, [string, string]> = {
    left: ["#1d4ed8", "#3b82f6"],
    right: ["#b45309", "#d97706"],
}

export const ILLUSTRATIVE_DISCLAIMER = "Illustrative connections — not a wiring diagram"

function useReducedMotion(): boolean {
    const query = "(prefers-reduced-motion: reduce)"
    const [reduced, setReduced] = useState(() =>
        typeof window !== "undefined" && window.matchMedia
            ? window.matchMedia(query).matches
            : false,
    )
    useEffect(() => {
        if (typeof window === "undefined" || !window.matchMedia) return
        const media = window.matchMedia(query)
        const onChange = () => setReduced(media.matches)
        media.addEventListener?.("change", onChange)
        return () => media.removeEventListener?.("change", onChange)
    }, [])
    return reduced
}

interface Angles {
    left: number
    right: number
}

/**
 * Single RAF scheduler for both wheel/shaft pivots. Zero schedulers when the
 * dock is hidden, stopped, disabled/braked/zero-speed or reduced motion is on.
 */
function useMotorAngles(
    state: SimxState,
    showMotors: boolean,
    reducedMotion: boolean,
    generation: number,
): Angles {
    const [angles, setAngles] = useState<Angles>({ left: 0, right: 0 })
    const anglesRef = useRef<Angles>({ left: 0, right: 0 })

    useEffect(() => {
        anglesRef.current = { left: 0, right: 0 }
        setAngles({ left: 0, right: 0 })
    }, [generation])

    const motors = state.motors
    const active = showMotors && !reducedMotion
        && (isMotorDriven(motors.left, motors.enabled, state.status)
            || isMotorDriven(motors.right, motors.enabled, state.status))
    // Latest command state is read through a ref so the single RAF loop can
    // continue across same-mode updates and is torn down immediately whenever
    // `active` flips (stop, brake, zero speed, disabled, hidden, reduced).
    const liveRef = useRef({
        enabled: motors.enabled,
        left: motors.left,
        right: motors.right,
        status: state.status,
    })
    liveRef.current = {
        enabled: motors.enabled,
        left: motors.left,
        right: motors.right,
        status: state.status,
    }

    useEffect(() => {
        if (!active) return
        let raf = 0
        let previous = 0
        const step = (timestamp: number) => {
            if (!previous) previous = timestamp
            const delta = Math.min(0.1, Math.max(0, (timestamp - previous) / 1000))
            previous = timestamp
            const live = liveRef.current
            const next = {
                left: advanceWheelAngle(anglesRef.current.left, live.left, live.enabled, live.status, delta),
                right: advanceWheelAngle(anglesRef.current.right, live.right, live.enabled, live.status, delta),
            }
            if (next.left !== anglesRef.current.left || next.right !== anglesRef.current.right) {
                anglesRef.current = next
                setAngles(next)
            }
            raf = window.requestAnimationFrame(step)
        }
        raf = window.requestAnimationFrame(step)
        return () => window.cancelAnimationFrame(raf)
    }, [active, generation])

    return reducedMotion ? { left: 0, right: 0 } : angles
}

function statusText(state: SimxState, side: MotorSide): string {
    if (state.status !== "live") return "stopped"
    if (!state.motors.enabled) return "driver disabled"
    const motor: MotorState = state.motors[side]
    if (motor.direction === "brake" || !motor.speed) return "stopped"
    return `${motor.direction} ${motor.speed}%`
}

function MotorAssembly({
    side,
    center,
    motor,
    state,
    angle,
}: {
    side: MotorSide
    center: Point
    motor: MotorState
    state: SimxState
    angle: number
}) {
    const label = CHANNEL_LABELS[side]
    const driven = isMotorDriven(motor, state.motors.enabled, state.status)
    // Gearbox ends at center.x + 48; the wheel sits beyond a visible 18-unit
    // shaft so the rotor/wheel assembly is recognizable on screen.
    const wheelX = center.x + 96
    const wheelY = center.y
    const wheelDeg = (angle * 180) / Math.PI
    const status = statusText(state, side)
    return (
        <g
            className={`tt-motor-assembly tt-motor-${side}${driven ? " is-driven" : ""}`}
            role="group"
            aria-label={`${label}: ${status}`}
            data-channel={side}
        >
            <title>{`${label}: ${status}`}</title>
            <text x={center.x} y={center.y - 48} textAnchor="middle" className="motor-label">
                {label}
            </text>
            {/* Motor body and gearbox (fixed). */}
            <rect
                x={center.x - 70}
                y={center.y - 26}
                width={78}
                height={56}
                rx={10}
                className="tt-motor-body"
            />
            <rect
                x={center.x + 8}
                y={center.y - 30}
                width={40}
                height={64}
                rx={8}
                className="tt-motor-gearbox"
            />
            <circle cx={center.x - 38} cy={center.y} r={15} className="tt-motor-can" />
            <line
                x1={center.x + 48}
                y1={center.y}
                x2={wheelX}
                y2={wheelY}
                className="tt-motor-shaft"
            />
            {/* Two wire anchors on top of the motor body. */}
            {MOTOR_ANCHORS_LOCAL.map((anchor, index) => (
                <circle
                    key={index}
                    cx={center.x + anchor.x}
                    cy={center.y + anchor.y}
                    r={5}
                    className="tt-motor-anchor"
                    data-anchor={`${side}-${index}`}
                />
            ))}
            {/* Wheel and shaft share one pivot; only the rotor rotates. */}
            <g
                className="tt-motor-rotor"
                transform={`rotate(${wheelDeg.toFixed(2)} ${wheelX} ${wheelY})`}
                data-pivot={`${wheelX.toFixed(2)},${wheelY.toFixed(2)}`}
            >
                <circle cx={wheelX} cy={wheelY} r={30} className="tt-motor-tire" />
                <circle cx={wheelX} cy={wheelY} r={20} className="tt-motor-rim" />
                {[0, 60, 120].map(deg => (
                    <line
                        key={deg}
                        x1={wheelX - 17}
                        y1={wheelY}
                        x2={wheelX + 17}
                        y2={wheelY}
                        transform={`rotate(${deg} ${wheelX} ${wheelY})`}
                        className="tt-motor-spoke"
                    />
                ))}
                <circle cx={wheelX} cy={wheelY} r={6} className="tt-motor-hub" />
            </g>
            <text x={center.x} y={center.y + 58} textAnchor="middle" className="motor-state">
                {status}
            </text>
        </g>
    )
}

function wirePath(
    from: Point,
    to: Point,
    layout: LayoutMode,
    geometry: SceneGeometry,
    index: number,
): string {
    const boardBottom = geometry.boardY + geometry.boardHeight
    const routeY = boardBottom + 8 + index * 4
    if (layout === "landscape") {
        return `M ${from.x} ${from.y} C ${from.x - 16} ${from.y + 40}, ${from.x} ${routeY}, ${to.x} ${routeY - 12} C ${to.x} ${routeY}, ${to.x} ${to.y - 18}, ${to.x} ${to.y}`
    }
    const spread = index === 0 ? -10 : 10
    return `M ${from.x} ${from.y} C ${from.x + spread} ${from.y + 35}, ${to.x} ${to.y - 45}, ${to.x} ${to.y}`
}

export function MotorDock({
    state,
    geometry,
    layout,
    illustrationUnavailable = false,
    anchorsInvalid = false,
}: {
    state: SimxState
    geometry: SceneGeometry
    layout: LayoutMode
    illustrationUnavailable?: boolean
    anchorsInvalid?: boolean
}) {
    const reducedMotion = useReducedMotion()
    const generation = state.presentation?.generation || 0
    const unavailable = illustrationUnavailable || !Number.isFinite(geometry.dockTop ?? NaN)
    const anchorsValid = !anchorsInvalid && validateMotorAnchors(layout)
    const angles = useMotorAngles(state, !unavailable, reducedMotion, generation)
    const centers = motorDockCenters(geometry)
    if (!centers || geometry.dockTop === null) return null

    const wires: { key: string; d: string; color: string; title: string }[] = []
    if (!unavailable && anchorsValid) {
        for (const side of ["left", "right"] as const) {
            const boardAnchors = MOTOR_BOARD_ANCHORS[side].map(p => boardPointToScene(p, layout))
            MOTOR_ANCHORS_LOCAL.forEach((anchor, index) => {
                const from = boardAnchors[index]
                const to = { x: centers[side].x + anchor.x, y: centers[side].y + anchor.y }
                wires.push({
                    key: `wire-${side}-${index}`,
                    d: wirePath(from, to, layout, geometry, index),
                    color: WIRE_COLORS[side][index],
                    title: `${CHANNEL_LABELS[side]} illustrative connection ${index + 1}`,
                })
            })
        }
    }

    const disclaimerY = geometry.dockTop + DOCK.height - 14
    const noticeY = geometry.dockTop + 88
    return (
        <g
            className={`motor-dock${unavailable ? " is-unavailable" : ""}`}
            data-layout={layout}
            data-illustration-unavailable={unavailable ? "true" : "false"}
            data-anchors-valid={anchorsValid ? "true" : "false"}
            role="group"
            aria-label="TT motors"
        >
            {!unavailable && anchorsValid && (
                <g className="wire-layer" aria-label="Illustrative connections">
                    {wires.map(wire => (
                        <path key={wire.key} d={wire.d} className="illustrative-wire" stroke={wire.color}>
                            <title>{wire.title}</title>
                        </path>
                    ))}
                </g>
            )}
            {unavailable ? (
                <text x={geometry.width / 2} y={noticeY} textAnchor="middle" className="illustration-unavailable">
                    Motor illustration unavailable
                </text>
            ) : (
                <>
                    {!anchorsValid && (
                        <text x={geometry.width / 2} y={noticeY - 20} textAnchor="middle" className="illustration-unavailable">
                            Motor connections unavailable — invalid anchors
                        </text>
                    )}
                    {(["left", "right"] as const).map(side => (
                        <MotorAssembly
                            key={side}
                            side={side}
                            center={centers[side]}
                            motor={state.motors[side]}
                            state={state}
                            angle={side === "left" ? angles.left : angles.right}
                        />
                    ))}
                </>
            )}
            <text
                x={geometry.width / 2}
                y={disclaimerY}
                textAnchor="middle"
                className="illustrative-disclaimer"
                role="note"
            >
                {ILLUSTRATIVE_DISCLAIMER}
            </text>
        </g>
    )
}
