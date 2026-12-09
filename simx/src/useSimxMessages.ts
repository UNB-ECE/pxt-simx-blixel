import { useCallback, useEffect, useRef, useState } from "react"
import {
    CHANNEL,
    PROTOCOL_VERSION,
    applyDriverEvent,
    initialState,
    parseMessage,
    reduce,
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

/**
 * Owns the message channel with the code extension.
 *
 * The iframe is created lazily by MakeCode when the extension first sends a
 * message, so the initial `init` can arrive before this listener exists. The
 * panel therefore sends `ready` on mount and retries until the extension
 * answers with a full `state` snapshot.
 */
export function useSimxMessages(): SimxState {
    const [state, setState] = useState<SimxState>(initialState)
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
        const pending: SimxMessage[] = []
        const retries: number[] = []
        let animationFrame = 0
        let sawState = false

        const sendPacket = (message: object) => {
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
            const next = pending.reduce(reduce, stateRef.current)
            pending.length = 0
            commit(next)
        }

        const enqueue = (message: SimxMessage) => {
            pending.push(message)
            if (!animationFrame) {
                animationFrame = window.requestAnimationFrame(flush)
            }
        }

        const onMessage = (event: MessageEvent) => {
            if (event.origin !== origin) return
            const data = event.data as SimulatorMessage | undefined
            if (!data || typeof data.type !== "string") return

            if (data.type === "messagepacket") {
                const packet = data as SimulatorControlMessage
                if (packet.channel !== CHANNEL) return
                // The primary simulator is frame 0; ignore sibling simx frames.
                if (packet.srcFrameIndex !== undefined && packet.srcFrameIndex !== 0) {
                    return
                }
                const text = new TextDecoder().decode(new Uint8Array(packet.data))
                const message = parseMessage(text)
                if (!message) return
                if (message.type === "state") {
                    sawState = true
                    clearRetries()
                } else if (message.type === "init") {
                    sendReady()
                }
                enqueue(message)
                return
            }

            if (data.type === "run") {
                sendReady()
                commit(applyDriverEvent(stateRef.current, { type: "run" }))
                return
            }

            if (data.type === "stop" || data.type === "killed") {
                commit(applyDriverEvent(stateRef.current, { type: data.type }))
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
