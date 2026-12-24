/**
 * WebSocket adapter that provides a SerialPort-like interface
 * for use with WebSocketService
 */

export type DataListener = (data: string) => void
export type BinaryDataListener = (data: ArrayBuffer) => void

export class WebSocketAdapter {
    private ws: WebSocket
    private dataListeners: DataListener[] = []
    private binaryDataListeners: BinaryDataListener[] = []

    constructor(private readonly url: string) {
        this.ws = this.createSocket()
    }

    private createSocket(): WebSocket {
        const ws = new WebSocket(this.url, "webui-v3")
        ws.binaryType = "arraybuffer"
        ws.onopen = () => console.log("WebSocket connected")

        ws.onmessage = (event) => {
            // Handle binary data
            if (event.data instanceof ArrayBuffer) {
                this.notifyBinaryListeners(event.data)
            } else {
                // Handle text data
                const data = event.data as string
                this.notifyListeners(data)
            }
        }

        // "close" always follows, and that is what counts as a failure
        ws.onerror = (error) => console.error("WebSocket error:", error)

        ws.onclose = () => console.log("WebSocket disconnected")
        return ws
    }

    isOpen(): boolean {
        return this.ws.readyState === WebSocket.OPEN
    }

    /**
     * Waits for the connection. A browser's socket cannot be opened again: a closed one is replaced by a new one.
     * Without a network the browser itself would wait for up to minutes, hence the limit
     */
    async open(timeoutMs: number = 8000): Promise<void> {
        if (this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING)
            this.ws = this.createSocket()
        const ws = this.ws
        if (ws.readyState === WebSocket.OPEN) return
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
                this.drop()
                reject(new Error("WebSocket connection timeout"))
            }, timeoutMs)
            ws.addEventListener("open", () => {
                clearTimeout(timer)
                resolve()
            })
            ws.addEventListener("close", () => {
                clearTimeout(timer)
                reject(new Error("WebSocket failed to connect"))
            })
        })
    }

    /**
     * Gives up a connection that no longer answers, without waiting for the other side to close it. What still
     * arrives on it is ignored
     */
    drop(): void {
        this.ws.onmessage = null
        this.ws.onerror = null
        this.ws.close()
    }

    /**
     * Closes the WebSocket connection
     */
    async close(): Promise<void> {
        return new Promise((resolve) => {
            if (this.isOpen()) {
                const onClose = () => {
                    this.ws.removeEventListener("close", onClose)
                    resolve()
                }
                this.ws.addEventListener("close", onClose)
                this.ws.close()
            } else {
                resolve()
            }
        })
    }

    /**
     * Writes data to the WebSocket
     */
    async write(data: string): Promise<void> {
        if (!this.isOpen()) {
            throw new Error("WebSocket is not connected")
        }

        this.ws.send(data)
        return Promise.resolve()
    }

    /**
     * Adds a data listener
     */
    addReader(listener: DataListener): () => void {
        this.dataListeners.push(listener)

        // Return unregister function
        return () => {
            this.dataListeners = this.dataListeners.filter((l) => l !== listener)
        }
    }

    /**
     * Removes a specific reader
     */
    removeReader(listener: DataListener): void {
        this.dataListeners = this.dataListeners.filter((l) => l !== listener)
    }

    /**
     * Adds a binary data listener (for terminal/stream data)
     */
    addBinaryReader(listener: BinaryDataListener): () => void {
        this.binaryDataListeners.push(listener)

        // Return unregister function
        return () => {
            this.binaryDataListeners = this.binaryDataListeners.filter((l) => l !== listener)
        }
    }

    /**
     * Removes a specific binary reader
     */
    removeBinaryReader(listener: BinaryDataListener): void {
        this.binaryDataListeners = this.binaryDataListeners.filter((l) => l !== listener)
    }

    /**
     * Notifies all listeners of incoming data
     */
    private notifyListeners(data: string): void {
        this.dataListeners.forEach((listener) => {
            try {
                listener(data)
            } catch (error) {
                console.error("Error in data listener:", error)
            }
        })
    }

    /**
     * Notifies all binary data listeners
     */
    private notifyBinaryListeners(data: ArrayBuffer): void {
        this.binaryDataListeners.forEach((listener) => {
            try {
                listener(data)
            } catch (error) {
                console.error("Error in binary data listener:", error)
            }
        })
    }

    /**
     * Gets the native WebSocket (for advanced usage)
     */
    getNativeWebSocket(): WebSocket {
        return this.ws
    }
}
