export interface MotorPosition {
    x: number
    y: number
}

export interface MotorChannel {
    id: "left" | "right"
    label: string
    wireColor: string
}

export interface MotorLike {
    direction: "forward" | "backward" | "brake"
    speed: number
}

export const BOARD_WORLD: { width: number; height: number; aspect: number }
export const SCENE_WORLD: { width: number; height: number; aspect: number }
export const DEFAULT_VIEW_TARGET: { x: number; y: number; z: number }
export const MOTOR_TERMINALS: Record<"left" | "right", MotorPosition>
export const MOTOR_CHANNELS: Record<"left" | "right", MotorChannel>
export const DEFAULT_MOTOR_POSITIONS: Record<"left" | "right", MotorPosition>
export const MOTOR_POSITION_BOUNDS: { minX: number; maxX: number; minY: number; maxY: number }
export const BASE_ANGULAR_SPEED: number

export function boardPointToWorld(point: { x: number; y: number }): MotorPosition
export function channelForSide(side: "left" | "right"): MotorChannel
export function isMotorDriven(motor: MotorLike | undefined, enabled: boolean, status: string): boolean
export function motorAngularVelocity(motor: MotorLike | undefined, enabled: boolean, status: string): number
export function advanceWheelAngle(
    angle: number,
    motor: MotorLike | undefined,
    enabled: boolean,
    status: string,
    deltaSeconds: number,
): number
export function clampMotorPosition(position: MotorPosition): MotorPosition
export function motorWireAnchor(position: MotorPosition): { x: number; y: number; z: number }
export function boardTerminalFor(
    side: "left" | "right",
    terminals: Record<"left" | "right", { x: number; y: number }>,
): MotorPosition
