import { useEffect, useRef } from "preact/hooks"
import { WebSocketService } from "../Services/WebSocketService"
import { WebSocketAdapter } from "../Services/WebSocketAdapter"
import { useUiContext, useToastsContext, useModalsContext, useHttpQueueContext, useSettingsContext } from "../contexts"
import { useTargetContext, useTargetContextFn } from "../targets"
import { T } from "../components/Translations"
import { dispatchToExtensions, uiBase } from "../components/Helpers"

let webSocketServiceInstance: WebSocketService | undefined

/**
 * Hook to get or create the WebSocketService instance
 * Handles all integrations with app contexts
 */
export function useWebSocketService(): WebSocketService {
    const { connection, dialogs, uisettings } = useUiContext()
    const { toasts } = useToastsContext()
    const { modals } = useModalsContext()
    const { processData } = useTargetContext()
    const { removeAllRequests } = useHttpQueueContext()
    const { connectionSettings, activity } = useSettingsContext()

    const serviceRef = useRef<WebSocketService | undefined>(undefined)
    useEffect(() => {
        // Create service instance once on mount
        // Only create if we have the WebSocketPort configured
        if (!webSocketServiceInstance) {
            const port = connectionSettings.current?.WebSocketPort
            if (!port) {
                console.warn("WebSocketPort not configured in connection settings")
                return
            }

            // Construct WebSocket URL from current location
            const address = document.location.hostname
            // Under /ui/<name>/, the WebSocket shares the page's URL, as it
            // does at /, so the browser sends this WebUI's session cookie
            const path = uiBase ? uiBase : connectionSettings.current.WebCommunication === "Synchronous" ? "" : "/ws"
            const wsPort = document.location.port != "" ? parseInt(document.location.port) + 2 : port
            // ws: from an https page is blocked as mixed content
            const scheme = document.location.protocol === "https:" ? "wss" : "ws"
            const wsUrl = `${scheme}://${address}:${wsPort}${path}`

            const wsAdapter = new WebSocketAdapter(wsUrl)
            webSocketServiceInstance = new WebSocketService(wsAdapter)

            // FluidNC keeps one connection per session cookie, so per browser: a new tab closes the old tab's socket,
            // and does not say why. Without this message two tabs would take the connection from each other forever
            const otherTabs = new BroadcastChannel(`webui-connection${uiBase}`)
            otherTabs.onmessage = () => webSocketServiceInstance?.disconnect("already connected")

            // Set up service context for dependency injection
            // This allows the service to access app-level contexts (connectionSettings, dialogs, activity, modals, extensions, uiSettings)
            webSocketServiceInstance.setServiceContext({
                dialogs,
                activity,
                modalsCleared: () => modals.clearModals(),
                abortRequests: () => removeAllRequests(T("S10")),
                announceTakeover: () => otherTabs.postMessage("connected"),
                dropPartialLine: () => useTargetContextFn.dropPartialLine(),
                extensionsNotify: (type, data, targetId) => dispatchToExtensions(type, data, targetId),
                uiSettings: uisettings,
            })

            // Set up notification handler
            webSocketServiceInstance.setNotificationHandler({
                addToast: (toast) => toasts.addToast(toast),
                clearModals: () => modals.clearModals(),
            })

            // Set up connection state listener
            webSocketServiceInstance.setConnectionStateListener((state) => {
                connection.setConnectionState(state)
            })

            // Set up data routing
            webSocketServiceInstance.addDataListener((type, data) => processData(type, data))

            // Set up ping listener for session timeout warning
            webSocketServiceInstance.addPingListener((timeRemaining, _maxTime) => {
                if (timeRemaining < 30000 && timeRemaining > 0) {
                    dialogs.setShowKeepConnected(true)
                }
            })

            // Set up session timeout listener
            webSocketServiceInstance.setSessionTimeoutListener(() => {
                dialogs.setShowKeepConnected(false)
            })

            // Set up error handler to abort HTTP requests on controller errors
            webSocketServiceInstance.setErrorHandler((_errorCode, _errorMessage) => {
                removeAllRequests()
            })

            // Here and not in a component of its own: it has to run after the service exists. Without it there are no
            // pings, and nobody notices a lost connection
            if (connectionSettings.current.WebCommunication) webSocketServiceInstance.connect()
        }

        serviceRef.current = webSocketServiceInstance
        return () => {
            // Don't disconnect on unmount - service should persist
        }
    }, [connection, dialogs, toasts, modals, processData, removeAllRequests, connectionSettings, activity, uisettings])

    // Return the service instance (will be undefined if not yet initialized)
    return serviceRef.current!
}

/**
 * Gets the global WebSocketService instance
 * Use this when you need the service outside of hooks
 */
export function getWebSocketService(): WebSocketService | undefined {
    return webSocketServiceInstance
}
