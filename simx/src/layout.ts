// Normalized (0-1) positions on the UNB Dev Board front artwork. They are
// deliberately independent of the image pixel size: swapping the artwork only
// requires recalibrating these numbers, not rewriting the scene.
//
// The current artwork is the supplied V4 front render. Its visible crop is
// 595x365 (the SVG viewBox "90 55 595 365"), so the scene keeps the same
// 1.6301 aspect ratio at 1000x613.445. Every position below was read from the
// coordinate layer embedded in that file, so the live overlays sit on the
// components the artwork actually draws.

export const VIEWBOX = { width: 1000, height: 613.445 }

// The board is presented vertically by rotating the artwork 90 degrees
// counter-clockwise, so the rendered scene viewBox swaps width and height.
export const PORTRAIT_VIEWBOX = { width: VIEWBOX.height, height: VIEWBOX.width }

// Full portrait scene viewBox including the bottom deck reserved for 3D TT
// motors (118% of board height). SVG and Three.js camera share this framing so
// wires and board overlays align at every responsive/fullscreen aspect ratio.
export const SCENE_VIEWBOX = {
    width: PORTRAIT_VIEWBOX.width,
    height: PORTRAIT_VIEWBOX.height * 1.18,
}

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

// Motor terminal pairs on the left edge. The V4 artwork labels them Motor 1
// and Motor 2; the panel maps those to the left and right channels.
export const MOTORS: Record<"left" | "right", Point> = {
    left: { x: 0.06387, y: 0.64658 },
    right: { x: 0.06387, y: 0.90137 },
}

// Mirrored micro:bit 5x5 display. The V4 artwork spaces its LED pixels on a
// 23 x 19.6 px grid; these normalized values carry one pixel's size and the
// grid pitch into the scene.
export const MATRIX = {
    x: 0.69849,
    y: 0.34849,
    width: 0.01143,
    height: 0.02082,
    dx: 0.03866,
    dy: 0.05370,
}

// Touch targets for the mirrored micro:bit buttons. The artwork has A, B and
// reset buttons; A+B remains a convenience target below them, matching the
// combined button of the main micro:bit simulator. Radii are normalized to
// the scene width.
export const BUTTONS = {
    A: { x: 0.72882, y: 0.24247, r: 0.03 },
    B: { x: 0.83975, y: 0.24247, r: 0.03 },
    AB: { x: 0.765, y: 0.31951, r: 0.02 },
}

// White native-style SHAKE and A+B controls in the top-left corner of the
// vertical simulator image. Coordinates are normalized to PORTRAIT_VIEWBOX.
export const CONTROLS = {
    AB: { x: 0.32, y: 0.085, width: 0.22, height: 0.062 },
    SHAKE: { x: 0.10, y: 0.085, r: 0.085 },
}

// Parts this panel does not simulate. Feature #906 removed the dashed overlay
// rendering; this list remains the documented limitation reference (the SVG
// exposes an accessible description instead).
export const UNSUPPORTED: Region[] = [
    { id: "esp32", label: "ESP32", x: 0.07059, y: 0.03836, width: 0.22353, height: 0.35890 },
    { id: "microbit", label: "micro:bit", x: 0.68067, y: 0.23288, width: 0.20168, height: 0.39726 },
    { id: "oled", label: "OLED", x: 0.64706, y: 0.01370, width: 0.14286, height: 0.21918 },
    { id: "clickB", label: "mikroBUS B", x: 0.30924, y: 0.06301, width: 0.24706, height: 0.27397 },
    { id: "clickA", label: "mikroBUS A", x: 0.30924, y: 0.61096, width: 0.24706, height: 0.27397 },
    { id: "can", label: "CAN", x: 0.11429, y: 0.76712, width: 0.16471, height: 0.22192 },
    { id: "servos", label: "Servos", x: 0.60504, y: 0.62740, width: 0.06891, height: 0.12603 },
]
