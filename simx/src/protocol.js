// Protocol v1 for the UNB Dev Board simulator panel.
//
// This module is dependency-free on purpose: it is plain ESM so the same file
// can be unit-tested with `node --test` and imported by the React app.

export const CHANNEL = "unb-ece/pxt-unbdev-board"
export const PROTOCOL_VERSION = 1
export const PIXEL_COUNT = 5

const DIRECTIONS = ["forward", "backward", "brake"]
const SIDES = ["left", "right"]
const MAX_DIAGNOSTICS = 20

export function initialState() {
    return {
        status: "waiting",
        protocol: 0,
        blixel: { pixels: [0, 0, 0, 0, 0], brightness: 255 },
        motors: {
            enabled: false,
            left: { direction: "brake", speed: 0 },
            right: { direction: "brake", speed: 0 },
        },
        unsupported: [],
        diagnostics: [],
    }
}

function clamp(value, min, max) {
    const n = typeof value === "number" ? value : Number(value)
    if (!Number.isFinite(n)) return min
    return Math.min(max, Math.max(min, Math.round(n)))
}

function normalizePixel(value) {
    const n = Number(value)
    if (!Number.isFinite(n)) return 0
    return Math.trunc(n) & 0xffffff
}

export function normalizePixels(value) {
    const list = Array.isArray(value) ? value : []
    const pixels = []
    for (let i = 0; i < PIXEL_COUNT; i += 1) pixels.push(normalizePixel(list[i]))
    return pixels
}

function normalizeMotor(value, fallback) {
    const source = value && typeof value === "object" ? value : {}
    const direction = DIRECTIONS.includes(source.direction)
        ? source.direction
        : fallback.direction
    const speed = direction === "brake" ? 0 : clamp(source.speed, 0, 100)
    return { direction, speed }
}

function withDiagnostic(state, message) {
    if (state.diagnostics.includes(message)) return state
    return {
        ...state,
        diagnostics: [...state.diagnostics, message].slice(-MAX_DIAGNOSTICS),
    }
}

export function parseMessage(text) {
    if (typeof text !== "string" || text.length === 0) return null
    let value
    try {
        value = JSON.parse(text)
    } catch {
        return null
    }
    if (!value || typeof value !== "object" || Array.isArray(value)) return null
    if (typeof value.type !== "string") return null
    return value
}

export function reduce(state, message) {
    if (!message || typeof message.type !== "string") return state

    const version = Number(message.v)
    const base = Number.isFinite(version) && version > PROTOCOL_VERSION
        ? withDiagnostic(state, `protocol v${version} is newer than v${PROTOCOL_VERSION}`)
        : state

    switch (message.type) {
        case "init":
            return {
                ...initialState(),
                protocol: Number.isFinite(version) ? version : PROTOCOL_VERSION,
            }

        case "state":
            return {
                ...base,
                status: "live",
                protocol: Number.isFinite(version) ? version : base.protocol,
                blixel: {
                    pixels: normalizePixels(message.blixel && message.blixel.pixels),
                    brightness: clamp(
                        message.blixel && message.blixel.brightness,
                        0,
                        255,
                    ),
                },
                motors: {
                    enabled: Boolean(message.motors && message.motors.enabled),
                    left: normalizeMotor(
                        message.motors && message.motors.left,
                        base.motors.left,
                    ),
                    right: normalizeMotor(
                        message.motors && message.motors.right,
                        base.motors.right,
                    ),
                },
            }

        case "blixel":
            return {
                ...base,
                status: "live",
                blixel: {
                    pixels: normalizePixels(message.pixels),
                    brightness: clamp(
                        message.brightness === undefined
                            ? base.blixel.brightness
                            : message.brightness,
                        0,
                        255,
                    ),
                },
            }

        case "motor": {
            if (!SIDES.includes(message.motor)) {
                return withDiagnostic(base, `unknown motor side: ${message.motor}`)
            }
            const side = message.motor
            return {
                ...base,
                status: "live",
                motors: {
                    ...base.motors,
                    [side]: normalizeMotor(message, base.motors[side]),
                },
            }
        }

        case "motor-enable":
            return {
                ...base,
                status: "live",
                motors: {
                    ...base.motors,
                    enabled: Boolean(message.enabled),
                },
            }

        case "unsupported": {
            const feature = typeof message.feature === "string"
                ? message.feature
                : "unknown feature"
            const unsupported = base.unsupported.includes(feature)
                ? base.unsupported
                : [...base.unsupported, feature]
            return { ...base, unsupported }
        }

        default:
            return withDiagnostic(base, `unknown message type: ${message.type}`)
    }
}

export function applyDriverEvent(state, event) {
    if (!event || typeof event.type !== "string") return state
    if (event.type === "run") return { ...state, status: "live" }
    if (event.type === "stop" || event.type === "killed") {
        return { ...state, status: "stopped" }
    }
    return state
}

export function pixelCss(pixel, brightness) {
    const value = normalizePixel(pixel)
    const scale = clamp(brightness, 0, 255) / 255
    const r = Math.round(((value >> 16) & 0xff) * scale)
    const g = Math.round(((value >> 8) & 0xff) * scale)
    const b = Math.round((value & 0xff) * scale)
    return `rgb(${r} ${g} ${b})`
}

// Convert the main simulator's `.sim-led` opacity into normalized 0..1
// intensity. The micro:bit simulator maps a lit LED to opacity
// (brightness/255 * 155 + 100)/255, so a plain opacity threshold would lose
// low and intermediate brightness levels.
export function ledIntensityFromOpacity(opacity) {
    const n = Number(opacity)
    if (!Number.isFinite(n) || n <= 0) return 0
    const brightness = (n * 255 - 100) / 155
    return Math.round(Math.max(0, Math.min(1, brightness)) * 1000) / 1000
}

export function matrixChanged(previous, next, tolerance = 0.005) {
    if (!Array.isArray(previous) || previous.length !== next.length) return true
    for (let i = 0; i < next.length; i += 1) {
        if (Math.abs((previous[i] || 0) - (next[i] || 0)) > tolerance) return true
    }
    return false
}
