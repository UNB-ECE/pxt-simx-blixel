// Normalized (0-1) positions on the board artwork. They are deliberately
// independent of the image pixel size: swapping the artwork only requires
// recalibrating these numbers, not rewriting the scene.
//
// Coordinates were measured on the supplied render (2634x1486). Use the
// calibration grid (`?grid` or the dev button) to refine them.

export const VIEWBOX = { width: 1000, height: 564 }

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

// BLiXel 1..5, left to right.
export const BLIXELS: Point[] = [
    { x: 0.279, y: 0.474 },
    { x: 0.313, y: 0.474 },
    { x: 0.347, y: 0.474 },
    { x: 0.381, y: 0.474 },
    { x: 0.415, y: 0.474 },
]

export const MOTORS: Record<"left" | "right", Point> = {
    left: { x: 0.135, y: 0.64 },
    right: { x: 0.135, y: 0.75 },
}

// Parts this panel does not simulate. They are drawn only as dashed regions
// so the limitation is visible instead of implied.
export const UNSUPPORTED: Region[] = [
    { id: "esp32", label: "ESP32", x: 0.13, y: 0.09, width: 0.19, height: 0.3 },
    { id: "microbit", label: "micro:bit", x: 0.42, y: 0.06, width: 0.13, height: 0.36 },
    { id: "oled", label: "OLED", x: 0.62, y: 0.05, width: 0.12, height: 0.1 },
    { id: "clickB", label: "mikroBUS B", x: 0.31, y: 0.25, width: 0.12, height: 0.22 },
    { id: "clickA", label: "mikroBUS A", x: 0.33, y: 0.55, width: 0.14, height: 0.28 },
    { id: "can", label: "CAN", x: 0.15, y: 0.68, width: 0.15, height: 0.12 },
    { id: "servos", label: "Servos", x: 0.62, y: 0.62, width: 0.13, height: 0.12 },
]
