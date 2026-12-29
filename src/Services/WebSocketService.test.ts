import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test"
import { Command } from "./Commands/Command"
import { WebSocketAdapter } from "./WebSocketAdapter"
import { WebSocketService } from "./WebSocketService"

// A browser's WebSocket as far as the adapter uses it: it opens or fails when the test says so, and never reopens
class FakeSocket extends EventTarget {
    static readonly OPEN = 1
    static readonly CLOSING = 2
    static readonly CLOSED = 3
    static all: FakeSocket[] = []
    static last = (): FakeSocket => FakeSocket.all[FakeSocket.all.length - 1]!
    readyState = 0
    binaryType = ""
    sent: string[] = []
    onopen: (() => void) | null = null
    onmessage: ((event: { data: string | ArrayBuffer }) => void) | null = null
    onerror: (() => void) | null = null
    onclose: (() => void) | null = null
    constructor() {
        super()
        FakeSocket.all.push(this)
    }
    accept() {
        this.readyState = FakeSocket.OPEN
        this.dispatchEvent(new Event("open"))
    }
    // what a browser does when nobody listens at the address
    refuse() {
        this.onerror?.()
        this.close()
    }
    close() {
        if (this.readyState == FakeSocket.CLOSED) return
        this.readyState = FakeSocket.CLOSED
        this.dispatchEvent(new Event("close"))
    }
    send(text: string) {
        this.sent.push(text)
    }
    receive(data: string) {
        this.onmessage?.({ data })
    }
    // FluidNC sends what a serial port would show, status reports among it, as binary frames
    receiveBinary(data: string) {
        this.onmessage?.({ data: new TextEncoder().encode(data).buffer })
    }
}

type State = { connected: boolean; page: string; attempt?: number }

const start = () => {
    const states: State[] = []
    const toasts: unknown[] = []
    const abortRequests = vi.fn()
    const service = new WebSocketService(new WebSocketAdapter("ws://machine"))
    service.setConnectionStateListener((state) => states.push(state))
    service.setServiceContext({ dialogs: { setShowKeepConnected: () => {} }, abortRequests })
    service.setNotificationHandler({ addToast: (toast) => toasts.push(toast), clearModals: () => {} })
    // stands for the page's parser
    service.addDataListener((type, data) => type == "stream" && data.endsWith(">\n"))
    return { service, states, toasts, abortRequests, last: () => states[states.length - 1] }
}
const connected = async () => {
    const page = start()
    const done = page.service.connect()
    FakeSocket.last().accept()
    await done
    return page
}
const seconds = (count: number) => vi.advanceTimersByTimeAsync(count * 1000)

beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal("WebSocket", FakeSocket)
    vi.spyOn(console, "log").mockImplementation(() => {})
    vi.spyOn(console, "error").mockImplementation(() => {})
    FakeSocket.all = []
})

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
})

describe("characters that FluidNC handles at once", () => {
    test("go out while a command still waits for its answer", async () => {
        const { service } = await connected()
        void service.send(new Command("$$"))
        expect(service.sendRealtime("!")).toBe(true)
        expect(FakeSocket.last().sent.at(-1)).toBe("!")
    })

    test("are not sent while the connection is lost, nor when it is open again but unproven", async () => {
        const { service } = await connected()
        FakeSocket.last().close()
        expect(service.sendRealtime("\x18")).toBe(false)
        await seconds(2)
        FakeSocket.last().accept()
        await seconds(0)
        expect(service.sendRealtime("\x18")).toBe(false)
        expect(FakeSocket.last().sent).not.toContain("\x18")
    })
})

describe("a lost connection", () => {
    test("a closed socket is reported at once and replaced by a new one", async () => {
        const { service, last } = await connected()
        FakeSocket.last().close()
        expect(last()).toEqual({ connected: false, page: "connectionlost", attempt: 1 })
        expect(service.isLost()).toBe(true)

        await seconds(2)
        expect(FakeSocket.all).toHaveLength(2)
        FakeSocket.last().accept()
        await seconds(0)
        FakeSocket.last().receive("CURRENTID:2")
        FakeSocket.last().receive("PING:60000:60000")
        // the page would show the state from before the loss, with Jog and Home enabled
        expect(service.isLost()).toBe(true)
        expect(FakeSocket.last().sent).toContain("?")
        FakeSocket.last().receiveBinary("[MSG:INFO: not a report]\n")
        expect(service.isLost()).toBe(true)
        FakeSocket.last().receiveBinary("<Run|MPos:1.000,0.000,0.000|FS:500,0>\n")
        expect(last()).toMatchObject({ connected: true })
        expect(service.isLost()).toBe(false)
    })

    test("goes on trying, one attempt at a time, for as long as it takes", async () => {
        const { last } = await connected()
        FakeSocket.last().close()
        for (let attempt = 1; attempt <= 30; attempt++) {
            expect(last()).toMatchObject({ connected: false, attempt })
            await seconds(5)
            expect(FakeSocket.all).toHaveLength(attempt + 1)
            FakeSocket.last().refuse()
            await seconds(0)
        }
    })

    test("a server that accepts and hangs up at once does not count as a machine that is back", async () => {
        const { service, states, toasts, last } = await connected()
        FakeSocket.last().receive("CURRENTID:1")
        FakeSocket.last().close()
        const loss = states.length
        for (let attempt = 1; attempt <= 4; attempt++) {
            expect(last()).toMatchObject({ connected: false, attempt })
            await seconds(2)
            FakeSocket.last().accept()
            await seconds(0)
            expect(service.isLost()).toBe(true)
            FakeSocket.last().close()
        }
        expect(states.slice(loss).filter((state) => state.connected)).toEqual([])
        expect(toasts).toHaveLength(1)

        await seconds(2)
        FakeSocket.last().accept()
        await seconds(0)
        FakeSocket.last().receiveBinary("<Idle|MPos:0.000,0.000,0.000|FS:0,0>\n")
        FakeSocket.last().close()
        expect(last()).toMatchObject({ connected: false, attempt: 1 })
        expect(toasts).toHaveLength(2)
    })

    test("an attempt that gets no answer at all is given up", async () => {
        const { last } = await connected()
        FakeSocket.last().close()
        await seconds(2)
        await seconds(8)
        expect(last()).toMatchObject({ connected: false, attempt: 2 })
    })

    test("the start of a line cut off by the loss is not put in front of the next line", async () => {
        const { service } = await connected()
        const lines: string[] = []
        service.addDataListener((_type, line) => {
            lines.push(line)
            return false
        })
        FakeSocket.last().receive("<Run|MPos:1.0")
        FakeSocket.last().close()
        await seconds(2)
        FakeSocket.last().accept()
        await seconds(0)
        FakeSocket.last().receive("<Idle>\n")
        expect(lines).toEqual(["<Idle>"])
    })

    test("the page drops its own start of a line before anything arrives on the new socket", async () => {
        const { service } = await connected()
        const calls: string[] = []
        service.setServiceContext({
            dialogs: { setShowKeepConnected: () => {} },
            dropPartialLine: () => calls.push("drop"),
        })
        service.addDataListener((_type, data) => {
            calls.push(data)
            return false
        })
        FakeSocket.last().receiveBinary("<Idle|MPos:19.0")
        FakeSocket.last().close()
        await seconds(2)
        FakeSocket.last().accept()
        await seconds(0)
        FakeSocket.last().receiveBinary("<Run|MPos:25.000,0.000,0.000|FS:500,0>")
        expect(calls).toEqual(["<Idle|MPos:19.0", "drop", "<Run|MPos:25.000,0.000,0.000|FS:500,0>"])
    })

    test("a command that waits for its answer ends, and the next one is not held up by it", async () => {
        const { service } = await connected()
        const waiting = service.send(new Command("$Settings/List"))
        const ended = expect(waiting).rejects.toThrow("Connection lost")
        FakeSocket.last().close()
        await ended

        await seconds(2)
        FakeSocket.last().accept()
        await seconds(0)
        const next = service.send(new Command("$Hostname=x"))
        await seconds(0)
        FakeSocket.last().receive("ok\n")
        expect((await next).response).toEqual(["ok"])
    })

    test("a command sent without a connection fails, instead of looking like one without an answer", async () => {
        const { service } = await connected()
        FakeSocket.last().close()
        await expect(service.send(new Command("$Hostname=x"))).rejects.toThrow("Connection lost")
        expect(FakeSocket.last().sent).not.toContain("$Hostname=x\n")
    })

    test("queued commands are dropped, so none of them runs later", async () => {
        const { abortRequests } = await connected()
        expect(abortRequests).not.toHaveBeenCalled()
        FakeSocket.last().close()
        expect(abortRequests).toHaveBeenCalledTimes(1)
    })

    test("whoever sent a dropped command finds the connection lost, so nothing is sent again", async () => {
        const { service, abortRequests } = await connected()
        const wasLost: boolean[] = []
        abortRequests.mockImplementation(() => wasLost.push(service.isLost()))
        FakeSocket.last().close()
        expect(wasLost).toEqual([true])
    })
})

describe("pings", () => {
    test("a machine that stops answering is lost after three pings, although the socket stays open", async () => {
        const { last } = await connected()
        FakeSocket.last().receive("PING:60000:60000")
        await seconds(6)
        expect(last()).toMatchObject({ connected: true })
        await seconds(6)
        expect(last()).toMatchObject({ connected: false, page: "connectionlost" })
    })

    test("any message on the socket counts as an answer", async () => {
        const { last } = await connected()
        FakeSocket.last().receive("PING:60000:60000")
        for (let i = 0; i < 10; i++) {
            await seconds(5)
            FakeSocket.last().receive("NOTIFICATION:x")
        }
        expect(last()).toMatchObject({ connected: true })
    })

    test("firmware that never answers pings is not taken for lost", async () => {
        const { last } = await connected()
        await seconds(60)
        expect(FakeSocket.last().sent.length).toBeGreaterThan(10)
        expect(last()).toMatchObject({ connected: true })
    })
})

describe("an upload", () => {
    test("gets more time, since writing to flash delays the answers", async () => {
        const { service, last } = await connected()
        FakeSocket.last().receive("PING:60000:60000")
        service.setFileRequest(true)
        await seconds(25)
        expect(last()).toMatchObject({ connected: true })
        await seconds(10)
        expect(last()).toMatchObject({ connected: false, page: "connectionlost" })
    })

    test("a machine that stops answering after the upload is noticed as quickly as before", async () => {
        const { service, last } = await connected()
        FakeSocket.last().receive("PING:60000:60000")
        service.setFileRequest(true)
        await seconds(20)
        service.setFileRequest(false)
        await seconds(5)
        expect(last()).toMatchObject({ connected: true })
        await seconds(7)
        expect(last()).toMatchObject({ connected: false })
    })
})

describe("two tabs of one browser", () => {
    // like FluidNC: the newest socket of a session closes the older one, without saying why
    test("the older one stays disconnected instead of taking the connection back", async () => {
        const older = await connected()
        const olderSocket = FakeSocket.last()
        const newer = start()
        newer.service.setServiceContext({
            dialogs: { setShowKeepConnected: () => {} },
            announceTakeover: () => older.service.disconnect("already connected"),
        })
        const done = newer.service.connect()
        FakeSocket.last().accept()
        olderSocket.close()
        await done
        await seconds(60)
        expect(older.last()).toEqual({ connected: false, page: "already connected" })
        expect(newer.last()).toMatchObject({ connected: true })
        expect(FakeSocket.all).toHaveLength(2)
    })
})

describe("disconnect", () => {
    test("stays disconnected: another page took over, or the user logged out", async () => {
        const { service, last } = await connected()
        await service.disconnect("already connected")
        await seconds(60)
        expect(last()).toEqual({ connected: false, page: "already connected" })
        expect(FakeSocket.all).toHaveLength(1)
    })
})
