/*
 useRestartBoard.ts - restarts the controller and reloads the page once it is back, for the Features and
 config.yaml settings
*/
import { useToastsContext } from "../contexts/ToastsContext"
import { T } from "../components/Translations"
import { restartdelay, useTargetContextFn } from "../targets"
import { useTargetCommands } from "./useTargetCommands"
import { useWebSocketService } from "./useWebSocketService"

const useRestartBoard = () => {
    const { targetCommands } = useTargetCommands()
    const { toasts } = useToastsContext()
    const webSocketService = useWebSocketService()

    return (): void => {
        // The question may have been open for a while, and a job may have started meanwhile. FluidNC itself
        // restarts in the middle of one
        if (useTargetContextFn.isBusy()) {
            toasts.addToast({ content: T("S321"), type: "error" })
            return
        }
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
}

export { useRestartBoard }
