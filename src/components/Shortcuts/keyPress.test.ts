import { describe, expect, test } from "vite-plus/test"
import { combinationOf, isBoundTo, keyAction } from "./keyPress"
import type { PressedKey, Situation } from "./keyPress"

const pressed = (key: string, more: Partial<PressedKey> = {}): PressedKey => ({
    key,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    metaKey: false,
    repeat: false,
    ...more,
})
const situation = (more: Partial<Situation> = {}): Situation => ({
    focused: "other",
    button: "ready",
    isMachineBusy: false,
    ...more,
})
const space = pressed(" ")
const controlShift = { ctrlKey: true, shiftKey: true }

describe("which key belongs to a shortcut", () => {
    test("the space bar has a name, also in settings saved with a blank", () => {
        expect(combinationOf(pressed(" ", controlShift))).toBe("Control+Shift+SPACE")
        expect(isBoundTo({ id: "btnHold", key: "Space" }, space)).toBe(true)
        expect(isBoundTo({ id: "macro", key: " " }, space)).toBe(true)
    })

    test("a modifier alone is no shortcut yet", () => {
        expect(combinationOf(pressed("Control", { ctrlKey: true }))).toBe("Control+")
    })

    test("symbols are found with the Shift they are typed with, letters and named keys are not", () => {
        const shifted = { shiftKey: true }
        expect(isBoundTo({ id: "btnShortcuts", key: "?" }, pressed("?", shifted))).toBe(true)
        expect(isBoundTo({ id: "filesLink", key: "F" }, pressed("F", shifted))).toBe(false)
        expect(isBoundTo({ id: "btnHold", key: "Space" }, pressed(" ", shifted))).toBe(false)
        expect(isBoundTo({ id: "btnResume", key: "Shift+Enter" }, pressed("Enter", shifted))).toBe(true)
    })

    test("a browser's event works too: its fields are getters of its class", () => {
        class BrowserEvent {
            get key() {
                return "?"
            }
            get shiftKey() {
                return true
            }
            get ctrlKey() {
                return false
            }
            get altKey() {
                return false
            }
            get metaKey() {
                return false
            }
            get repeat() {
                return false
            }
        }
        expect(isBoundTo({ id: "btnShortcuts", key: "?" }, new BrowserEvent())).toBe(true)
    })

    test("Ctrl+S is not S, and a shortcut without a key belongs to none", () => {
        expect(isBoundTo({ id: "settingsLink", key: "S" }, pressed("s", { ctrlKey: true }))).toBe(false)
        expect(isBoundTo({ id: "settingsLink", key: "" }, pressed("s"))).toBe(false)
    })
})

describe("what the key does", () => {
    test("in a text field only the Quick Stop made for it works, and never with a key that types something", () => {
        const typing = situation({ focused: "typing" })
        expect(keyAction("filesLink", pressed("f"), typing)).toBe("ignore")
        expect(keyAction("btnEStop", pressed("Delete"), typing)).toBe("ignore")
        expect(keyAction("btnHold", space, typing)).toBe("ignore")
        expect(keyAction("btnEStopTyping", pressed(" ", controlShift), typing)).toBe("press")
        expect(keyAction("btnEStopTyping", pressed("q"), typing)).toBe("ignore")
    })

    test("a list keeps its letters and arrows, but stopping works", () => {
        const choosing = situation({ focused: "choosing" })
        expect(keyAction("btn+X", pressed("ArrowRight"), choosing)).toBe("ignore")
        expect(keyAction("btnEStop", pressed("Delete"), choosing)).toBe("press")
        expect(keyAction("btnHold", space, choosing)).toBe("press")
    })

    test("a key that is being chosen in the settings runs nothing", () => {
        const recording = situation({ focused: "recording" })
        expect(keyAction("btnEStopTyping", pressed(" ", controlShift), recording)).toBe("ignore")
    })

    test("Space presses the focused button only while there is nothing to hold", () => {
        expect(keyAction("btnHold", space, situation({ button: "disabled" }))).toBe("ignore")
        expect(keyAction("btnHold", space, situation({ button: "disabled", isMachineBusy: true }))).toBe("swallow")
    })

    test("other keys of a disabled button do nothing: Ctrl+S must not open the browser's dialog", () => {
        const controlS = pressed("s", { ctrlKey: true })
        expect(keyAction("btnStop", controlS, situation({ button: "disabled" }))).toBe("swallow")
    })

    test("a held key holds, resumes or changes the page once, and goes on jogging", () => {
        const held = { repeat: true }
        expect(keyAction("btnResume", pressed("Enter", { shiftKey: true, ...held }), situation())).toBe("swallow")
        expect(keyAction("btn+X", pressed("ArrowRight", held), situation())).toBe("press")
    })

    test("behind a dialog nothing is pressed", () => {
        expect(keyAction("filesLink", pressed("f"), situation({ button: "blocked" }))).toBe("ignore")
    })
})
