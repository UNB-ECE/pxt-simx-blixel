import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import {
    BASE_ANGULAR_SPEED,
    BOARD_WORLD,
    SCENE_WORLD,
    DEFAULT_VIEW_TARGET,
    DEFAULT_MOTOR_POSITIONS,
    MOTOR_CHANNELS,
    MOTOR_POSITION_BOUNDS,
    advanceWheelAngle,
    boardPointToWorld,
    boardTerminalFor,
    channelForSide,
    clampMotorPosition,
    isMotorDriven,
    motorAngularVelocity,
    motorWireAnchor,
} from "../src/motorModel.js"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

function glbJson(file) {
    const data = fs.readFileSync(file)
    assert.equal(data.toString("ascii", 0, 4), "glTF")
    assert.equal(data.readUInt32LE(4), 2)
    const length = data.readUInt32LE(12)
    return JSON.parse(data.toString("utf8", 20, 20 + length))
}

test("channel mapping assigns left/right to distinct wired motor channels", () => {
    assert.equal(MOTOR_CHANNELS.left.id, "left")
    assert.equal(MOTOR_CHANNELS.right.id, "right")
    assert.match(MOTOR_CHANNELS.left.label, /Motor 1.*Left/)
    assert.match(MOTOR_CHANNELS.right.label, /Motor 2.*Right/)
    assert.notEqual(MOTOR_CHANNELS.left.wireColor, MOTOR_CHANNELS.right.wireColor)
    assert.equal(channelForSide("right"), MOTOR_CHANNELS.right)
    assert.deepEqual(Object.keys(DEFAULT_MOTOR_POSITIONS).sort(), ["left", "right"])
})

test("rotated portrait board and motor deck project onto the 3D scene plane", () => {
    assert.ok(BOARD_WORLD.width < BOARD_WORLD.height, "board is portrait")
    assert.ok(BOARD_WORLD.height === 10)
    assert.ok(SCENE_WORLD.height > BOARD_WORLD.height, "scene adds a motor deck below the board")
    assert.ok(DEFAULT_VIEW_TARGET.y < 0, "camera target includes the bottom motor deck")
    const center = boardPointToWorld({ x: 0.5, y: 0.5 })
    assert.deepEqual(center, { x: 0, y: 0 })
    // Original top-left rotates 90 degrees counter-clockwise to bottom-left.
    const topLeft = boardPointToWorld({ x: 0, y: 0 })
    assert.ok(topLeft.x < 0 && topLeft.y < -4)
    const terminals = {
        left: { x: 0.06387, y: 0.64658 },
        right: { x: 0.06387, y: 0.90137 },
    }
    const left = boardTerminalFor("left", terminals)
    const right = boardTerminalFor("right", terminals)
    assert.ok(left.x < right.x, "motor 1/left terminal is left of motor 2/right on the bottom edge")
    assert.ok(left.y < -4 && right.y < -4, "terminals sit on the rotated bottom edge")
    assert.ok(DEFAULT_MOTOR_POSITIONS.left.y < -5 && DEFAULT_MOTOR_POSITIONS.right.y < -5,
        "default 3D motors render in the deck outside the board image")
})

test("wire anchors stay attached to the mapped motor body", () => {
    const position = { x: -1.3, y: -5.85 }
    const anchor = motorWireAnchor(position)
    assert.equal(anchor.x, position.x - 0.35)
    assert.equal(anchor.y, position.y + 0.13)
    const moved = motorWireAnchor({ x: 2, y: -1 })
    assert.notEqual(anchor.x, moved.x)
    assert.notEqual(anchor.y, moved.y)
})

test("brake, zero speed, disabled driver, stop and stop-status halt rotation", () => {
    const forward = { direction: "forward", speed: 60 }
    assert.ok(motorAngularVelocity(forward, true, "live") > 0)
    assert.equal(motorAngularVelocity(forward, false, "live"), 0)
    assert.equal(motorAngularVelocity(forward, true, "stopped"), 0)
    assert.equal(motorAngularVelocity(forward, true, "waiting"), 0)
    assert.equal(motorAngularVelocity({ direction: "brake", speed: 60 }, true, "live"), 0)
    assert.equal(motorAngularVelocity({ direction: "forward", speed: 0 }, true, "live"), 0)
    assert.equal(isMotorDriven({ direction: "brake", speed: 100 }, true, "live"), false)
    const angle = 1.25
    assert.equal(advanceWheelAngle(angle, forward, false, "live", 0.5), angle)
    assert.equal(advanceWheelAngle(angle, forward, true, "stopped", 0.5), angle)
    assert.equal(advanceWheelAngle(angle, { direction: "brake", speed: 60 }, true, "live", 0.5), angle)
})

test("direction and speed are visually proportional and independent per motor", () => {
    const left = { direction: "forward", speed: 100 }
    const right = { direction: "backward", speed: 50 }
    assert.equal(motorAngularVelocity(left, true, "live"), BASE_ANGULAR_SPEED)
    assert.equal(motorAngularVelocity({ direction: "forward", speed: 50 }, true, "live"), BASE_ANGULAR_SPEED / 2)
    assert.equal(motorAngularVelocity(right, true, "live"), -(BASE_ANGULAR_SPEED / 2))
    assert.equal(motorAngularVelocity({ direction: "forward", speed: 50 }, true, "live"),
        -motorAngularVelocity(right, true, "live"))
    const leftAngle = advanceWheelAngle(0, left, true, "live", 0.25)
    const rightAngle = advanceWheelAngle(0, right, true, "live", 0.25)
    assert.ok(leftAngle > 0 && rightAngle < 0)
    assert.equal(advanceWheelAngle(0, left, true, "live", 0), 0)
})

test("direction changes reverse from the current angle without stale state", () => {
    const start = 0.4
    const forward = advanceWheelAngle(start, { direction: "forward", speed: 50 }, true, "live", 0.2)
    const backward = advanceWheelAngle(forward, { direction: "backward", speed: 50 }, true, "live", 0.2)
    assert.ok(forward > start)
    assert.equal(Math.abs(backward - start) < 1e-9, true)
    const restarted = advanceWheelAngle(backward, { direction: "forward", speed: 50 }, true, "live", 0.2)
    assert.ok(restarted > backward)
})

test("motor positions clamp to the interactive board bounds", () => {
    assert.deepEqual(clampMotorPosition({ x: -99, y: 99 }), {
        x: MOTOR_POSITION_BOUNDS.minX,
        y: MOTOR_POSITION_BOUNDS.maxY,
    })
    assert.deepEqual(clampMotorPosition({ x: 0, y: 0 }), { x: 0, y: 0 })
})

test("reusable GLB assets expose the documented motor and wheel pivots", () => {
    const motorPath = path.join(ROOT, "src/assets/models/tt-motor-3d.glb")
    const wheelPath = path.join(ROOT, "src/assets/models/tt-wheel-3d.glb")
    const motor = glbJson(motorPath)
    const wheel = glbJson(wheelPath)
    const motorNodes = new Set(motor.nodes.map(node => node.name))
    for (const name of ["TTMotor", "RotorPivot", "WheelMountPositive", "WheelMountNegative"]) {
        assert.ok(motorNodes.has(name), `motor GLB is missing ${name}`)
    }
    const wheelNodes = new Set(wheel.nodes.map(node => node.name))
    assert.ok(wheelNodes.has("WheelPivot"))
    assert.ok(motor.buffers.every(buffer => !buffer.uri), "motor GLB must be self-contained")
    assert.ok(wheel.buffers.every(buffer => !buffer.uri), "wheel GLB must be self-contained")
})
