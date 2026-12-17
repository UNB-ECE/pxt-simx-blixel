// Headless browser integration checks for the UNB Dev Board simulator panel.
//
// Covers the #875 LED mirror/controls/fallback and the #876 3D motor layer
// against the production build. Puppeteer is optional in the app package and
// is resolved from the pxt-microbit target install in CI/local verification.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { preview } from "vite"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const EVIDENCE = path.resolve(process.env.EVIDENCE_DIR || path.join(ROOT, "test-artifacts"))
const CHANNEL = "unb-ece/pxt-unbdev-board"

async function loadPuppeteer() {
    const candidates = [
        process.env.PUPPETEER_MODULE,
        path.resolve(ROOT, "../../pxt-microbit/node_modules/puppeteer/lib/esm/puppeteer/puppeteer.js"),
        "puppeteer",
    ].filter(Boolean)
    for (const candidate of candidates) {
        try {
            const target = candidate.startsWith("/") ? pathToFileURL(candidate).href : candidate
            const mod = await import(target)
            return mod.default || mod
        } catch {
            // Try the next candidate.
        }
    }
    return null
}

async function findChrome(puppeteer) {
    if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH
    try {
        const executable = await puppeteer.executablePath()
        if (executable && fs.existsSync(executable)) return executable
    } catch {
        // Fall back to well-known local caches.
    }
    const cache = path.join(process.env.HOME || "", ".cache/puppeteer/chrome")
    if (fs.existsSync(cache)) {
        for (const version of fs.readdirSync(cache).sort().reverse()) {
            const candidate = path.join(cache, version, "chrome-linux64/chrome")
            if (fs.existsSync(candidate)) return candidate
        }
    }
    return undefined
}

const hostHtml = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#fff}
#simulators{width:100vw;height:100vh;position:relative}
#main{display:none}
#panel{width:100%;height:100%;border:0;display:block}
</style></head><body><div id="simulators">
<iframe id="main" src="/simulator.html" title="mock main simulator"></iframe>
<iframe id="panel" src="/" title="UNB panel"></iframe>
</div></body></html>`

const mockSimulatorHtml = `<!doctype html><html><head><meta charset="utf-8"></head><body>
${Array.from({ length: 25 }, (_, i) => `<span class="sim-led" data-index="${i}" style="opacity:0"></span>`).join("")}
<div aria-label="A" role="button" style="visibility:visible">A</div>
<div aria-label="B" role="button" style="visibility:visible">B</div>
<div aria-label="A+B" role="button" style="visibility:visible">A+B</div>
<div class="sim-shake" aria-label="Shake" role="button" style="visibility:hidden">Shake</div>
<script>
window.__events = [];
for (const [selector, name] of [["[aria-label='A']","A"],["[aria-label='B']","B"],["[aria-label='A+B']","A+B"],[".sim-shake","Shake"]]) {
  const el = document.querySelector(selector);
  for (const type of ["pointerdown","pointerup"]) {
    el.addEventListener(type, () => window.__events.push(name + ":" + type));
  }
}
</script></body></html>`

async function main() {
    const puppeteer = await loadPuppeteer()
    if (!puppeteer) {
        const message = "puppeteer is not installed (set PUPPETEER_MODULE or run from the platform checkout)"
        if (process.env.REQUIRE_BROWSER) throw new Error(`browser checks required: ${message}`)
        console.log(`browser checks skipped: ${message}`)
        return
    }
    fs.mkdirSync(EVIDENCE, { recursive: true })
    const executablePath = await findChrome(puppeteer)
    if (!executablePath) {
        const message = "Chrome executable not found (set CHROME_PATH or install the pinned browser)"
        if (process.env.REQUIRE_BROWSER) throw new Error(`browser checks required: ${message}`)
        console.log(`browser checks skipped: ${message}`)
        return
    }
    const browser = await puppeteer.launch({
        headless: "new",
        executablePath,
        args: [
            "--no-sandbox",
            "--use-gl=swiftshader",
            "--enable-webgl",
            "--ignore-gpu-blocklist",
            "--enable-unsafe-swiftshader",
            "--disable-dev-shm-usage",
        ],
    })
    const server = await preview({
        root: ROOT,
        logLevel: "silent",
        preview: { host: "127.0.0.1", port: 4199, strictPort: false },
    })
    const base = server.resolvedUrls.local[0].replace(/\/$/, "")
    const checks = []
    try {
        const page = await browser.newPage()
        await page.setViewport({ width: 480, height: 924, deviceScaleFactor: 1 })
        const pageErrors = []
        page.on("pageerror", error => pageErrors.push(error.message))
        await page.setRequestInterception(true)
        page.on("request", request => {
            const url = new URL(request.url())
            if (url.origin !== new URL(base).origin) return request.continue()
            if (url.pathname === "/__host.html") {
                return request.respond({ status: 200, contentType: "text/html", body: hostHtml })
            }
            if (url.pathname === "/simulator.html") {
                return request.respond({ status: 200, contentType: "text/html", body: mockSimulatorHtml })
            }
            return request.continue()
        })
        await page.goto(`${base}/__host.html`, { waitUntil: "domcontentloaded", timeout: 30000 })
        await page.waitForFunction(() => {
            const frame = document.querySelector("#panel")
            try {
                return Boolean(frame && frame.contentDocument && frame.contentDocument.querySelector(".panel"))
            } catch {
                return false
            }
        }, { timeout: 30000 })
        await new Promise(resolve => setTimeout(resolve, 1200))
        const panel = page.frames().find(frame => frame.url() === `${base}/` || frame.url() === base)
        const mock = page.frames().find(frame => frame.url().includes("/simulator.html"))
        assert.ok(panel, "panel iframe did not load")
        assert.ok(mock, "mock main simulator iframe did not load")

        // Feature #900 presentation checks: white background, no dashed
        // unsupported overlays, portrait rotation, white top-left controls
        // and purple/green A/B controls.
        const presentation = await panel.evaluate(() => {
            const style = selector => getComputedStyle(document.querySelector(selector))
            const board = document.querySelector(".board-scene")
            const controls = [...document.querySelectorAll(".scene-control")].map(el => {
                const rect = el.getBoundingClientRect()
                return { label: el.getAttribute("aria-label"), x: rect.x, y: rect.y, width: rect.width, height: rect.height }
            })
            const a = document.querySelector('[aria-label="Press A button"] .board-button-visible')
            const b = document.querySelector('[aria-label="Press B button"] .board-button-visible')
            const surface = document.querySelector(".scene-control-surface")
            const boardPanel = document.querySelector(".board-panel")?.getBoundingClientRect()
            const motorPanel = document.querySelector(".motor-panel")?.getBoundingClientRect()
            const canvas = document.querySelector(".motor-panel canvas")?.getBoundingClientRect()
            return {
                panelBackground: style(".panel").backgroundColor,
                boardPanelBackground: style(".board-panel").backgroundColor,
                motorPanelBackground: style(".motor-panel").backgroundColor,
                unsupportedCount: document.querySelectorAll(".unsupported").length,
                toolbarElements: document.querySelectorAll(".motor3d-toolbar, .motor3d-toolbar button, button").length,
                viewBox: board.getAttribute("viewBox"),
                transform: board.querySelector("g[transform]")?.getAttribute("transform"),
                controls,
                surfaceFill: surface ? getComputedStyle(surface).fill : null,
                aFill: a ? getComputedStyle(a).fill : null,
                bFill: b ? getComputedStyle(b).fill : null,
                aText: document.querySelector('[aria-label="Press A button"]')?.textContent?.trim(),
                bText: document.querySelector('[aria-label="Press B button"]')?.textContent?.trim(),
                boardPanel: boardPanel ? { x: boardPanel.x, y: boardPanel.y, width: boardPanel.width, height: boardPanel.height, right: boardPanel.right, bottom: boardPanel.bottom } : null,
                motorPanel: motorPanel ? { x: motorPanel.x, y: motorPanel.y, width: motorPanel.width, height: motorPanel.height, right: motorPanel.right, bottom: motorPanel.bottom } : null,
                canvasInsideMotorPanel: Boolean(canvas && motorPanel && canvas.left >= motorPanel.left - 1 && canvas.top >= motorPanel.top - 1 && canvas.right <= motorPanel.right + 1 && canvas.bottom <= motorPanel.bottom + 1),
                canvas: Boolean(canvas),
            }
        })
        assert.equal(presentation.panelBackground, "rgb(255, 255, 255)")
        assert.equal(presentation.boardPanelBackground, "rgb(255, 255, 255)")
        assert.equal(presentation.motorPanelBackground, "rgb(255, 255, 255)")
        assert.equal(presentation.unsupportedCount, 0, "dashed unsupported overlays remain")
        assert.equal(presentation.toolbarElements, 0, "3D view control buttons remain")
        assert.equal(presentation.viewBox, "0 0 613.445 1000")
        assert.match(presentation.transform, /rotate\(-90\)/)
        assert.ok(presentation.boardPanel && presentation.motorPanel, "two simulator panels missing")
        assert.ok(presentation.boardPanel.bottom <= presentation.motorPanel.y, "panels are not separate/stacked")
        assert.equal(presentation.canvasInsideMotorPanel, true, "3D canvas is not inside the TT motor panel")
        assert.equal(presentation.canvas, true)
        assert.equal(presentation.surfaceFill, "rgb(255, 255, 255)", "controls are not white")
        assert.match(presentation.aFill, /rgb\(109, 40, 217\)|rgb\(124, 58, 237\)/, "A button is not purple")
        assert.match(presentation.bFill, /rgb\(21, 128, 61\)|rgb\(22, 163, 74\)/, "B button is not green")
        assert.ok(presentation.aText.includes("A") && presentation.bText.includes("B"))
        assert.equal(presentation.controls.length, 2)
        for (const control of presentation.controls) {
            assert.ok(control.x < 240 && control.y < 231, `${control.label} is not in the top-left quadrant`)
        }
        await page.screenshot({ path: path.join(EVIDENCE, "presentation-portrait.png") })
        checks.push("white background, no dashed overlays, portrait board, white top-left controls, purple A/green B, separate DevBoard/TT panels, no view buttons PASS")

        const setLeds = async opacities => {
            await mock.evaluate(values => {
                document.querySelectorAll(".sim-led").forEach((led, index) => {
                    led.style.opacity = String(values[index] || 0)
                })
            }, opacities)
            await new Promise(resolve => setTimeout(resolve, 300))
        }
        const opacityForBrightness = value => (value * 155 + 100) / 255
        const readMatrix = () => panel.evaluate(() => ({
            lit: [...document.querySelectorAll(".microbit-led-pixel")].length,
            cores: [...document.querySelectorAll(".microbit-led-on")].map(el => parseFloat(el.getAttribute("opacity") || "0")),
            halos: [...document.querySelectorAll(".microbit-led-halo")].map(el => parseFloat(el.getAttribute("opacity") || "0")),
        }))

        // #875 AC6 LED emission patterns.
        await setLeds([opacityForBrightness(0.2)])
        const single = await readMatrix()
        assert.equal(single.lit, 1)
        assert.ok(Math.abs(single.halos[0] - 0.2) < 0.01)
        assert.ok(Math.abs(single.cores[0] - 0.36) < 0.02)
        await page.screenshot({ path: path.join(EVIDENCE, "led-single-20pct.png") })

        await setLeds(Array.from({ length: 25 }, () => 1))
        const full = await readMatrix()
        assert.equal(full.lit, 25)
        assert.ok(Math.abs(full.halos[0] - 1) < 0.01)
        await page.screenshot({ path: path.join(EVIDENCE, "led-full.png") })

        const ramp = [0.1, 0.25, 0.5, 0.75, 1]
        await setLeds(ramp.map(opacityForBrightness))
        const rampResult = await readMatrix()
        assert.equal(rampResult.lit, 5)
        ramp.forEach((value, index) => {
            assert.ok(Math.abs(rampResult.halos[index] - value) < 0.02, `halo brightness ${index}`)
            assert.ok(Math.abs(rampResult.cores[index] - (0.2 + 0.8 * value)) < 0.03, `core brightness ${index}`)
        })
        await page.screenshot({ path: path.join(EVIDENCE, "led-brightness-ramp.png") })

        await setLeds([])
        const cleared = await readMatrix()
        assert.equal(cleared.lit, 0)
        await page.screenshot({ path: path.join(EVIDENCE, "led-clear.png") })
        checks.push("LED single/full/ramp/clear rendering PASS")

        // #875 AC5 native SHAKE / A+B / A controls and availability mirroring.
        const shakeDisabled = await panel.evaluate(() =>
            document.querySelector(".scene-control-shake")?.getAttribute("aria-disabled"))
        assert.equal(shakeDisabled, "true")
        await mock.evaluate(() => { document.querySelector(".sim-shake").style.visibility = "visible" })
        await new Promise(resolve => setTimeout(resolve, 300))
        const shakeEnabled = await panel.evaluate(() =>
            document.querySelector(".scene-control-shake")?.getAttribute("aria-disabled"))
        assert.equal(shakeEnabled, "false")

        const clickControl = async selector => {
            const box = await panel.evaluate(sel => {
                const rect = document.querySelector(sel).getBoundingClientRect()
                return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
            }, selector)
            await page.mouse.click(box.x, box.y)
            await new Promise(resolve => setTimeout(resolve, 150))
        }
        const boxFor = async text => panel.evaluate(label => {
            const el = document.querySelector(`[aria-label="${label}"]`)
            const rect = el.getBoundingClientRect()
            return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
        }, text)
        await mock.evaluate(() => { window.__events = [] })
        await clickControl(".scene-control-shake")
        const shakingDuring = await panel.evaluate(() =>
            [...document.querySelectorAll(".simulator-panel")].map(el => el.classList.contains("is-shaking")))
        assert.deepEqual(shakingDuring, [true, true], "SHAKE did not start both panel shake animations")
        await new Promise(resolve => setTimeout(resolve, 750))
        const shakingAfter = await panel.evaluate(() =>
            [...document.querySelectorAll(".simulator-panel")].map(el => el.classList.contains("is-shaking")))
        assert.deepEqual(shakingAfter, [false, false], "board shake animation did not finish")
        await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }])
        await panel.evaluate(() => document.querySelector(".board-panel")?.classList.add("is-shaking"))
        const reducedAnimation = await panel.evaluate(() =>
            getComputedStyle(document.querySelector(".board-panel")).animationName)
        assert.equal(reducedAnimation, "none", "reduced motion did not disable board shake")
        await panel.evaluate(() => document.querySelector(".board-panel")?.classList.remove("is-shaking"))
        await page.emulateMediaFeatures([])
        await clickControl(".scene-control-ab")
        const firstEvents = await mock.evaluate(() => window.__events)
        assert.ok(firstEvents.includes("Shake:pointerup"), "SHAKE not forwarded")
        assert.ok(firstEvents.includes("A+B:pointerdown") && firstEvents.includes("A+B:pointerup"), "A+B not forwarded")
        await mock.evaluate(() => { window.__events = [] })

        // F-875-01 regression: hovering over A and leaving without pressing
        // must not dispatch a native pointerup/click, and a normal click
        // followed by leaving must dispatch exactly one down/up pair.
        const aBox = await boxFor("Press A button")
        await page.mouse.move(aBox.x, aBox.y)
        await new Promise(resolve => setTimeout(resolve, 100))
        await page.mouse.move(aBox.x - 120, aBox.y)
        await new Promise(resolve => setTimeout(resolve, 150))
        assert.deepEqual(await mock.evaluate(() => window.__events), [], "hover-leave generated A events")
        await page.mouse.click(aBox.x, aBox.y)
        await new Promise(resolve => setTimeout(resolve, 120))
        await page.mouse.move(aBox.x - 120, aBox.y)
        await new Promise(resolve => setTimeout(resolve, 150))
        const aEvents = await mock.evaluate(() => window.__events)
        assert.deepEqual(aEvents, ["A:pointerdown", "A:pointerup"], "A click/leave produced duplicate events")

        const bBox = await boxFor("Press B button")
        await page.mouse.click(bBox.x, bBox.y)
        await new Promise(resolve => setTimeout(resolve, 120))
        const events = await mock.evaluate(() => window.__events)
        assert.ok(events.includes("B:pointerdown") && events.includes("B:pointerup"), "B not forwarded")
        checks.push("SHAKE/A+B/A/B native forwarding, availability and F-875-01 guards PASS")

        // #876 state-driven 3D motors, controls, reset and drag.
        const sendState = async motors => {
            await page.evaluate(({ channel, motors }) => {
                const frame = document.querySelector("#panel")
                const payload = new TextEncoder().encode(JSON.stringify({
                    v: 1,
                    type: "state",
                    blixel: { pixels: [0xff0000, 0x00ff00, 0x0000ff, 0, 0], brightness: 255 },
                    motors,
                }))
                frame.contentWindow.postMessage({ type: "messagepacket", channel, data: payload }, window.location.origin)
            }, { channel: CHANNEL, motors })
            await new Promise(resolve => setTimeout(resolve, 300))
        }
        const sendDriverEvent = async type => {
            await page.evaluate(eventType => {
                document.querySelector("#panel").contentWindow.postMessage({ type: eventType }, window.location.origin)
            }, type)
            await new Promise(resolve => setTimeout(resolve, 300))
        }
        await sendState({
            enabled: true,
            left: { direction: "forward", speed: 100 },
            right: { direction: "backward", speed: 50 },
        })
        const canvas = await panel.evaluate(() => Boolean(document.querySelector(".motor3d-canvas")))
        assert.ok(canvas, "3D motor canvas missing")
        const viewButtons = await panel.evaluate(() => document.querySelectorAll(".motor3d-toolbar, .motor3d-toolbar button, button").length)
        assert.equal(viewButtons, 0, "3D view control buttons were not removed")
        const before = await page.screenshot({ encoding: "base64" })
        await new Promise(resolve => setTimeout(resolve, 500))
        const moving = await page.screenshot({ encoding: "base64" })
        assert.notEqual(before, moving, "3D wheels did not animate from commanded state")
        await page.screenshot({ path: path.join(EVIDENCE, "motors3d-running.png") })

        // Halt rotation when stopped.
        await sendDriverEvent("stop")
        const stoppedA = await page.screenshot({ encoding: "base64" })
        await new Promise(resolve => setTimeout(resolve, 450))
        const stoppedB = await page.screenshot({ encoding: "base64" })
        assert.equal(stoppedA, stoppedB, "3D wheels kept rotating after stop")

        // Drag a motor inside the separate TT motor panel, then orbit by
        // dragging empty panel space (no toolbar buttons remain).
        const motorRect = await panel.evaluate(() => {
            const r = document.querySelector(".motor-panel").getBoundingClientRect()
            return { x: r.x, y: r.y, width: r.width, height: r.height }
        })
        const motorScale = Math.min(motorRect.width / 6.13445, motorRect.height / 3.8)
        const motorStartX = motorRect.x + motorRect.width / 2 - 1.35 * motorScale
        const motorStartY = motorRect.y + motorRect.height / 2 + 0.15 * motorScale
        const sceneClip = { x: 0, y: 0, width: 480, height: 924 }
        await page.mouse.move(10, 10)
        const beforeDrag = await page.screenshot({ encoding: "base64", clip: sceneClip })
        await page.mouse.move(motorStartX, motorStartY)
        await page.mouse.down()
        await page.mouse.move(motorStartX + 70, motorStartY - 35, { steps: 8 })
        await page.mouse.up()
        await new Promise(resolve => setTimeout(resolve, 250))
        await page.mouse.move(10, 10)
        const dragged = await page.screenshot({ encoding: "base64" })
        assert.notEqual(dragged, stoppedA, "dragging the motor did not move it")
        await page.screenshot({ path: path.join(EVIDENCE, "motors3d-dragged.png") })
        const orbitStartX = motorRect.x + 20
        const orbitStartY = motorRect.y + 20
        await page.mouse.move(orbitStartX, orbitStartY)
        await page.mouse.down()
        await page.mouse.move(orbitStartX + 50, orbitStartY + 45, { steps: 6 })
        await page.mouse.up()
        await new Promise(resolve => setTimeout(resolve, 250))
        await page.mouse.move(10, 10)
        const orbited = await page.screenshot({ encoding: "base64", clip: sceneClip })
        assert.notEqual(orbited, beforeDrag, "empty-area drag did not orbit the 3D camera")
        await page.mouse.move(motorRect.x + motorRect.width / 2, motorRect.y + motorRect.height / 2)
        await page.mouse.wheel({ deltaY: -240 })
        await new Promise(resolve => setTimeout(resolve, 250))
        const zoomed = await page.screenshot({ encoding: "base64", clip: sceneClip })
        assert.notEqual(zoomed, orbited, "wheel zoom did not change the 3D motor view")
        checks.push("3D motor animation/halt/drag/orbit/wheel-zoom in separate TT panel PASS")

        // Cross-aspect responsive checks: portrait scene framing is shared by
        // SVG and 3D canvas, no overflow at desktop/mobile sizes.
        for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
            await page.setViewport({ ...viewport, deviceScaleFactor: 1 })
            await new Promise(resolve => setTimeout(resolve, 250))
            const layout = await panel.evaluate(() => {
                const board = document.querySelector(".board-scene")
                const controls = [...document.querySelectorAll(".scene-control")].map(el => el.getBoundingClientRect())
                const boardPanel = document.querySelector(".board-panel")?.getBoundingClientRect()
                const motorPanel = document.querySelector(".motor-panel")?.getBoundingClientRect()
                return {
                    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
                    canvas: Boolean(document.querySelector("canvas")),
                    viewBox: board?.getAttribute("viewBox"),
                    buttons: document.querySelectorAll("button, .motor3d-toolbar").length,
                    controlsInside: controls.every(rect => rect.left >= 0 && rect.top >= 0 && rect.right <= window.innerWidth && rect.bottom <= window.innerHeight),
                    panelsSeparate: Boolean(boardPanel && motorPanel && boardPanel.bottom <= motorPanel.top),
                    fallback: document.querySelector(".motor3d-fallback")?.getBoundingClientRect().toJSON() ?? null,
                }
            })
            assert.equal(layout.overflow, false, `overflow at ${viewport.width}x${viewport.height}`)
            assert.equal(layout.canvas, true)
            assert.equal(layout.viewBox, "0 0 613.445 1000")
            assert.equal(layout.buttons, 0)
            assert.equal(layout.panelsSeparate, true)
            assert.equal(layout.controlsInside, true)
        }
        await page.setViewport({ width: 480, height: 924, deviceScaleFactor: 1 })
        await new Promise(resolve => setTimeout(resolve, 250))
        await page.screenshot({ path: path.join(EVIDENCE, "presentation-desktop-portrait.png") })

        // #876 responsive fallback and mobile layout.
        const fallbackPage = await browser.newPage()
        await fallbackPage.setViewport({ width: 375, height: 667, deviceScaleFactor: 1 })
        const errors = []
        fallbackPage.on("pageerror", error => errors.push(error.message))
        await fallbackPage.goto(`${base}/?no3d=1`, { waitUntil: "domcontentloaded", timeout: 30000 })
        await fallbackPage.waitForSelector(".panel", { timeout: 30000 })
        await new Promise(resolve => setTimeout(resolve, 500))
        const fallback = await fallbackPage.evaluate(() => {
            const card = document.querySelector(".motor3d-fallback")?.getBoundingClientRect()
            const motorPanel = document.querySelector(".motor-panel")?.getBoundingClientRect()
            const boardPanel = document.querySelector(".board-panel")?.getBoundingClientRect()
            const controls = [...document.querySelectorAll(".scene-control")].map(el => el.getBoundingClientRect())
            const note = document.querySelector(".motor3d-fallback .motor3d-note")?.getBoundingClientRect()
            const firstParagraph = document.querySelector(".motor3d-fallback p")?.getBoundingClientRect()
            const overlaps = (a, b) => !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom)
            return {
                fallback: Boolean(card),
                canvas: Boolean(document.querySelector("canvas")),
                overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
                buttons: document.querySelectorAll("button, .motor3d-toolbar").length,
                controls: controls.length,
                panelsSeparate: Boolean(boardPanel && motorPanel && boardPanel.bottom <= motorPanel.top),
                cardInsideMotorPanel: Boolean(card && motorPanel && card.left >= motorPanel.left - 1 && card.right <= motorPanel.right + 1 && card.top >= motorPanel.top - 1 && card.bottom <= motorPanel.bottom + 1),
                cardOverlapsControl: card ? controls.some(control => overlaps(card, control)) : false,
                noteOverlapsParagraph: Boolean(note && firstParagraph && overlaps(note, firstParagraph)),
            }
        })
        assert.equal(fallback.fallback, true)
        assert.equal(fallback.canvas, false)
        assert.equal(fallback.overflow, false)
        assert.equal(fallback.buttons, 0)
        assert.equal(fallback.controls, 2)
        assert.equal(fallback.panelsSeparate, true)
        assert.equal(fallback.cardInsideMotorPanel, true, "fallback card is not inside the TT motor panel")
        assert.equal(fallback.cardOverlapsControl, false, "fallback card overlaps scene controls")
        assert.equal(fallback.noteOverlapsParagraph, false, "fallback note overlaps fallback text")
        await fallbackPage.screenshot({ path: path.join(EVIDENCE, "motors3d-fallback-mobile.png") })
        checks.push("non-WebGL fallback and mobile layout PASS")
        await fallbackPage.close()

        assert.deepEqual(pageErrors, [], `page errors: ${pageErrors.join("; ")}`)
        const summary = {
            date: new Date().toISOString(),
            candidate: "pxt-simx-board master followups",
            checks,
            screenshots: fs.readdirSync(EVIDENCE).filter(name => name.endsWith(".png")).sort(),
            pageErrors,
        }
        fs.writeFileSync(path.join(EVIDENCE, "browser-checks.json"), JSON.stringify(summary, null, 2) + "\n")
        console.log(JSON.stringify(summary, null, 2))
    } finally {
        await browser.close()
        await server.httpServer.close()
    }
}

main().catch(error => {
    console.error(error)
    process.exitCode = 1
})
