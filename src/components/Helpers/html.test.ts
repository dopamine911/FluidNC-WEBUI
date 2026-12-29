import { afterEach, expect, test, vi } from "vite-plus/test"
import { isFromExtension } from "./html"

const page = "http://192.168.0.10"
const extension = {} as Window
const otherWindow = {} as Window

const isObeyed = (source: Window | null, origin = page): boolean => {
    vi.stubGlobal("window", { location: { origin: page } })
    vi.stubGlobal("document", {
        querySelectorAll: (selector: string) =>
            selector == "iframe.extensionContainer" ? [{ contentWindow: null }, { contentWindow: extension }] : [],
    })
    return isFromExtension({ source, origin })
}

afterEach(() => vi.unstubAllGlobals())

test("messages of an extension are obeyed", () => {
    expect(isObeyed(extension)).toBe(true)
})

test("messages of any other window are not: a web page shown as extra content, or one that opened this page", () => {
    expect(isObeyed(otherWindow, "https://example.com")).toBe(false)
    expect(isObeyed(otherWindow)).toBe(false)
    expect(isObeyed(null)).toBe(false)
})

test("nor when the frame of an extension has gone on to a page from elsewhere", () => {
    expect(isObeyed(extension, "https://example.com")).toBe(false)
})
