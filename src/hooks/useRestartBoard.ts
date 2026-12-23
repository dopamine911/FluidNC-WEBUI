/*
 useRestartBoard.ts - restarts the controller and reloads the page once it is back, for the Features and
 config.yaml settings
*/
import { useToastsContext } from "../contexts/ToastsContext"
import { restartdelay } from "../targets"
import { useTargetCommands } from "./useTargetCommands"
import { useWebSocketService } from "./useWebSocketService"

const useRestartBoard = () => {
    const { targetCommands } = useTargetCommands()
    const { toasts } = useToastsContext()
    const webSocketService = useWebSocketService()

    return (): void =>
        targetCommands("[ESP444]RESTART", undefined, undefined, {
            onSuccess: () => {
                webSocketService.disconnect("restart")
                setTimeout(() => window.location.reload(), restartdelay * 1000)
            },
            onFail: (error: string) => {
                console.log(error)
                toasts.addToast({ content: error, type: "error" })
            },
        })
}

export { useRestartBoard }
