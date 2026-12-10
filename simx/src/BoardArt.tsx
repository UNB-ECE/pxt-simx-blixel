import { MOTORS, UNSUPPORTED, VIEWBOX } from "./layout"

// Vector board artwork. Like the micro:bit target's simulator, the board is
// SVG DOM rather than a bitmap: it scales without resampling, can be themed,
// and its component positions are the same normalized coordinates the live
// overlays use.

const W = VIEWBOX.width
const H = VIEWBOX.height

const PCB = { x: 0, y: 0, width: 1000, height: 564, radius: 0 }

function region(id: string) {
    const found = UNSUPPORTED.find(r => r.id === id)
    if (!found) throw new Error(`unknown board region: ${id}`)
    return {
        x: found.x * W,
        y: found.y * H,
        width: found.width * W,
        height: found.height * H,
    }
}

function Screw({ x, y, r = 5 }: { x: number; y: number; r?: number }) {
    return (
        <g>
            <circle cx={x} cy={y} r={r} className="board-screw" />
            <line x1={x - r * 0.6} y1={y} x2={x + r * 0.6} y2={y} className="board-screw-slot" />
        </g>
    )
}

function PinRow({
    x,
    y,
    count,
    dx,
    r = 3.2,
}: {
    x: number
    y: number
    count: number
    dx: number
    r?: number
}) {
    return (
        <g>
            {Array.from({ length: count }, (_, i) => (
                <circle key={i} cx={x + i * dx} cy={y} r={r} className="board-pin" />
            ))}
        </g>
    )
}

function ChipBlock({
    id,
    pins,
}: {
    id: string
    pins?: { x: number; y: number; count: number; dx: number }
}) {
    const r = region(id)
    return (
        <g>
            <rect
                x={r.x}
                y={r.y}
                width={r.width}
                height={r.height}
                rx={8}
                className="board-chip"
            />
            <rect
                x={r.x + 7}
                y={r.y + 7}
                width={r.width - 14}
                height={r.height - 14}
                rx={6}
                className="board-chip-shield"
            />
            {pins && (
                <PinRow x={pins.x} y={pins.y} count={pins.count} dx={pins.dx} />
            )}
        </g>
    )
}

function MicrobitBlock() {
    const r = region("microbit")
    const ledStartX = r.x + 26
    const ledStartY = r.y + 34
    return (
        <g>
            <rect
                x={r.x}
                y={r.y}
                width={r.width}
                height={r.height}
                rx={10}
                className="board-chip"
            />
            <rect
                x={r.x + 8}
                y={r.y + 8}
                width={r.width - 16}
                height={r.height - 16}
                rx={8}
                className="board-chip-shield"
            />
            {Array.from({ length: 5 }, (_, row) =>
                Array.from({ length: 5 }, (_, col) => (
                    <circle
                        key={`${row}-${col}`}
                        cx={ledStartX + col * 13}
                        cy={ledStartY + row * 13}
                        r={4}
                        className="board-led-pixel"
                    />
                )),
            )}
            <circle cx={r.x + 30} cy={r.y + r.height - 30} r={9} className="board-button" />
            <circle cx={r.x + r.width - 30} cy={r.y + r.height - 30} r={9} className="board-button" />
        </g>
    )
}

function ClickSocket({ id }: { id: string }) {
    const r = region(id)
    const left = r.x + 10
    const right = r.x + r.width - 10
    const top = r.y + 14
    const bottom = r.y + r.height - 14
    return (
        <g>
            <rect
                x={r.x}
                y={r.y}
                width={r.width}
                height={r.height}
                rx={6}
                className="board-socket"
            />
            <PinRow x={left} y={top} count={6} dx={(right - left) / 5} />
            <PinRow x={left} y={bottom} count={6} dx={(right - left) / 5} />
            <PinRow x={left} y={(top + bottom) / 2} count={2} dx={(right - left) / 3} r={2.6} />
        </g>
    )
}

function TerminalBlock({
    x,
    y,
    width = 96,
    height = 42,
}: {
    x: number
    y: number
    width?: number
    height?: number
}) {
    return (
        <g>
            <rect
                x={x - width / 2}
                y={y - height / 2}
                width={width}
                height={height}
                rx={6}
                className="board-terminal"
            />
            <Screw x={x - width / 4} y={y} r={6} />
            <Screw x={x + width / 4} y={y} r={6} />
        </g>
    )
}

function ServoHeader() {
    const r = region("servos")
    return (
        <g>
            <rect
                x={r.x}
                y={r.y}
                width={r.width}
                height={r.height}
                rx={5}
                className="board-header"
            />
            <PinRow
                x={r.x + 14}
                y={r.y + r.height / 2}
                count={3}
                dx={(r.width - 28) / 2}
                r={5}
            />
        </g>
    )
}

export function BoardArt() {
    const powerX = 52
    const powerY = 250
    const speakerX = 566
    const speakerY = 296

    return (
        <g id="board-art" className="board-art">
            <defs>
                <linearGradient id="pcb-sheen" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#1b1e26" />
                    <stop offset="55%" stopColor="#12141a" />
                    <stop offset="100%" stopColor="#0d0f13" />
                </linearGradient>
                <pattern id="pcb-dots" width="18" height="18" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r="1" className="board-via" />
                </pattern>
            </defs>

            {/* PCB plate */}
            <rect
                x={PCB.x}
                y={PCB.y}
                width={PCB.width}
                height={PCB.height}
                rx={PCB.radius}
                fill="url(#pcb-sheen)"
                stroke="#343844"
                strokeWidth={3}
            />
            <rect
                x={PCB.x + 10}
                y={PCB.y + 10}
                width={PCB.width - 20}
                height={PCB.height - 20}
                rx={Math.max(0, PCB.radius - 8)}
                fill="url(#pcb-dots)"
                opacity={0.5}
            />

            {/* Mounting holes */}
            <Screw x={28} y={28} r={8} />
            <Screw x={PCB.width - 28} y={28} r={8} />
            <Screw x={28} y={PCB.height - 28} r={8} />
            <Screw x={PCB.width - 28} y={PCB.height - 28} r={8} />

            {/* Main modules */}
            <ChipBlock id="esp32" pins={{ x: region("esp32").x + 24, y: region("esp32").y + region("esp32").height - 18, count: 6, dx: 26 }} />
            <path
                d="M150 88 h20 v-14 h20 v14 h20 v-14 h20 v14 h20"
                className="board-antenna"
            />
            <MicrobitBlock />
            <ChipBlock id="oled" />
            <rect x={628} y={34} width={104} height={44} rx={4} className="board-screen" />
            <rect x={560} y={22} width={64} height={24} rx={4} className="board-usb" />
            <rect x={566} y={28} width={52} height={12} rx={3} className="board-usb-port" />
            <ClickSocket id="clickB" />
            <ClickSocket id="clickA" />
            <TerminalBlock
                x={region("can").x + region("can").width / 2}
                y={region("can").y + region("can").height / 2}
                width={region("can").width}
                height={region("can").height}
            />
            <ServoHeader />

            {/* Power input and switch */}
            <rect x={powerX} y={powerY} width={62} height={54} rx={9} className="board-chip" />
            <circle cx={powerX + 31} cy={powerY + 27} r={13} className="board-jack" />
            <rect x={powerX + 78} y={powerY + 6} width={34} height={42} rx={6} className="board-switch" />
            <rect x={powerX + 85} y={powerY + 12} width={20} height={16} rx={4} className="board-switch-lever" />

            {/* Speaker grilles: DSP speaker and the smaller micro:bit speaker */}
            <circle cx={speakerX} cy={speakerY} r={42} className="board-speaker" />
            {Array.from({ length: 24 }, (_, i) => {
                const angle = (i / 24) * Math.PI * 2
                return (
                    <circle
                        key={i}
                        cx={speakerX + Math.cos(angle) * 28}
                        cy={speakerY + Math.sin(angle) * 28}
                        r={2.4}
                        className="board-speaker-hole"
                    />
                )
            })}
            <circle cx={610} cy={244} r={26} className="board-speaker" />
            <circle cx={610} cy={244} r={16} className="board-speaker-hole" />
            <circle cx={610} cy={244} r={7} className="board-speaker" />

            {/* RGB LED strip base (the five live LEDs are drawn by the overlay) */}
            <rect x={248} y={244} width={184} height={42} rx={8} className="board-led-strip" />

            {/* User buttons and reset */}
            <g>
                <circle cx={729} cy={133} r={28} className="board-button-pad" />
                <circle cx={729} cy={133} r={20} className="board-button-inner" />
                <circle cx={801} cy={133} r={28} className="board-button-pad" />
                <circle cx={801} cy={133} r={20} className="board-button-inner" />
                <rect x={846} y={116} width={30} height={34} rx={5} className="board-button-pad" />
                <rect x={852} y={122} width={18} height={22} rx={3} className="board-button-inner" />
                <circle cx={765} cy={196} r={16} className="board-button-pad" />
                <circle cx={765} cy={196} r={10} className="board-button-inner" />
            </g>

            {/* Right-side GPIO header (D4-D31 / 3V3 / GND) */}
            <rect x={878} y={176} width={90} height={252} rx={5} className="board-header" />
            {Array.from({ length: 12 }, (_, row) => (
                <g key={row}>
                    <circle cx={900} cy={192 + row * 20} r={3.2} className="board-pin" />
                    <circle cx={946} cy={192 + row * 20} r={3.2} className="board-pin" />
                </g>
            ))}

            {/* Bottom edge pads: GND, P0, P1, P2, P8, 3V3 */}
            <rect x={604} y={486} width={332} height={84} rx={12} className="board-bottom-base" />
            {[618, 672, 726, 780, 834, 888].map(x => (
                <rect
                    key={x}
                    x={x}
                    y={494}
                    width={36}
                    height={68}
                    rx={18}
                    className="board-bottom-pad"
                />
            ))}

            {/* Motor terminals */}
            <TerminalBlock x={MOTORS.left.x * W} y={MOTORS.left.y * H} />
            <TerminalBlock x={MOTORS.right.x * W} y={MOTORS.right.y * H} />

            {/* Board identity plate (abstract marks; the panel carries no text) */}
            <g>
                <rect x={742} y={30} width={206} height={62} rx={10} className="board-badge" />
                <rect x={758} y={46} width={64} height={9} rx={4} className="board-badge-mark" />
                <rect x={758} y={61} width={112} height={5} rx={2.5} className="board-badge-mark-sub" />
                <circle cx={916} cy={61} r={11} className="board-badge-mark" />
            </g>
        </g>
    )
}
