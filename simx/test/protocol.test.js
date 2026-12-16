import test from "node:test"
import assert from "node:assert/strict"

import {
    CHANNEL,
    PROTOCOL_VERSION,
    applyDriverEvent,
    initialState,
    ledIntensityFromOpacity,
    matrixChanged,
    parseMessage,
    pixelCss,
    reduce,
} from "../src/protocol.js"

test("channel matches the approved-repo key", () => {
    assert.equal(CHANNEL, "unb-ece/pxt-unbdev-board")
    assert.equal(PROTOCOL_VERSION, 1)
})

test("initial state is idle and empty", () => {
    const state = initialState()
    assert.equal(state.status, "waiting")
    assert.deepEqual(state.blixel.pixels, [0, 0, 0, 0, 0])
    assert.equal(state.blixel.brightness, 255)
    assert.equal(state.motors.enabled, false)
    assert.deepEqual(state.motors.left, { direction: "brake", speed: 0 })
    assert.deepEqual(state.diagnostics, [])
})

test("init resets the panel", () => {
    const live = reduce(initialState(), {
        v: 1,
        type: "blixel",
        pixels: [0xff0000, 0, 0, 0, 0],
        brightness: 10,
    })
    const reset = reduce(live, { v: 1, type: "init", caps: ["blixel", "motors"] })
    assert.equal(reset.status, "waiting")
    assert.deepEqual(reset.blixel.pixels, [0, 0, 0, 0, 0])
    assert.equal(reset.blixel.brightness, 255)
})

test("state replaces the full snapshot", () => {
    const state = reduce(initialState(), {
        v: 1,
        type: "state",
        blixel: { pixels: [1, 2, 3, 4, 5], brightness: 64 },
        motors: {
            enabled: true,
            left: { direction: "forward", speed: 30 },
            right: { direction: "brake", speed: 99 },
        },
    })
    assert.equal(state.status, "live")
    assert.deepEqual(state.blixel.pixels, [1, 2, 3, 4, 5])
    assert.equal(state.blixel.brightness, 64)
    assert.equal(state.motors.enabled, true)
    assert.deepEqual(state.motors.left, { direction: "forward", speed: 30 })
    assert.deepEqual(state.motors.right, { direction: "brake", speed: 0 })
})

test("blixel updates pixels and brightness independently", () => {
    const state = reduce(initialState(), {
        v: 1,
        type: "blixel",
        pixels: [0x00ff00, 0, 0, 0, 0],
        brightness: 40,
    })
    assert.equal(state.status, "live")
    assert.equal(state.blixel.pixels[0], 0x00ff00)
    assert.equal(state.blixel.brightness, 40)
})

test("motor updates only the named side", () => {
    const state = reduce(initialState(), {
        v: 1,
        type: "motor",
        motor: "right",
        direction: "backward",
        speed: 55,
    })
    assert.deepEqual(state.motors.right, { direction: "backward", speed: 55 })
    assert.deepEqual(state.motors.left, { direction: "brake", speed: 0 })
})

test("brake forces speed to zero", () => {
    const state = reduce(initialState(), {
        v: 1,
        type: "motor",
        motor: "left",
        direction: "brake",
        speed: 80,
    })
    assert.deepEqual(state.motors.left, { direction: "brake", speed: 0 })
})

test("motor-enable keeps the last commands", () => {
    const moving = reduce(initialState(), {
        v: 1,
        type: "motor",
        motor: "left",
        direction: "forward",
        speed: 50,
    })
    const state = reduce(moving, { v: 1, type: "motor-enable", enabled: true })
    assert.equal(state.motors.enabled, true)
    assert.deepEqual(state.motors.left, { direction: "forward", speed: 50 })
})

test("unknown message types are recorded, not rendered", () => {
    const state = reduce(initialState(), { v: 1, type: "mystery" })
    assert.equal(state.status, "waiting")
    assert.match(state.diagnostics[0], /unknown message type: mystery/)
})

test("unknown motor side is ignored and recorded", () => {
    const state = reduce(initialState(), {
        v: 1,
        type: "motor",
        motor: "middle",
        direction: "forward",
        speed: 10,
    })
    assert.deepEqual(state.motors.left, { direction: "brake", speed: 0 })
    assert.match(state.diagnostics[0], /unknown motor side/)
})

test("pixels are padded, truncated, masked and clamped", () => {
    const state = reduce(initialState(), {
        v: 1,
        type: "blixel",
        pixels: [-1, 0x1ffffff, "nope"],
        brightness: 999,
    })
    assert.equal(state.blixel.pixels.length, 5)
    assert.equal(state.blixel.pixels[0], 0xffffff)
    assert.equal(state.blixel.pixels[1], 0xffffff)
    assert.equal(state.blixel.pixels[2], 0)
    assert.equal(state.blixel.pixels[4], 0)
    assert.equal(state.blixel.brightness, 255)
})

test("newer protocol versions are noted but applied", () => {
    const state = reduce(initialState(), {
        v: 2,
        type: "blixel",
        pixels: [0xff0000, 0, 0, 0, 0],
        brightness: 255,
    })
    assert.equal(state.blixel.pixels[0], 0xff0000)
    assert.match(state.diagnostics.join(" "), /newer than/)
})

test("driver events change status without erasing state", () => {
    const live = reduce(initialState(), {
        v: 1,
        type: "blixel",
        pixels: [0x123456, 0, 0, 0, 0],
        brightness: 10,
    })
    const stopped = applyDriverEvent(live, { type: "stop" })
    assert.equal(stopped.status, "stopped")
    assert.equal(stopped.blixel.pixels[0], 0x123456)
    const running = applyDriverEvent(stopped, { type: "run" })
    assert.equal(running.status, "live")
})

test("parseMessage rejects malformed input", () => {
    assert.equal(parseMessage(""), null)
    assert.equal(parseMessage("not json"), null)
    assert.equal(parseMessage("[]"), null)
    assert.equal(parseMessage("{}"), null)
    assert.deepEqual(parseMessage('{"type":"init"}'), { type: "init" })
})

test("pixelCss applies brightness", () => {
    assert.equal(pixelCss(0xff0000, 255), "rgb(255 0 0)")
    assert.equal(pixelCss(0x0000ff, 0), "rgb(0 0 0)")
    assert.equal(pixelCss(0xffffff, 128), "rgb(128 128 128)")
})

test("reducer never mutates its input", () => {
    const state = initialState()
    const snapshot = JSON.stringify(state)
    reduce(state, { v: 1, type: "motor", motor: "left", direction: "forward", speed: 9 })
    reduce(state, { v: 1, type: "blixel", pixels: [1, 2, 3, 4, 5], brightness: 1 })
    assert.equal(JSON.stringify(state), snapshot)
})

test("led opacity maps back to native brightness without a boolean threshold", () => {
    assert.equal(ledIntensityFromOpacity(0), 0)
    assert.equal(ledIntensityFromOpacity(-1), 0)
    assert.equal(ledIntensityFromOpacity(1), 1)
    // Native opacity for 20% brightness: (51/255 * 155 + 100) / 255.
    assert.equal(ledIntensityFromOpacity(0.5137), 0.2)
    // Native opacity for a barely lit pixel still produces a tiny glow.
    assert.ok(ledIntensityFromOpacity(0.3945) > 0)
    assert.equal(ledIntensityFromOpacity(0.3945), 0.004)
})

test("matrix comparison preserves intermediate brightness updates", () => {
    const idle = Array(25).fill(0)
    const low = idle.map((_, index) => (index === 0 ? 0.2 : 0))
    const medium = idle.map((_, index) => (index === 0 ? 0.6 : 0))
    assert.equal(matrixChanged(idle, idle), false)
    assert.equal(matrixChanged(idle, low), true)
    assert.equal(matrixChanged(low, medium), true)
    assert.equal(matrixChanged(low, low.map(value => value + 0.001)), false)
})
