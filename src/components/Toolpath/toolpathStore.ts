/*
 toolpathStore.ts - the file whose toolpath is shown, for the card and for the question before a file is run

 A file is read before its job starts: FluidNC sends no files while the machine moves. It is not read through the
 queue of the other requests (useHttpQueue): that sends one at a time, and a large file would hold up Quick Stop.
*/
import { signal } from "@preact/signals"
import { espHttpURL } from "../Helpers"
import { parseGcode } from "./parseGcode"
import type { Toolpath } from "./parseGcode"

interface ToolpathFile {
    fs: string
    // on its drive, with its folder
    path: string
    name: string
    // large: more than is read
    state: "reading" | "ready" | "failed" | "large"
    // read so far
    percent: number
    toolpath?: Toolpath
}

const maxMegabytes = 5
const maxBytes = maxMegabytes * 1024 * 1024

const toolpathFile = signal<ToolpathFile | undefined>(undefined)

let stopRequest = (): void => {}
let isFromController = false

const isShown = (fs: string, path: string): boolean => toolpathFile.value?.fs == fs && toolpathFile.value.path == path

const show = async (
    file: Pick<ToolpathFile, "fs" | "path" | "name">,
    size: number,
    load: (signal: AbortSignal, onPercent: (percent: number) => void) => Promise<Uint8Array>
): Promise<void> => {
    stopRequest()
    if (size > maxBytes) {
        toolpathFile.value = { ...file, state: "large", percent: 0 }
        return
    }
    const controller = new AbortController()
    stopRequest = () => controller.abort()
    const set = (change: Partial<ToolpathFile>): void => {
        if (!controller.signal.aborted) toolpathFile.value = { ...file, state: "reading", percent: 0, ...change }
    }
    set({})
    try {
        const bytes = await load(controller.signal, (percent) => set({ percent }))
        // Latin-1: one character per byte, so that places in the text are places in the file
        const text = new TextDecoder("latin1").decode(bytes)
        const toolpath = await parseGcode(text, () => controller.signal.aborted)
        set({ state: "ready", percent: 100, toolpath })
    } catch {
        set({ state: "failed" })
    }
}

// url: as files.command(..., "download", ...) gives it. Always read anew: the file may have been replaced from elsewhere,
// and nothing would tell, as FluidNC reports no dates and the new one can have the same size
const readToolpath = (file: Pick<ToolpathFile, "fs" | "path" | "name">, url: string, size: number): void => {
    isFromController = true
    show(file, size, async (abortSignal, onPercent) => {
        const response = await fetch(espHttpURL(url), { signal: abortSignal })
        if (!response.ok || !response.body) throw new Error(response.statusText)
        const reader = response.body.getReader()
        const parts: Uint8Array[] = []
        let count = 0
        for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            parts.push(value)
            count += value.length
            if (count > maxBytes) throw new Error("The file is larger than its size in the list")
            onPercent(Math.min(99, Math.floor((100 * count) / Math.max(size, 1))))
        }
        const bytes = new Uint8Array(count)
        let at = 0
        for (const part of parts) {
            bytes.set(part, at)
            at += part.length
        }
        return bytes
    })
}

// A file of this computer, before it is uploaded
const showLocalFile = (fs: string, path: string, file: File): void => {
    isFromController = false
    show({ fs, path, name: file.name }, file.size, async () => new Uint8Array(await file.arrayBuffer()))
}

// The rest of the file would only delay what comes now. A file of this computer delays nothing
const stopReading = (): void => {
    if (!isFromController || toolpathFile.value?.state != "reading") return
    stopRequest()
    toolpathFile.value = undefined
}

// The file was changed, renamed or deleted
const forgetToolpath = (fs: string, path: string): void => {
    if (!isShown(fs, path)) return
    stopRequest()
    toolpathFile.value = undefined
}

export { forgetToolpath, maxMegabytes, readToolpath, showLocalFile, stopReading, toolpathFile }
export type { ToolpathFile }
