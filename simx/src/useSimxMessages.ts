import { useCallback, useEffect, useRef, useState } from "react"
import {
    CHANNEL,
    PROTOCOL_VERSION,
    applyFencedInnerMessage,
    applyFencedLifecycle,
    applyPresentationContext,
    initialState,
    parseFencedLifecycle,
    parseMessage,
    validateFence,
    validatePresentationContext,
} from "./protocol.js"
import type { SimxMessage, SimxState } from "./protocol.js"
import type { SimulatorControlMessage, SimulatorMessage } from "./external/types"

const RETRY_DELAYS_MS = [0, 500, 1500, 3000]

function readParentOrigin(): string {
    const params = new URLSearchParams(window.location.search)
    return params.get("parentOrigin") || window.location.origin
}

function readFrameId(): string {
    return window.location.hash.replace(/^#/, "")
}

interface QueuedPacket {
    message: SimxMessage
    seq: number
}

/**
 * Owns the message channel with the host/code extension.
 *
 * Feature #937: accepts only strict presentation context and fenced packets
 * from the parent window. Legacy/unfenced state packets are ignored; when no
 * context has been accepted the panel stays board-only (usage unknown).
 */
export function useSimxMessages(): SimxState {
    const [state, setState] = useState<SimxState>(() => initialState())
    const stateRef = useRef<SimxState>(state)
    stateRef.current = state

    const commit = useCallback((next: SimxState) => {
        if (next === stateRef.current) return
        stateRef.current = next
        setState(next)
    }, [])

    useEffect(() => {
        const origin = readParentOrigin()
        const frameId = readFrameId()
        const embedded = window.parent !== window
        const pending: QueuedPacket[] = []
        const retries: number[] = []
        let animationFrame = 0
        let sawState = false
        let lastFenceSeq = 0

        const sendPacket = (message: object) => {
            if (!embedded) return
            const data = new TextEncoder().encode(JSON.stringify(message))
            window.parent.postMessage(
                { type: "messagepacket", channel: CHANNEL, data },
                origin,
            )
        }

        const sendReady = () => sendPacket({ v: PROTOCOL_VERSION, type: "ready" })
        const clearRetries = () => {
            while (retries.length) window.clearTimeout(retries.pop())
        }

        const flush = () => {
            animationFrame = 0
            if (pending.length === 0) return
            const next = pending.reduce(
                (acc, item) => applyFencedInnerMessage(acc, item.message, item.seq),
                stateRef.current,
            )
            pending.length = 0
            commit(next)
        }

        const enqueue = (message: SimxMessage, seq: number) => {
            pending.push({ message, seq })
            if (!animationFrame) {
                animationFrame = window.requestAnimationFrame(flush)
            }
        }

        const onMessage = (event: MessageEvent) => {
            if (embedded && event.source !== window.parent) return
            if (event.origin !== origin) return
            if (embedded && !frameId) return
            const data = event.data as SimulatorMessage | undefined
            if (!data || typeof data.type !== "string") return

            if (data.type === "simx-presentation-context") {
                const context = validatePresentationContext(data, embedded ? frameId : undefined)
                if (!context) return
                const currentPresentation = stateRef.current.presentation
                // Stale/replayed contexts must be rejected before touching the
                // current generation's pending queue or fence baseline.
                if (context.generation < currentPresentation.generation) return
                if (context.generation === currentPresentation.generation
                    && context.contextSeq <= currentPresentation.contextSeq) return
                const generationChanged = context.generation > currentPresentation.generation
                if (generationChanged) {
                    pending.length = 0
                    if (animationFrame) {
                        window.cancelAnimationFrame(animationFrame)
                        animationFrame = 0
                    }
                    lastFenceSeq = 0
                }
                commit(applyPresentationContext(stateRef.current, context))
                return
            }

            if (data.type === "simx-fenced") {
                const lifecycle = parseFencedLifecycle(
                    data,
                    stateRef.current.presentation,
                    embedded ? frameId : undefined,
                )
                if (!lifecycle) return
                if (lifecycle.generation !== stateRef.current.presentation.generation) return
                if (lifecycle.seq <= lastFenceSeq) return
                lastFenceSeq = lifecycle.seq
                if (lifecycle.kind === "stop" || lifecycle.kind === "killed") {
                    pending.length = 0
                    if (animationFrame) {
                        window.cancelAnimationFrame(animationFrame)
                        animationFrame = 0
                    }
                    commit(applyFencedLifecycle(stateRef.current, lifecycle))
                } else {
                    commit(applyFencedLifecycle(stateRef.current, lifecycle))
                    sendReady()
                }
                return
            }

            if (data.type === "messagepacket") {
                const packet = data as SimulatorControlMessage & { simxFence?: unknown }
                if (packet.channel !== CHANNEL) return
                const presentation = stateRef.current.presentation
                if (!presentation.active) return
                if (!validateFence(packet.simxFence, presentation, embedded ? frameId : undefined)) return
                const fence = packet.simxFence as { seq: number; programGeneration: number }
                if (fence.programGeneration !== presentation.generation) return
                if (fence.seq <= lastFenceSeq) return
                lastFenceSeq = fence.seq
                const text = new TextDecoder().decode(new Uint8Array(packet.data))
                const message = parseMessage(text)
                if (!message) return
                if (message.type === "state") {
                    sawState = true
                    clearRetries()
                } else if (message.type === "init") {
                    sendReady()
                }
                enqueue(message as SimxMessage, fence.seq)
            }
        }

        window.addEventListener("message", onMessage)

        if (embedded) {
            if (frameId) {
                window.parent.postMessage({ type: "ready", frameid: frameId }, origin)
            }
            RETRY_DELAYS_MS.forEach(delay => {
                retries.push(window.setTimeout(() => {
                    if (!sawState) sendReady()
                }, delay))
            })
        }

        return () => {
            window.removeEventListener("message", onMessage)
            clearRetries()
            if (animationFrame) window.cancelAnimationFrame(animationFrame)
        }
    }, [commit])

    return state
}
