// Pure motor-channel and animation rules for the 2D SVG TT motor scene.
//
// Kept dependency-free so the same definitions are unit-tested with
// `node --test` and imported by the React/SVG scene renderer.

// The board artwork is rotated 90 degrees counter-clockwise (portrait) and a
// motor deck sits below the board image so the 2D SVG motors render outside it.
const ORIGINAL_ASPECT = 1000 / 613.445
export const BOARD_WORLD = {
    width: 10 / ORIGINAL_ASPECT,
    height: 10,
    aspect: 1 / ORIGINAL_ASPECT,
}
// Standalone TT motor panel world (two motors side by side with terminal
// stubs at the top), separate from the DevBoard panel.
export const SCENE_WORLD = {
    width: BOARD_WORLD.width,
    height: 3.8,
    aspect: BOARD_WORLD.width / 3.8,
}
export const DEFAULT_VIEW_TARGET = { x: 0, y: 0, z: 0 }
export const MOTOR_TERMINALS = {
    left: { x: -1.35, y: 1.35 },
    right: { x: 1.35, y: 1.35 },
}

export const MOTOR_CHANNELS = {
    left: {
        id: "left",
        label: "Motor 1 (Left)",
        wireColor: "#f26b6b",
    },
    right: {
        id: "right",
        label: "Motor 2 (Right)",
        wireColor: "#7fb4ff",
    },
}

// Starting positions in the standalone TT motor panel.
export const DEFAULT_MOTOR_POSITIONS = {
    left: { x: -1.35, y: -0.15 },
    right: { x: 1.35, y: -0.15 },
}

// Keep a dragged assembly reachable in the TT motor panel.
export const MOTOR_POSITION_BOUNDS = {
    minX: -2.5,
    maxX: 2.5,
    minY: -1.35,
    maxY: 1.15,
}

export const BASE_ANGULAR_SPEED = Math.PI * 3

// Map an original artwork normalized point through the 90-degree
// counter-clockwise rotation into portrait scene-world coordinates.
export function boardPointToWorld(point) {
    const x = (Number(point.y) - 0.5) * BOARD_WORLD.width
    const y = (Number(point.x) - 0.5) * BOARD_WORLD.height
    return { x, y }
}

export function channelForSide(side) {
    return MOTOR_CHANNELS[side] || MOTOR_CHANNELS.left
}

export function isMotorDriven(motor, enabled, status) {
    if (!motor || status !== "live" || !enabled) return false
    if (motor.direction !== "forward" && motor.direction !== "backward") return false
    const speed = Number(motor.speed)
    return Number.isFinite(speed) && speed > 0
}

/**
 * Signed angular velocity in radians per second. Direction and speed are
 * visually proportional; brake, zero speed, disabled driver and a stopped
 * simulator all return zero so powered rotation halts without losing angle.
 */
export function motorAngularVelocity(motor, enabled, status) {
    if (!isMotorDriven(motor, enabled, status)) return 0
    const speed = Math.max(0, Math.min(100, Number(motor.speed) || 0))
    const direction = motor.direction === "forward" ? 1 : -1
    return direction * (speed / 100) * BASE_ANGULAR_SPEED
}

export function advanceWheelAngle(angle, motor, enabled, status, deltaSeconds) {
    const velocity = motorAngularVelocity(motor, enabled, status)
    if (!velocity || !Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return angle
    return angle + velocity * deltaSeconds
}

export function clampMotorPosition(position) {
    return {
        x: Math.max(MOTOR_POSITION_BOUNDS.minX, Math.min(MOTOR_POSITION_BOUNDS.maxX, position.x)),
        y: Math.max(MOTOR_POSITION_BOUNDS.minY, Math.min(MOTOR_POSITION_BOUNDS.maxY, position.y)),
    }
}

/** Wire endpoint on the motor body relative to its assembly position. */
export function motorWireAnchor(position) {
    return { x: position.x - 0.35, y: position.y + 0.13, z: 0.04 }
}

/** Project an SVG-layout terminal point onto the same board plane as the 3D scene. */
export function boardTerminalFor(side, terminals) {
    const point = terminals && terminals[side]
    return point ? boardPointToWorld(point) : { x: 0, y: 0 }
}
