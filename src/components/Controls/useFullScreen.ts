/*
 useFullScreen.ts - shows an element in the browser's full screen, for the button of an extra page. Cards of the dashboard do
 not use it: it covers Quick Stop (Panels/dashboardActions.ts)
*/
import { useEffect, useState } from "preact/hooks"
import { eventBus } from "../../hooks/eventBus"

const useFullScreen = (elementId: string) => {
    const [isFullScreen, setIsFullScreen] = useState(false)

    useEffect(() => {
        // also when it ends with Escape
        const onChange = () => {
            const isThis = document.fullscreenElement?.id == elementId
            // an extension's frame is not inside its card: it follows this message (ExtraContent)
            if (isFullScreen && !isThis)
                eventBus.emit("updateState", { id: elementId, isFullScreen: false, from: "useFullScreen" })
            setIsFullScreen(isThis)
        }
        document.addEventListener("fullscreenchange", onChange)
        return () => document.removeEventListener("fullscreenchange", onChange)
    }, [elementId, isFullScreen])

    const toggle = (): void => {
        if (isFullScreen) {
            document.exitFullscreen()
            return
        }
        const element = document.getElementById(elementId)
        if (!element) return
        eventBus.emit("updateState", { id: elementId, isFullScreen: true, from: "useFullScreen" })
        element.requestFullscreen()
    }

    return { isFullScreen, toggle }
}

export { useFullScreen }
