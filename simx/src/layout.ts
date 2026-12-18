// Geometry constants for the unified Feature #937 responsive SVG scene.
// Board coordinates stay in the original V4 landscape coordinate system
// (1000 x 613.445); orientation transforms map them into the portrait or
// landscape scene. Motor board-side anchors are illustrative only.

export const VIEWBOX = { width: 1000, height: 613.445 }
export const PORTRAIT_VIEWBOX = { width: VIEWBOX.height, height: VIEWBOX.width }

export type LayoutMode = "portrait" | "landscape"

export interface Point {
    x: number
    y: number
}

export interface Region extends Point {
    width: number
    height: number
    label: string
    id: string
}

// BLiXel 1..5, left to right. Centers of the V4 RGB LED hit rectangles.
export const BLIXELS: Point[] = [
    { x: 0.33782, y: 0.48356 },
    { x: 0.38319, y: 0.48356 },
    { x: 0.42689, y: 0.48356 },
    { x: 0.47227, y: 0.48356 },
    { x: 0.51597, y: 0.48356 },
]

// Motor terminal pairs on the left edge of the V4 artwork. Retained as board
// reference data (upper = Motor 1 / Left, lower = Motor 2 / Right).
export const MOTORS: Record<"left" | "right", Point> = {
    left: { x: 0.06387, y: 0.64658 },
    right: { x: 0.06387, y: 0.90137 },
}

// Illustrative board-side visual anchors (normalized V4 landscape coords).
// These sit inside the motor-1/motor-2 terminal rectangles; they are not a
// physical pinout and carry no polarity meaning.
export const MOTOR_BOARD_ANCHORS: Record<"left" | "right", [Point, Point]> = {
    left: [
        { x: 0.06387, y: 0.63058 },
        { x: 0.06387, y: 0.66258 },
    ],
    right: [
        { x: 0.06387, y: 0.88537 },
        { x: 0.06387, y: 0.91737 },
    ],
}

// Mirrored micro:bit 5x5 display (normalized to landscape artwork).
export const MATRIX = {
    x: 0.69849,
    y: 0.34849,
    width: 0.01143,
    height: 0.02082,
    dx: 0.03866,
    dy: 0.05370,
}

// Touch targets for the mirrored micro:bit buttons (landscape artwork coords).
export const BUTTONS = {
    A: { x: 0.72882, y: 0.24247, r: 0.03 },
    B: { x: 0.83975, y: 0.24247, r: 0.03 },
    AB: { x: 0.765, y: 0.31951, r: 0.02 },
}

// Historical portrait-normalized controls (kept for reference/tests).
export const CONTROLS = {
    AB: { x: 0.32, y: 0.085, width: 0.22, height: 0.062 },
    SHAKE: { x: 0.10, y: 0.085, r: 0.085 },
}

// Parts this panel does not simulate (documented limitation reference).
export const UNSUPPORTED: Region[] = [
    { id: "esp32", label: "ESP32", x: 0.07059, y: 0.03836, width: 0.22353, height: 0.35890 },
    { id: "microbit", label: "micro:bit", x: 0.68067, y: 0.23288, width: 0.20168, height: 0.39726 },
    { id: "oled", label: "OLED", x: 0.64706, y: 0.01370, width: 0.14286, height: 0.21918 },
    { id: "clickB", label: "mikroBUS B", x: 0.30924, y: 0.06301, width: 0.24706, height: 0.27397 },
    { id: "clickA", label: "mikroBUS A", x: 0.30924, y: 0.61096, width: 0.24706, height: 0.27397 },
    { id: "can", label: "CAN", x: 0.11429, y: 0.76712, width: 0.16471, height: 0.22192 },
    { id: "servos", label: "Servos", x: 0.60504, y: 0.62740, width: 0.06891, height: 0.12603 },
]

export const DOCK = { gap: 14, height: 210 }
export const MOTOR_ANCHORS_LOCAL: [Point, Point] = [
    { x: 94.5, y: -11.76 },
    { x: 94.5, y: 10.08 },
]

export interface ControlGeometry {
    shake: { cx: number; cy: number; r: number }
    ab: { cx: number; cy: number; width: number; height: number }
}

export interface SceneGeometry {
    width: number
    height: number
    boardX: number
    boardY: number
    boardWidth: number
    boardHeight: number
    boardTransform: string
    controls: ControlGeometry
    dockTop: number | null
}

export function sceneGeometry(layout: LayoutMode, showMotors: boolean): SceneGeometry {
    if (layout === "landscape") {
        const boardY = 84
        const boardHeight = VIEWBOX.height
        const dockTop = showMotors ? boardY + boardHeight + DOCK.gap : null
        const height = dockTop !== null ? dockTop + DOCK.height : boardY + boardHeight
        return {
            width: VIEWBOX.width,
            height,
            boardX: 0,
            boardY,
            boardWidth: VIEWBOX.width,
            boardHeight,
            boardTransform: `translate(0 ${boardY})`,
            controls: {
                shake: { cx: 74, cy: 40, r: 34 },
                ab: { cx: 240, cy: 40, width: 150, height: 48 },
            },
            dockTop,
        }
    }
    const boardY = 140
    const boardWidth = VIEWBOX.height
    const boardHeight = VIEWBOX.width
    const dockTop = showMotors ? boardY + boardHeight + DOCK.gap : null
    const height = dockTop !== null ? dockTop + DOCK.height : boardY + boardHeight
    return {
        width: boardWidth,
        height,
        boardX: 0,
        boardY,
        boardWidth,
        boardHeight,
        boardTransform: `translate(0 ${boardY + boardHeight}) rotate(-90)`,
        controls: {
            shake: { cx: 62, cy: 68, r: 48 },
            ab: { cx: 200, cy: 68, width: 138, height: 60 },
        },
        dockTop,
    }
}

/** Map a normalized V4 landscape board point into scene coordinates. */
export function boardPointToScene(point: Point, layout: LayoutMode): Point {
    if (layout === "landscape") {
        return {
            x: point.x * VIEWBOX.width,
            y: 84 + point.y * VIEWBOX.height,
        }
    }
    return {
        x: point.y * VIEWBOX.height,
        y: 140 + (1 - point.x) * VIEWBOX.width,
    }
}

export function sceneAspectRatio(layout: LayoutMode, showMotors: boolean): number {
    const g = sceneGeometry(layout, showMotors)
    return g.width / g.height
}

export function motorDockCenters(g: SceneGeometry): { left: Point; right: Point } | null {
    if (g.dockTop === null) return null
    const y = g.dockTop + 98
    return {
        left: { x: g.boardX + g.boardWidth * 0.25, y },
        right: { x: g.boardX + g.boardWidth * 0.75, y },
    }
}

function finitePoint(point: unknown): point is Point {
    return !!point && typeof point === "object"
        && Number.isFinite((point as Point).x)
        && Number.isFinite((point as Point).y)
}

/**
 * Validate declared illustrative board/motor anchors for a layout before any
 * wire is drawn. Invalid, missing, non-finite, out-of-scene or mismatched
 * anchors must never invent wire stubs; the dock shows an unavailable notice
 * while board controls and source remain untouched.
 */
export function validateMotorAnchors(
    layout: LayoutMode,
    boardAnchors: Record<"left" | "right", [Point, Point]> = MOTOR_BOARD_ANCHORS,
    localAnchors: [Point, Point] = MOTOR_ANCHORS_LOCAL,
): boolean {
    if (!boardAnchors || !Array.isArray(localAnchors) || localAnchors.length !== 2) return false
    const geometry = sceneGeometry(layout, true)
    const seen: string[] = []
    for (const side of ["left", "right"] as const) {
        const anchors = boardAnchors[side]
        if (!Array.isArray(anchors) || anchors.length !== 2) return false
        for (const anchor of anchors) {
            if (!finitePoint(anchor)) return false
            if (anchor.x < 0 || anchor.x > 1 || anchor.y < 0 || anchor.y > 1) return false
            const scene = boardPointToScene(anchor, layout)
            if (!finitePoint(scene)) return false
            if (scene.x < 0 || scene.x > geometry.width
                || scene.y < 0 || scene.y > (geometry.dockTop ?? geometry.height)) return false
            const key = `${scene.x.toFixed(3)},${scene.y.toFixed(3)}`
            if (seen.includes(key)) return false
            seen.push(key)
        }
    }
    for (const anchor of localAnchors) {
        if (!finitePoint(anchor)) return false
        if (Math.abs(anchor.x) > 100 || Math.abs(anchor.y) > 80) return false
    }
    // Local anchors must be distinct and non-collinear with the motor center.
    const cross = localAnchors[0].x * localAnchors[1].y - localAnchors[0].y * localAnchors[1].x
    if (Math.abs(cross) < 1e-6) return false
    return true
}
