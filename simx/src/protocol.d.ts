export type MotorSide = "left" | "right"
export type MotorDirection = "forward" | "backward" | "brake"
export type PanelStatus = "waiting" | "live" | "stopped"

export interface BlixelState {
    pixels: number[]
    brightness: number
}

export interface MotorState {
    direction: MotorDirection
    speed: number
}

export interface MotorsState {
    enabled: boolean
    left: MotorState
    right: MotorState
}

export interface SimxState {
    status: PanelStatus
    protocol: number
    blixel: BlixelState
    motors: MotorsState
    unsupported: string[]
    diagnostics: string[]
}

export interface SimxMessage {
    v?: number
    type: string
    pixels?: number[]
    brightness?: number
    motor?: MotorSide
    direction?: MotorDirection
    speed?: number
    enabled?: boolean
    blixel?: BlixelState
    motors?: Partial<MotorsState>
    feature?: string
    caps?: string[]
    [key: string]: unknown
}

export const CHANNEL: string
export const PROTOCOL_VERSION: number
export const PIXEL_COUNT: number

export function initialState(): SimxState
export function normalizePixels(value: unknown): number[]
export function parseMessage(text: string): SimxMessage | null
export function reduce(state: SimxState, message: SimxMessage): SimxState
export function applyDriverEvent(
    state: SimxState,
    event: { type: string; [key: string]: unknown },
): SimxState
export function pixelCss(pixel: number, brightness: number): string
export function ledIntensityFromOpacity(opacity: number): number
export function matrixChanged(
    previous: number[],
    next: number[],
    tolerance?: number,
): boolean
