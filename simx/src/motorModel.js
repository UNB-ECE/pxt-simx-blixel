// Pure motor-channel and animation rules for the 3D TT motor scene.
//
// Kept dependency-free so the same definitions are unit-tested with
// `node --test` and imported by the React/Three renderer.

export const BOARD_WORLD = {
    width: 10,
    // Matches the simulator scene viewBox (1000 x 613.445).
    aspect: 1000 / 613.445,
}
BOARD_WORLD.height = BOARD_WORLD.width / BOARD_WORLD.aspect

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

// Starting positions in board-world units (board plane is z = 0).
export const DEFAULT_MOTOR_POSITIONS = {
    left: { x: -4.25, y: 0.65 },
    right: { x: -4.25, y: -1.55 },
}

// Keep a dragged assembly reachable in the default board-fitted view
// (visible plane is roughly x +/-5.0 and y +/-3.067, minus the motor radius).
export const MOTOR_POSITION_BOUNDS = {
    minX: -4.55,
    maxX: 4.55,
    minY: -2.55,
    maxY: 2.55,
}

export const BASE_ANGULAR_SPEED = Math.PI * 3

export function boardPointToWorld(point) {
    const x = (Number(point.x) - 0.5) * BOARD_WORLD.width
    const y = (0.5 - Number(point.y)) * BOARD_WORLD.height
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
