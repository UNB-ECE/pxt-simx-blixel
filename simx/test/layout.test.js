import test from "node:test"
import assert from "node:assert/strict"

import {
    BLIXELS,
    BUTTONS,
    DOCK,
    MATRIX,
    MOTOR_ANCHORS_LOCAL,
    MOTOR_BOARD_ANCHORS,
    PORTRAIT_VIEWBOX,
    VIEWBOX,
    boardPointToScene,
    motorDockCenters,
    sceneAspectRatio,
    sceneGeometry,
    validateMotorAnchors,
} from "../src/layout.ts"

const EPS = 1e-6
const near = (a, b, eps = EPS) => Math.abs(a - b) <= eps

test("portrait scene is vertical, landscape scene is horizontal", () => {
    const portrait = sceneGeometry("portrait", false)
    const landscape = sceneGeometry("landscape", false)
    assert.equal(portrait.width, PORTRAIT_VIEWBOX.width)
    assert.equal(portrait.height, 1140)
    assert.ok(portrait.height > portrait.width)
    assert.equal(landscape.width, 1000)
    assert.equal(landscape.height, 84 + VIEWBOX.height)
    assert.ok(landscape.width > landscape.height)
    assert.ok(near(sceneAspectRatio("portrait", false), portrait.width / portrait.height))
    assert.ok(near(sceneAspectRatio("landscape", false), landscape.width / landscape.height))
})

test("hidden motors reserve no deck space in either layout", () => {
    for (const layout of ["portrait", "landscape"]) {
        const hidden = sceneGeometry(layout, false)
        assert.equal(hidden.dockTop, null)
        assert.equal(motorDockCenters(hidden), null)
        const shown = sceneGeometry(layout, true)
        assert.equal(shown.dockTop, shown.boardY + shown.boardHeight + DOCK.gap)
        assert.equal(shown.height, shown.dockTop + DOCK.height)
        assert.ok(shown.height > hidden.height)
    }
})

test("motor dock sits below the board, side by side, inside the scene", () => {
    for (const layout of ["portrait", "landscape"]) {
        const g = sceneGeometry(layout, true)
        const centers = motorDockCenters(g)
        assert.ok(centers)
        assert.ok(centers.left.x < centers.right.x)
        assert.equal(centers.left.y, centers.right.y)
        const boardBottom = g.boardY + g.boardHeight
        assert.ok(g.dockTop > boardBottom)
        // Assembly bounds are inside the scene and below the board bottom.
        for (const side of ["left", "right"]) {
            const c = centers[side]
            assert.ok(c.x - 70 >= 0 && c.x + 126 <= g.width)
            assert.ok(c.y - 48 >= g.dockTop)
            assert.ok(c.y + 58 < g.dockTop + DOCK.height)
            assert.ok(c.y - 34 > boardBottom)
        }
        // Motor label and status text also fit the scene.
        assert.ok(g.dockTop + DOCK.height - 10 < g.height)
    }
})

test("control band does not overlap board or motors", () => {
    for (const layout of ["portrait", "landscape"]) {
        const g = sceneGeometry(layout, true)
        const c = g.controls
        const controlsBottom = Math.max(
            c.shake.cy + c.shake.r,
            c.ab.cy + c.ab.height / 2,
        )
        assert.ok(controlsBottom <= g.boardY, `${layout} controls overlap board`)
        assert.ok(c.shake.cx - c.shake.r >= 0)
        assert.ok(c.ab.cx + c.ab.width / 2 <= g.width)
        assert.ok(c.ab.cx - c.ab.width / 2 > c.shake.cx + c.shake.r)
        assert.ok(c.shake.cy - c.shake.r >= 0)
        assert.ok(c.ab.cy - c.ab.height / 2 >= 0)
    }
})

test("boardPointToScene matches the board group transform", () => {
    const p = { x: 0.25, y: 0.75 }
    // Portrait: translate(0 1140) rotate(-90): (x*W, y*H) -> (y*H, 1140 - x*W).
    assert.deepEqual(boardPointToScene(p, "portrait"), {
        x: p.y * VIEWBOX.height,
        y: 140 + (1 - p.x) * VIEWBOX.width,
    })
    // Landscape: translate(0 84).
    assert.deepEqual(boardPointToScene(p, "landscape"), {
        x: p.x * VIEWBOX.width,
        y: 84 + p.y * VIEWBOX.height,
    })
})

test("declared anchors validate in both layouts and endpoints match board mapping", () => {
    assert.equal(validateMotorAnchors("portrait"), true)
    assert.equal(validateMotorAnchors("landscape"), true)
    for (const layout of ["portrait", "landscape"]) {
        const g = sceneGeometry(layout, true)
        const centers = motorDockCenters(g)
        for (const side of ["left", "right"]) {
            MOTOR_BOARD_ANCHORS[side].forEach((anchor, index) => {
                const scene = boardPointToScene(anchor, layout)
                assert.ok(scene.x >= 0 && scene.x <= g.width)
                assert.ok(scene.y >= 0 && scene.y <= g.dockTop)
                const motorAnchor = {
                    x: centers[side].x + MOTOR_ANCHORS_LOCAL[index].x * (side === "right" ? -1 : 1),
                    y: centers[side].y + MOTOR_ANCHORS_LOCAL[index].y,
                }
                assert.ok(motorAnchor.x >= 0 && motorAnchor.x <= g.width)
                assert.ok(motorAnchor.y > g.dockTop - 40 && motorAnchor.y < g.dockTop + DOCK.height)
            })
        }
        // Left/right channel anchor sets are disjoint and ordered by terminal region.
        const left = MOTOR_BOARD_ANCHORS.left.map(p => boardPointToScene(p, layout))
        const right = MOTOR_BOARD_ANCHORS.right.map(p => boardPointToScene(p, layout))
        const leftKey = left.map(p => `${p.x},${p.y}`)
        for (const p of right) assert.equal(leftKey.includes(`${p.x},${p.y}`), false)
        if (layout === "landscape") {
            assert.ok(left[0].y < right[0].y)
        } else {
            assert.ok(left[0].x < right[0].x)
        }
    }
})

test("invalid, missing, NaN, out-of-scene or mismatched anchors are rejected", () => {
    const base = MOTOR_BOARD_ANCHORS
    assert.equal(validateMotorAnchors("portrait", { left: [{ x: 0.06, y: NaN }, base.left[1]], right: base.right }), false)
    assert.equal(validateMotorAnchors("landscape", { left: [{ x: -0.1, y: 0.63 }, base.left[1]], right: base.right }), false)
    assert.equal(validateMotorAnchors("portrait", { left: base.left, right: base.left }), false)
    assert.equal(validateMotorAnchors("landscape", { left: [base.left[0]], right: base.right }), false)
    assert.equal(validateMotorAnchors("portrait", base, [{ x: NaN, y: -28 }, MOTOR_ANCHORS_LOCAL[1]]), false)
    assert.equal(validateMotorAnchors("landscape", base, [MOTOR_ANCHORS_LOCAL[0], MOTOR_ANCHORS_LOCAL[0]]), false)
    assert.equal(validateMotorAnchors("portrait", base, [{ x: -180, y: -28 }, MOTOR_ANCHORS_LOCAL[1]]), false)
})

test("overlay calibration constants remain normalized on the V4 artwork", () => {
    assert.equal(BLIXELS.length, 5)
    for (const p of BLIXELS) {
        assert.ok(p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1)
    }
    for (const key of ["A", "B"]) {
        assert.ok(BUTTONS[key].x > 0 && BUTTONS[key].x < 1)
        assert.ok(BUTTONS[key].y > 0 && BUTTONS[key].y < 1)
        assert.ok(BUTTONS[key].r > 0)
    }
    assert.ok(MATRIX.x + 4 * MATRIX.dx + MATRIX.width <= 1)
    assert.ok(MATRIX.y + 4 * MATRIX.dy + MATRIX.height <= 1)
})
