import { Component, useEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode } from "react"
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"
import motorModelUrl from "./assets/models/tt-motor-3d.glb"
import wheelModelUrl from "./assets/models/tt-wheel-3d.glb"
import { MOTORS } from "./layout"
import {
    SCENE_WORLD,
    DEFAULT_VIEW_TARGET,
    DEFAULT_MOTOR_POSITIONS,
    MOTOR_CHANNELS,
    advanceWheelAngle,
    boardPointToWorld,
    clampMotorPosition,
    motorWireAnchor,
} from "./motorModel.js"
import type { MotorPosition } from "./motorModel.js"
import type { MotorSide, MotorState, SimxState } from "./protocol.js"
import { supportsWebGL } from "./motor3d/webgl"

interface ViewState {
    yaw: number
    pitch: number
    zoom: number
    target: { x: number; y: number; z: number }
}

interface StageProps {
    state: SimxState
    onFallback?: () => void
}

function CameraRig({ view }: { view: { current: ViewState } }) {
    const { camera, size } = useThree()

    useFrame(() => {
        const aspect = Math.max(0.01, size.width / size.height)
        const fitHeight = aspect >= SCENE_WORLD.aspect
            ? SCENE_WORLD.height
            : SCENE_WORLD.width / aspect
        const fov = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov || 35)
        const distance = (fitHeight / 2) / Math.tan(fov / 2) * view.current.zoom
        const { yaw, pitch, target } = view.current
        const cp = Math.cos(pitch)
        camera.position.set(
            target.x + distance * Math.sin(yaw) * cp,
            target.y + distance * Math.sin(pitch),
            target.z + distance * Math.cos(yaw) * cp,
        )
        camera.lookAt(target.x, target.y, target.z)
        camera.updateMatrixWorld()
    })

    return null
}

interface ModelProps {
    motor: MotorState
    enabled: boolean
    status: SimxState["status"]
    position: MotorPosition
    motorRoot: THREE.Object3D
    wheelRoot: THREE.Object3D
    side: MotorSide
}

/**
 * One independently cloned TT motor and wheel assembly. The wheel and output
 * shaft are children of RotorPivot so they share its Z axis; only the rotor is
 * animated from commanded state, never the housing or camera.
 */
function MotorAssembly({ motor, enabled, status, position, motorRoot, wheelRoot, side }: ModelProps) {
    const assembly = useMemo(() => {
        const model = motorRoot.clone(true)
        const rotor = model.getObjectByName("RotorPivot")
        if (!rotor) throw new Error("TT motor GLB is missing RotorPivot")
        const wheel = wheelRoot.clone(true)
        wheel.position.set(0, 0, 0.022)
        rotor.add(wheel)
        return { model, rotor: rotor as THREE.Object3D }
    }, [motorRoot, wheelRoot])
    const angle = useRef(0)

    useFrame((_, delta) => {
        const step = Math.min(delta, 0.1)
        angle.current = advanceWheelAngle(angle.current, motor, enabled, status, step)
        assembly.rotor.rotation.z = angle.current
    })

    const channel = MOTOR_CHANNELS[side]
    return (
        <group
            name={`motor-assembly-${side}`}
            position={[position.x, position.y, 0]}
            scale={10}
            userData={{ channel: side, label: channel.label }}
        >
            <primitive object={assembly.model} />
        </group>
    )
}

function Wire({
    from,
    to,
    color,
}: {
    from: [number, number, number]
    to: [number, number, number]
    color: string
}) {
    const transform = useMemo(() => {
        const a = new THREE.Vector3(...from)
        const b = new THREE.Vector3(...to)
        const delta = b.clone().sub(a)
        const length = Math.max(0.001, delta.length())
        const midpoint = a.clone().add(b).multiplyScalar(0.5)
        const quaternion = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            delta.clone().normalize(),
        )
        return { midpoint, quaternion, length }
    }, [from, to])

    return (
        <mesh position={transform.midpoint} quaternion={transform.quaternion}>
            <cylinderGeometry args={[0.026, 0.026, transform.length, 8]} />
            <meshStandardMaterial color={color} roughness={0.55} metalness={0.15} />
        </mesh>
    )
}

function SceneContents({
    state,
    positions,
    view,
    onReady,
}: {
    state: SimxState
    positions: Record<MotorSide, MotorPosition>
    view: { current: ViewState }
    onReady: (camera: THREE.Camera) => void
}) {
    const motorGltf = useLoader(GLTFLoader, motorModelUrl)
    const wheelGltf = useLoader(GLTFLoader, wheelModelUrl)
    const { camera, gl } = useThree()
    useEffect(() => {
        onReady(camera)
        // keep the context alive while this component is mounted
        return () => { void gl }
    }, [camera, gl, onReady])
    const terminals = useMemo(() => ({
        left: boardPointToWorld(MOTORS.left),
        right: boardPointToWorld(MOTORS.right),
    }), [])

    return (
        <>
            <CameraRig view={view} />
            <ambientLight intensity={1.15} />
            <directionalLight position={[2, 4, 6]} intensity={2.1} />
            <directionalLight position={[-4, -2, 3]} intensity={0.8} />
            {(["left", "right"] as const).map(side => {
                const channel = MOTOR_CHANNELS[side]
                const position = positions[side]
                const terminal = terminals[side]
                const anchor = motorWireAnchor(position)
                return (
                    <group key={side}>
                        <MotorAssembly
                            side={side}
                            motor={state.motors[side]}
                            enabled={state.motors.enabled}
                            status={state.status}
                            position={position}
                            motorRoot={motorGltf.scene}
                            wheelRoot={wheelGltf.scene}
                        />
                        <Wire
                            from={[terminal.x, terminal.y, 0.03]}
                            to={[anchor.x, anchor.y, anchor.z]}
                            color={channel.wireColor}
                        />
                    </group>
                )
            })}
        </>
    )
}

/** Accessible non-WebGL fallback: explicitly labelled commanded state. */
export function MotorFallback({ state }: StageProps) {
    const describe = (side: MotorSide) => {
        const motor = state.motors[side]
        const label = MOTOR_CHANNELS[side].label
        const enabled = state.motors.enabled ? "enabled" : "disabled"
        return `${label}: ${enabled}, ${motor.direction} at ${motor.speed}%`
    }
    return (
        <div className="motor3d-fallback" role="status" aria-label="3D motors unavailable">
            <p>3D motor view unavailable; showing commanded motor state.</p>
            <ul>
                <li>{describe("left")}</li>
                <li>{describe("right")}</li>
            </ul>
            <p className="motor3d-note">Commanded-state visualization, approximate geometry.</p>
        </div>
    )
}

class Motor3DBoundary extends Component<
    { state: SimxState; onFallback?: () => void; children: ReactNode },
    { failed: boolean }
> {
    state = { failed: false }

    static getDerivedStateFromError() {
        return { failed: true }
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error("3D motor view failed; using fallback", error, info)
        this.props.onFallback?.()
    }

    render() {
        if (this.state.failed) return <MotorFallback state={this.props.state} />
        return this.props.children
    }
}

const DEFAULT_VIEW: ViewState = {
    yaw: 0,
    pitch: 0,
    zoom: 1,
    target: { ...DEFAULT_VIEW_TARGET },
}

/**
 * Hybrid 3D motor layer over the SVG board. Users drag a motor to reposition
 * it around the board, drag empty space to orbit/zoom the camera, or focus a
 * motor for 360-degree inspection. Wheel rotation comes only from Simx state.
 */
export function MotorStage({ state, onFallback }: StageProps) {
    const supported = useMemo(() => supportsWebGL() && !new URLSearchParams(window.location.search).has("no3d"), [])
    const stageRef = useRef<HTMLDivElement>(null)
    const cameraRef = useRef<THREE.Camera | null>(null)
    const viewRef = useRef<ViewState>({ ...DEFAULT_VIEW, target: { ...DEFAULT_VIEW.target } })
    const [positions, setPositions] = useState<Record<MotorSide, MotorPosition>>(() => ({
        left: { ...DEFAULT_MOTOR_POSITIONS.left },
        right: { ...DEFAULT_MOTOR_POSITIONS.right },
    }))
    const positionsRef = useRef(positions)
    positionsRef.current = positions
    const dragRef = useRef<{
        mode: "orbit" | "motor" | null
        side?: MotorSide
        offset?: MotorPosition
        lastX: number
        lastY: number
    }>({ mode: null, lastX: 0, lastY: 0 })
    const raycaster = useMemo(() => new THREE.Raycaster(), [])
    const boardPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), [])

    useEffect(() => {
        if (!supported) return
        const layer = stageRef.current
        const wrapper = layer?.parentElement
        if (!wrapper) return

        const worldPoint = (clientX: number, clientY: number) => {
            const camera = cameraRef.current
            if (!camera) return null
            const rect = wrapper.getBoundingClientRect()
            const ndc = new THREE.Vector2(
                ((clientX - rect.left) / rect.width) * 2 - 1,
                -((clientY - rect.top) / rect.height) * 2 + 1,
            )
            raycaster.setFromCamera(ndc, camera)
            const hit = new THREE.Vector3()
            return raycaster.ray.intersectPlane(boardPlane, hit) ? hit : null
        }

        const pickMotor = (point: THREE.Vector3): MotorSide | null => {
            const current = positionsRef.current
            const distance = (side: MotorSide) =>
                Math.hypot(point.x - current[side].x, point.y - current[side].y)
            const left = distance("left")
            const right = distance("right")
            if (Math.min(left, right) > 0.75) return null
            return left <= right ? "left" : "right"
        }

        const skipTarget = (target: EventTarget | null) =>
            target instanceof Element && target.closest(".motor3d-toolbar, .board-button-hit, .scene-control")

        const onPointerDown = (event: PointerEvent) => {
            if (event.button !== 0 || skipTarget(event.target)) return
            const point = worldPoint(event.clientX, event.clientY)
            const side = point ? pickMotor(point) : null
            if (side && point) {
                const pos = positionsRef.current[side]
                dragRef.current = {
                    mode: "motor",
                    side,
                    offset: { x: pos.x - point.x, y: pos.y - point.y },
                    lastX: event.clientX,
                    lastY: event.clientY,
                }
            } else {
                dragRef.current = {
                    mode: "orbit",
                    lastX: event.clientX,
                    lastY: event.clientY,
                }
            }
            wrapper.setPointerCapture?.(event.pointerId)
            event.preventDefault()
        }

        const onPointerMove = (event: PointerEvent) => {
            const drag = dragRef.current
            if (!drag.mode) return
            if (drag.mode === "motor" && drag.side && drag.offset) {
                const point = worldPoint(event.clientX, event.clientY)
                if (!point) return
                const next = clampMotorPosition({ x: point.x + drag.offset.x, y: point.y + drag.offset.y })
                setPositions(prev => ({ ...prev, [drag.side!]: next }))
            } else if (drag.mode === "orbit") {
                const dx = event.clientX - drag.lastX
                const dy = event.clientY - drag.lastY
                viewRef.current.yaw -= dx * 0.01
                viewRef.current.pitch = Math.max(-1.45, Math.min(1.45, viewRef.current.pitch + dy * 0.01))
                drag.lastX = event.clientX
                drag.lastY = event.clientY
            }
        }

        const endDrag = (event: PointerEvent) => {
            if (!dragRef.current.mode) return
            dragRef.current = { mode: null, lastX: 0, lastY: 0 }
            if (wrapper.hasPointerCapture?.(event.pointerId)) {
                wrapper.releasePointerCapture(event.pointerId)
            }
        }

        const onWheel = (event: WheelEvent) => {
            if (skipTarget(event.target)) return
            event.preventDefault()
            const next = viewRef.current.zoom * Math.exp(event.deltaY * 0.0012)
            viewRef.current.zoom = Math.max(0.45, Math.min(2.4, next))
        }

        wrapper.addEventListener("pointerdown", onPointerDown)
        wrapper.addEventListener("pointermove", onPointerMove)
        wrapper.addEventListener("pointerup", endDrag)
        wrapper.addEventListener("pointercancel", endDrag)
        wrapper.addEventListener("wheel", onWheel, { passive: false })
        return () => {
            wrapper.removeEventListener("pointerdown", onPointerDown)
            wrapper.removeEventListener("pointermove", onPointerMove)
            wrapper.removeEventListener("pointerup", endDrag)
            wrapper.removeEventListener("pointercancel", endDrag)
            wrapper.removeEventListener("wheel", onWheel)
        }
    }, [boardPlane, raycaster, supported])

    const reset = () => {
        setPositions({
            left: { ...DEFAULT_MOTOR_POSITIONS.left },
            right: { ...DEFAULT_MOTOR_POSITIONS.right },
        })
        viewRef.current = { ...DEFAULT_VIEW, target: { ...DEFAULT_VIEW.target } }
    }

    const zoomBy = (factor: number) => {
        viewRef.current.zoom = Math.max(0.45, Math.min(2.4, viewRef.current.zoom * factor))
    }

    const inspect = (side: MotorSide) => {
        const position = positionsRef.current[side]
        viewRef.current.target = { x: position.x, y: position.y, z: 0 }
        viewRef.current.zoom = Math.min(viewRef.current.zoom, 0.62)
    }

    if (!supported) return <MotorFallback state={state} />

    return (
        <div ref={stageRef} className="motor3d-layer">
            <Motor3DBoundary state={state} onFallback={onFallback}>
                <Canvas
                    className="motor3d-canvas"
                    style={{ pointerEvents: "none" }}
                    dpr={[1, 2]}
                    gl={{ alpha: true, antialias: true }}
                    camera={{ fov: 35, near: 0.1, far: 100, position: [0, DEFAULT_VIEW_TARGET.y, 18.7] }}
                >
                    <SceneContents
                        state={state}
                        positions={positions}
                        view={viewRef}
                        onReady={camera => { cameraRef.current = camera }}
                    />
                </Canvas>
            </Motor3DBoundary>
            <div className="motor3d-toolbar" role="toolbar" aria-label="3D motor view controls">
                <button type="button" onClick={reset}>Reset view</button>
                <button type="button" onClick={() => zoomBy(0.8)} aria-label="Zoom in">Zoom +</button>
                <button type="button" onClick={() => zoomBy(1.25)} aria-label="Zoom out">Zoom −</button>
                <button type="button" onClick={() => inspect("left")}>Inspect Motor 1</button>
                <button type="button" onClick={() => inspect("right")}>Inspect Motor 2</button>
                <span className="motor3d-note">3D motors: commanded state · approximate geometry</span>
            </div>
        </div>
    )
}
