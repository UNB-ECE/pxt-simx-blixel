import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import {
    BASE_ANGULAR_SPEED,
    MOTOR_CHANNELS,
    advanceWheelAngle,
    channelForSide,
    isMotorDriven,
    motorAngularVelocity,
} from "../src/motorModel.js"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

test("channel mapping keeps distinct left/right logical channels", () => {
    assert.equal(MOTOR_CHANNELS.left.id, "left")
    assert.equal(MOTOR_CHANNELS.right.id, "right")
    assert.match(MOTOR_CHANNELS.left.label, /Motor 1.*Left/)
    assert.match(MOTOR_CHANNELS.right.label, /Motor 2.*Right/)
    assert.notEqual(MOTOR_CHANNELS.left.wireColor, MOTOR_CHANNELS.right.wireColor)
    assert.equal(channelForSide("right"), MOTOR_CHANNELS.right)
    assert.equal(channelForSide("left"), MOTOR_CHANNELS.left)
})

test("brake, zero speed, disabled driver, stop and stop-status halt rotation", () => {
    const forward = { direction: "forward", speed: 60 }
    assert.ok(motorAngularVelocity(forward, true, "live") > 0)
    assert.equal(motorAngularVelocity(forward, false, "live"), 0)
    assert.equal(motorAngularVelocity(forward, true, "stopped"), 0)
    assert.equal(motorAngularVelocity(forward, true, "waiting"), 0)
    assert.equal(motorAngularVelocity({ direction: "forward", speed: 60 }, true, "suspended"), 0)
    assert.equal(motorAngularVelocity({ direction: "brake", speed: 60 }, true, "live"), 0)
    assert.equal(motorAngularVelocity({ direction: "forward", speed: 0 }, true, "live"), 0)
    assert.equal(isMotorDriven({ direction: "brake", speed: 100 }, true, "live"), false)
    assert.equal(isMotorDriven(undefined, true, "live"), false)
    const angle = 1.25
    assert.equal(advanceWheelAngle(angle, forward, false, "live", 0.5), angle)
    assert.equal(advanceWheelAngle(angle, forward, true, "stopped", 0.5), angle)
    assert.equal(advanceWheelAngle(angle, { direction: "brake", speed: 60 }, true, "live", 0.5), angle)
    assert.equal(advanceWheelAngle(angle, forward, true, "live", 0), angle)
    assert.equal(advanceWheelAngle(angle, forward, true, "live", -1), angle)
    assert.equal(advanceWheelAngle(angle, forward, true, "live", NaN), angle)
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
    // Visual rate is bounded by percent, not calibrated RPM.
    assert.ok(Math.abs(leftAngle / rightAngle) === 2)
    assert.equal(motorAngularVelocity({ direction: "forward", speed: 250 }, true, "live"), BASE_ANGULAR_SPEED)
    assert.equal(motorAngularVelocity({ direction: "forward", speed: -5 }, true, "live"), 0)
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

test("default scene source has no WebGL, Three or GLB loading", () => {
    const src = path.join(ROOT, "src")
    const files = fs.readdirSync(src).filter(name => /\.(ts|tsx|js|jsx)$/.test(name) && name !== "vite-env.d.ts")
    const source = files.map(name => fs.readFileSync(path.join(src, name), "utf8")).join("\n")
    assert.equal(/\bthree\b|@react-three|GLTFLoader|GLB|\.glb/i.test(source), false)
    assert.equal(/getContext\s*\(\s*["']webgl/i.test(source), false)
    assert.equal(fs.existsSync(path.join(src, "MotorStage.tsx")), false, "legacy 3D stage must not be part of the default scene")
})

test("retained GLB assets stay self-contained for future optional reuse", () => {
    const modelDir = path.join(ROOT, "src/assets/models")
    for (const name of ["tt-motor-3d.glb", "tt-wheel-3d.glb"]) {
        const file = path.join(modelDir, name)
        assert.equal(fs.existsSync(file), true, `${name} should remain retained`)
        const data = fs.readFileSync(file)
        assert.equal(data.toString("ascii", 0, 4), "glTF")
        assert.equal(data.readUInt32LE(4), 2)
        const length = data.readUInt32LE(12)
        const json = JSON.parse(data.toString("utf8", 20, 20 + length))
        assert.ok(json.buffers.every(buffer => !buffer.uri), `${name} must be self-contained`)
    }
})
