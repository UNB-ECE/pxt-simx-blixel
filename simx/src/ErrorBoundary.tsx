import { Component, type ErrorInfo, type ReactNode } from "react"

interface Props {
    children: ReactNode
}

interface State {
    failed: boolean
}

export class ErrorBoundary extends Component<Props, State> {
    state: State = { failed: false }

    static getDerivedStateFromError(): State {
        return { failed: true }
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error("UNB Dev Board simulator panel failed", error, info)
    }

    render() {
        if (this.state.failed) {
            return (
                <div className="panel panel-error" role="alert">
                    The simulator panel could not start. Reload the editor to retry.
                </div>
            )
        }
        return this.props.children
    }
}
