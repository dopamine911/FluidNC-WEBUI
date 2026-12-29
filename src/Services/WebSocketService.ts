import type { WebSocketAdapter } from "./WebSocketAdapter"
import { sleep } from "../../src/utils"
import type { Command } from "./Commands/Command"
import { CommandState } from "./Commands/Command"
import type { Toast } from "../../src/contexts/ToastsContext"

import type { NotificationHandler } from "./NotificationHandlers"
import { parseNotification, parseError, createConnectionErrorToast } from "./NotificationHandlers"

export enum ControllerStatus {
    CONNECTION_LOST,
    DISCONNECTED,
    CONNECTING,
    CONNECTED,
    UNKNOWN_DEVICE,
}

// attempt: the number of the next try after a loss
interface ConnectionState {
    connected: boolean
    page: string
    extraMsg?: string
    updating?: boolean
    attempt?: number
}

export type ControllerStatusListener = (status: ControllerStatus) => void

/**
 * Service context for dependency injection
 * Provides access to app-level contexts from within the service
 */
export interface ServiceContext {
    dialogs: {
        setShowKeepConnected: (show: boolean) => void
    }
    activity?: {
        stopPolling: (id?: string) => void
    }
    abortRequests?: () => void
    // tells the browser's other tabs that this one has the connection now
    announceTakeover?: () => void
    // a new socket is open: what a data listener kept of a line cut off by the loss must not be put in front of new data,
    // and the machine may have restarted
    startConnection?: () => void
    modalsCleared?: () => void
    extensionsNotify?: (type: string, data: any, targetId?: string) => void
    uiSettings?: {
        getValue: (id: string) => any
    }
}

// Returns true if the data completed a status report and the page now shows it
type DataListener = (type: string, data: string) => boolean

export class WebSocketService {
    private wsAdapter: WebSocketAdapter
    private buffer: string = ""
    private commands: Command[] = []
    // ends the wait for a command's answer, with an error
    private readonly giveUpCommand = new Map<Command, (reason: Error) => void>()
    private _status: ControllerStatus = ControllerStatus.DISCONNECTED
    private currentVersion: string | undefined
    private statusListeners: ControllerStatusListener[] = []

    // Auto-reconnection settings
    private reconnectAttempts: number = 0
    private readonly retryDelayMs: number = 2000
    // after this many attempts the pause gets longer. There is no last attempt: a job goes on without the page
    private readonly quickAttempts: number = 5
    private readonly slowRetryDelayMs: number = 5000
    private reconnectTimeoutId: number | undefined
    private isManualDisconnect: boolean = false

    // Notification handler (optional)
    private notificationHandler: NotificationHandler | undefined

    // Ping/keep-alive settings
    private pingIntervalId: number | undefined
    private pingDelayMs: number = 3000
    // FluidNC answers each ping. When Wi-Fi is lost the browser may not notice for minutes, so this many pings
    // without any message count as a lost connection. Counted in pings, not seconds: a hidden tab's timers are slow
    private readonly maxUnansweredPings: number = 3
    // FluidNC writes uploads and reads its drives in the same task that answers pings, and a bad card takes long
    private readonly maxUnansweredPingsInFileRequest: number = 10
    private isFileRequest: boolean = false
    private unansweredPings: number = 0
    // firmware that never answers pings is not watched
    private hasPingAnswer: boolean = false
    private sessionId: string | undefined
    private pingListeners: Array<(timeRemaining: number, maxTime: number) => void> = []
    private sessionTimeoutListener: (() => void) | undefined

    // Error handler (called when ERROR message received from controller)
    private errorHandler: ((errorCode: string, errorMessage: string) => void) | undefined

    // Data routing (for core message processing)
    private dataListeners: DataListener[] = []
    private binaryDataListeners: Array<(data: string) => void> = []

    // Connection state listener (for UI updates)
    // Same shape as UiContext's
    private connectionStateListener: ((state: ConnectionState) => void) | undefined

    // Service context for dependency injection (app-level contexts)
    private serviceContext: ServiceContext | undefined

    constructor(wsAdapter: WebSocketAdapter, notificationHandler?: NotificationHandler) {
        this.wsAdapter = wsAdapter
        this.notificationHandler = notificationHandler

        // Register main data listener
        this.wsAdapter.addReader(this.onData)
        this.wsAdapter.addReader(this._handleSystemMessage)

        // Register binary data listener for terminal/stream data
        this.wsAdapter.addBinaryReader(this._handleBinaryData)
    }

    /**
     * Sets the service context for dependency injection
     * Provides access to app-level contexts (connectionSettings, dialogs, etc.)
     */
    setServiceContext(context: ServiceContext): void {
        this.serviceContext = context
    }

    /**
     * Connects, or connects again after a loss. If it fails, the next attempt is scheduled, so this does not throw
     */
    async connect(): Promise<ControllerStatus> {
        if (this.status === ControllerStatus.CONNECTING || this.status === ControllerStatus.CONNECTED)
            return this.status
        this._cancelReconnection()
        this.status = ControllerStatus.CONNECTING
        this.isManualDisconnect = false
        try {
            await this.wsAdapter.open()
        } catch (error) {
            console.error("Failed to connect to controller:", error)
            // disconnect() was called meanwhile
            if (this.isManualDisconnect) return this.status
            this.status = ControllerStatus.CONNECTION_LOST
            this._scheduleReconnection()
            return this.status
        }
        if (this.isManualDisconnect) {
            this.wsAdapter.drop()
            return this.status
        }

        this.status = ControllerStatus.CONNECTED
        this.unansweredPings = 0
        // the rest of a line cut off by the loss will not come
        this.buffer = ""
        this.serviceContext?.startConnection?.()
        this._startPing()
        this.serviceContext?.announceTakeover?.()
        // After a loss the page waits for a status report, see _noteStatusReport()
        if (this.reconnectAttempts === 0) this._reportConnected()

        const socket = this.wsAdapter.getNativeWebSocket()
        socket.addEventListener("close", () => {
            // not for a socket that has been replaced
            if (socket === this.wsAdapter.getNativeWebSocket()) this.reportLost()
        })
        return this.status
    }

    /**
     * Disconnects from the controller
     * @param stopReconnect - If true, marks as manually disconnected (no auto-reconnect)
     * @param reason - Reason for disconnection (for UI feedback)
     */
    async disconnect(reason: string = "disconnected", stopReconnect: boolean = true): Promise<void> {
        console.log("Disconnect:", reason)

        this._updateConnectionState({ connected: false, page: reason })
        this._stopPing()
        if (stopReconnect) {
            this.isManualDisconnect = true
            this.status = ControllerStatus.DISCONNECTED
            this._cancelReconnection()
        }

        this._performDisconnectCleanup()
        return this.wsAdapter.close()
    }

    /**
     * The machine no longer answers: the socket closed, pings or requests stay without an answer. Connects again by
     * itself until it works or disconnect() is called
     */
    reportLost(): void {
        if (this.status !== ControllerStatus.CONNECTED) return
        this.status = ControllerStatus.CONNECTION_LOST
        this._stopPing()
        this.wsAdapter.drop()
        // once per loss, not once per attempt
        if (this.reconnectAttempts === 0) this._showToast(createConnectionErrorToast("connectionlost"))
        // before the requests are dropped: whoever sent them is told, and must find the connection lost
        this._scheduleReconnection()
        // Nothing that was clicked without a connection may run when it is back, such as a row of jogs. This also
        // ends a request that hangs, behind which the next Quick Stop would wait
        this.serviceContext?.abortRequests?.()
        // Their answers will not come. Left here they would take the lines of the next connection for their own, and
        // every later command would wait for them
        const waiting = this.commands
        this.commands = []
        waiting.forEach((command) => this.giveUpCommand.get(command)?.(new Error("Connection lost")))
        this._clearModalsAndNotify()
    }

    private _scheduleReconnection(): void {
        this.reconnectAttempts++
        this._updateConnectionState({
            connected: false,
            page: "connectionlost",
            attempt: this.reconnectAttempts,
        })
        this._cancelReconnection()
        this.reconnectTimeoutId = setTimeout(
            () => this.connect(),
            this.reconnectAttempts > this.quickAttempts ? this.slowRetryDelayMs : this.retryDelayMs
        )
    }

    /**
     * The machine is there: a message on the WebSocket, or progress of a file request, during which it may be too busy
     * to answer pings. Other HTTP answers do not count: the status reports come over the WebSocket, and without them the
     * page would go on showing an old state
     */
    noteAnswer(): void {
        this.unansweredPings = 0
    }

    /**
     * A status report that the page has taken over ends a loss, not the open socket and not the greeting: until then the page only knows the state
     * from before the loss, and its Jog, Home and Zero would be enabled by it. The open socket alone says even less: a
     * server may accept and hang up at once, as FluidNC does when it has no memory left for another client
     */
    private _noteStatusReport(): void {
        if (this.reconnectAttempts === 0 || this.status !== ControllerStatus.CONNECTED) return
        this.reconnectAttempts = 0
        this._reportConnected()
    }

    private _reportConnected(): void {
        this._updateConnectionState({ connected: true, page: "/" })
        this.serviceContext?.extensionsNotify?.("notification", { isConnected: true }, "all")
    }

    /**
     * True from the loss of the connection until it is back: commands cannot reach the machine
     */
    isLost(): boolean {
        return this.reconnectAttempts > 0 && !this.isManualDisconnect
    }

    /**
     * Cleanup after disconnect(): the page does not connect again by itself
     */
    private _performDisconnectCleanup(): void {
        // Stop any polling activity
        if (this.serviceContext?.activity) {
            this.serviceContext.activity.stopPolling()
        }
        this._clearModalsAndNotify()
    }

    private _clearModalsAndNotify(): void {
        // Clear all modals
        if (this.serviceContext?.modalsCleared) {
            this.serviceContext.modalsCleared()
        }

        // Notify extensions that we're disconnected
        if (this.serviceContext?.extensionsNotify) {
            this.serviceContext.extensionsNotify("notification", { isConnected: false }, "all")
        }
    }

    /**
     * Cancels any pending reconnection attempt
     */
    private _cancelReconnection(): void {
        if (this.reconnectTimeoutId) {
            clearTimeout(this.reconnectTimeoutId)
            this.reconnectTimeoutId = undefined
        }
    }

    /**
     * Sets or updates the notification handler
     */
    setNotificationHandler(handler: NotificationHandler | undefined): void {
        this.notificationHandler = handler
    }

    /**
     * Displays a toast notification if handler is available
     */
    private _showToast(toast: Omit<Toast, "id">): void {
        if (this.notificationHandler) {
            this.notificationHandler.addToast(toast)
        } else {
            console.log(`[${toast.type.toUpperCase()}] ${toast.content}`)
        }
    }

    /**
     * Handles incoming system messages (NOTIFICATION, ERROR, PING, CURRENTID, etc.)
     * Using arrow function to preserve 'this' context when passed as a callback
     */
    private _handleSystemMessage = (message: string): void => {
        this.noteAnswer()
        const parts = message.split(":")
        if (parts.length < 2) {
            return
        }

        // split always returns at least one item
        const [first = ""] = parts
        const messageType = first.toUpperCase()

        switch (messageType) {
            case "CURRENTID": {
                // Receive and store session ID both internally and in service context
                if (parts[1]) {
                    const sessionId = parts[1]
                    console.log(`Received session ID: ${sessionId}`)
                    this.setSessionId(sessionId)
                }
                break
            }
            case "ACTIVEID": {
                // Another session connected - check if it's a different session
                if (parts[1]) {
                    const incomingSessionId = parts[1]

                    // Disconnect if this is a different session ID than ours
                    if (incomingSessionId !== this.getSessionId()) {
                        if (this.serviceContext?.uiSettings?.getValue("disconnectonotherlogin") ?? true) {
                            console.warn(
                                `Another session connected with different ID ${incomingSessionId}, disconnecting`
                            )
                            // this._showToast(createConnectionErrorToast("already connected"))
                            this.disconnect("already connected")
                        } else
                            console.log(
                                `Another session connected with different ID ${incomingSessionId}, but disconnectonotherlogin = false`
                            )
                    }
                }
                break
            }
            case "PING": {
                // Handle ping response
                this._handlePingResponse(parts)
                break
            }
            case "NOTIFICATION": {
                console.log(`Notification: ${message}`)

                const notification = parseNotification(message)
                if (notification) {
                    this._showToast(notification)
                }
                break
            }
            case "ERROR": {
                console.log(message)

                // Parse error and call error handler if set
                const parts = message.split(":")
                if (parts.length >= 3) {
                    const [, errorCode = "", ...messageParts] = parts
                    const errorMessage = messageParts.join(":")

                    // Call error handler if registered (for aborting HTTP requests, etc.)
                    if (this.errorHandler) {
                        this.errorHandler(errorCode, errorMessage)
                    }
                }

                const error = parseError(message)
                if (error) {
                    this._showToast(error)
                }
                break
            }
        }
    }

    private onData = (data: string): void => {
        this.buffer += data.replace(/\r/g, "")

        let endLineIndex = this.buffer.indexOf("\n")
        while (endLineIndex >= 0) {
            const line = this.buffer.substring(0, endLineIndex)
            this.buffer = this.buffer.substring(endLineIndex + 1)

            // Check if this is a system message
            const [command] = this.commands
            if (command) {
                if (command.debugReceive) {
                    console.log(`<<< ${line}`)
                }
                command.appendLine(line)
                if (command.state === CommandState.DONE) {
                    this.commands = this.commands.slice(1)
                }
            } else {
                // Route unhandled core messages to data listeners
                console.log(`<<< ${line}`)
                this._notifyDataListeners("core", line)
            }
            endLineIndex = this.buffer.indexOf("\n")
        }
    }

    /**
     * Writes raw data to the controller
     */
    async write(data: string): Promise<void> {
        // Wait for other commands to finish
        while (this.commands.length > 0) {
            await sleep(100)
        }

        await this.wsAdapter.write(data)
        await sleep(100)
    }

    /**
     * Sends a character that FluidNC handles at once (Hold, Soft Reset, ...), past the page's queue of HTTP requests.
     * As text, so from 0x80 on in two bytes: FluidNC decodes UTF-8. False: there is no connection, nothing was sent
     */
    sendRealtime(character: string): boolean {
        if (this.status !== ControllerStatus.CONNECTED || this.isLost() || !this.wsAdapter.isOpen()) return false
        this.wsAdapter.write(character).catch(console.error)
        return true
    }

    /**
     * Sends a command and waits for response. Throws without a connection: an empty response would look like an answer
     */
    async send<T extends Command>(command: T, timeoutMs: number = 0): Promise<T> {
        if (!this.wsAdapter.isOpen()) throw new Error("Connection lost")

        if (command.debugSend) {
            console.log(`sending ${command.getCommand()}`)
        }

        // Wait for other commands to finish
        while (this.commands.length > 0) {
            await sleep(100)
        }

        this.commands.push(command)
        const result = new Promise<T>((resolve, reject) => {
            let timer: number | undefined
            this.giveUpCommand.set(command, (reason) => {
                clearTimeout(timer)
                reject(reason)
            })
            if (timeoutMs > 0) {
                timer = setTimeout(() => {
                    this._removeCommand(command)
                    reject("Command timed out")
                }, timeoutMs)
            }
            ;(command as Command).onDone = async () => {
                if (timer) {
                    clearTimeout(timer)
                }
                resolve(command)
            }
        })

        this.buffer = ""
        try {
            await this.wsAdapter.write(`${command.getCommand()}\n`)
            return await result
        } finally {
            this.giveUpCommand.delete(command)
            this._removeCommand(command)
        }
    }

    private _removeCommand(command: Command): void {
        this.commands = this.commands.filter((c) => c !== command)
    }

    /**
     * Sets the session ID (typically from CURRENTID message)
     */
    setSessionId(sessionId: string): void {
        this.sessionId = sessionId
    }

    /**
     * Gets the current session ID
     */
    getSessionId(): string | undefined {
        return this.sessionId
    }

    /**
     * An upload, or a request to list or change files, is on its way: the machine may take longer to answer
     */
    setFileRequest(isFileRequest: boolean): void {
        this.isFileRequest = isFileRequest
        this.unansweredPings = 0
    }

    /**
     * Configures ping settings
     */
    setPingConfig(options: { delayMs?: number }): void {
        if (options.delayMs !== undefined) {
            this.pingDelayMs = options.delayMs
        }
    }

    /**
     * Starts the ping mechanism (automatic after connect)
     */
    private _startPing(): void {
        if (this.pingIntervalId) {
            return // Already running
        }

        const sendPing = () => {
            if (this.isManualDisconnect) {
                return
            }

            const maxUnanswered = this.isFileRequest ? this.maxUnansweredPingsInFileRequest : this.maxUnansweredPings
            if (this.hasPingAnswer && this.unansweredPings >= maxUnanswered) {
                this.reportLost()
                return
            }

            if (this.wsAdapter.isOpen()) {
                this.unansweredPings++
                this.wsAdapter.write(`PING:${this.sessionId || "none"}`).catch((error) => {
                    console.error("Failed to send ping:", error)
                })
                // the page's own polling waits until the loss is over, and that takes a report
                if (this.reconnectAttempts > 0) this.wsAdapter.write("?").catch(console.error)
            }

            // Schedule next ping
            this.pingIntervalId = setTimeout(sendPing, this.pingDelayMs)
        }

        // Send first ping immediately, then schedule the rest
        sendPing()
    }

    /**
     * Stops the ping mechanism
     */
    private _stopPing(): void {
        if (this.pingIntervalId) {
            clearTimeout(this.pingIntervalId)
            this.pingIntervalId = undefined
        }
    }

    /**
     * Handles PING response messages
     * Format: PING:timeRemaining:maxTime
     */
    private _handlePingResponse(parts: string[]): void {
        if (parts.length < 3) {
            return
        }

        this.hasPingAnswer = true
        // length checked above
        const [, remaining = "", max = ""] = parts
        const timeRemaining = parseInt(remaining, 10)
        const maxTime = parseInt(max, 10)

        // Notify listeners
        this.pingListeners.forEach((listener) => {
            try {
                listener(timeRemaining, maxTime)
            } catch (error) {
                console.error("Error in ping listener:", error)
            }
        })

        // Check for session timeout
        if (timeRemaining <= 0) {
            console.warn("Session timeout detected (timeRemaining <= 0)")
            if (this.sessionTimeoutListener) {
                this.sessionTimeoutListener()
            }
            this.disconnect("sessiontimeout", true)
        }
    }

    /**
     * Adds a listener for ping responses
     * Called when PING response is received from controller
     */
    addPingListener(listener: (timeRemaining: number, maxTime: number) => void): () => void {
        this.pingListeners.push(listener)

        // Return unregister function
        return () => {
            this.pingListeners = this.pingListeners.filter((l) => l !== listener)
        }
    }

    /**
     * Sets a callback for session timeout
     */
    setSessionTimeoutListener(callback: (() => void) | undefined): void {
        this.sessionTimeoutListener = callback
    }

    /**
     * Sets a callback for when ERROR messages are received from the controller
     * Allows app to handle errors (e.g., abort HTTP requests)
     */
    setErrorHandler(callback: ((errorCode: string, errorMessage: string) => void) | undefined): void {
        this.errorHandler = callback
    }

    /**
     * Adds a status listener
     */
    addListener(listener: ControllerStatusListener): void {
        this.statusListeners.push(listener)
    }

    /**
     * Removes a status listener
     */
    removeListener(listener: ControllerStatusListener): void {
        this.statusListeners = this.statusListeners.filter((l) => l !== listener)
    }

    /**
     * Sets the status and notifies all listeners
     */
    set status(status: ControllerStatus) {
        this._status = status
        this.statusListeners.forEach((l) => l(status))
    }

    /**
     * Gets the current status
     */
    get status(): ControllerStatus {
        return this._status
    }

    /**
     * Handles binary data (terminal/stream data from ArrayBuffer)
     */
    private _handleBinaryData = (data: ArrayBuffer): void => {
        this.noteAnswer()
        try {
            const decodedString = new TextDecoder("utf-8").decode(data)
            // Route binary data to listeners as stream type
            if (this._notifyDataListeners("stream", decodedString)) this._noteStatusReport()
            this.onData(decodedString)
        } catch (error) {
            console.error("Error decoding binary data:", error)
        }
    }

    /**
     * Adds a listener for core data routing
     * Called for non-command messages that should be processed by the UI
     */
    addDataListener(listener: DataListener): () => void {
        this.dataListeners.push(listener)
        // Return unregister function
        return () => {
            this.dataListeners = this.dataListeners.filter((l) => l !== listener)
        }
    }

    /**
     * Notifies all data listeners. True if one of them took over a complete status report
     */
    private _notifyDataListeners(type: string, data: string): boolean {
        let hasReport = false
        this.dataListeners.forEach((listener) => {
            try {
                if (listener(type, data)) hasReport = true
            } catch (error) {
                console.error("Error in data listener:", error)
            }
        })
        return hasReport
    }

    /**
     * Sets the connection state listener for UI updates
     */
    setConnectionStateListener(listener: ((state: ConnectionState) => void) | undefined): void {
        this.connectionStateListener = listener
    }

    /**
     * Updates connection state and notifies UI
     */
    private _updateConnectionState(state: ConnectionState): void {
        if (this.connectionStateListener) {
            try {
                this.connectionStateListener(state)
            } catch (error) {
                console.error("Error in connection state listener:", error)
            }
        }
    }

    /**
     * Gets the native WebSocket for advanced usage or fallback scenarios
     */
    getNativeWebSocket(): WebSocket {
        return this.wsAdapter.getNativeWebSocket()
    }
}
