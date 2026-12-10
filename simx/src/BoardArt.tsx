import { MOTORS, UNSUPPORTED, VIEWBOX } from "./layout"

// Vector board artwork. Like the micro:bit target's simulator, the board is
// SVG DOM rather than a bitmap: it scales without resampling, can be themed,
// and its component positions are the same normalized coordinates the live
// overlays use.

const W = VIEWBOX.width
const H = VIEWBOX.height

const PCB = { x: 24, y: 18, width: 952, height: 528, radius: 34 }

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
                rx={PCB.radius - 8}
                fill="url(#pcb-dots)"
                opacity={0.5}
            />

            {/* Mounting holes */}
            <Screw x={PCB.x + 34} y={PCB.y + 34} r={8} />
            <Screw x={PCB.x + PCB.width - 34} y={PCB.y + 34} r={8} />
            <Screw x={PCB.x + 34} y={PCB.y + PCB.height - 34} r={8} />
            <Screw x={PCB.x + PCB.width - 34} y={PCB.y + PCB.height - 34} r={8} />

            {/* Main modules */}
            <ChipBlock id="esp32" pins={{ x: region("esp32").x + 24, y: region("esp32").y + region("esp32").height - 18, count: 6, dx: 26 }} />
            <MicrobitBlock />
            <ChipBlock id="oled" />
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

            {/* Speaker grille */}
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

            {/* User buttons and reset */}
            <g>
                <rect x={700} y={104} width={58} height={58} rx={10} className="board-button-pad" />
                <rect x={772} y={104} width={58} height={58} rx={10} className="board-button-pad" />
                <rect x={846} y={116} width={30} height={34} rx={5} className="board-button-pad" />
                <text x={729} y={182} className="board-label" textAnchor="middle">A</text>
                <text x={801} y={182} className="board-label" textAnchor="middle">B</text>
                <text x={861} y={166} className="board-label board-label-small" textAnchor="middle">RST</text>
            </g>

            {/* Motor terminals */}
            <TerminalBlock x={MOTORS.left.x * W} y={MOTORS.left.y * H} />
            <TerminalBlock x={MOTORS.right.x * W} y={MOTORS.right.y * H} />
            <text
                x={MOTORS.left.x * W}
                y={MOTORS.left.y * H - 38}
                textAnchor="middle"
                className="board-label board-label-small"
            >
                Motor 1 / Left
            </text>
            <text
                x={MOTORS.right.x * W}
                y={MOTORS.right.y * H + 38}
                textAnchor="middle"
                className="board-label board-label-small"
            >
                Motor 2 / Right
            </text>

            {/* BLiXel row identity (the live LEDs are drawn by the overlay) */}
            <text
                x={0.25 * W}
                y={0.52 * H}
                textAnchor="middle"
                className="board-label board-label-small"
            >
                BLiXel
            </text>

            {/* Board identity */}
            <g>
                <rect x={742} y={30} width={206} height={62} rx={10} className="board-badge" />
                <text x={845} y={56} textAnchor="middle" className="board-badge-title">
                    UNB Dev Board
                </text>
                <text x={845} y={76} textAnchor="middle" className="board-badge-subtitle">
                    Powered by BLiX
                </text>
            </g>
        </g>
    )
}
