import { describe, expect, test, vi } from "vite-plus/test"

// filters.ts pulls in the whole app (and `window`) through the contexts; the parser only needs getValue
vi.mock("../../../contexts", () => ({ useSettingsContextFn: { getValue: () => undefined } }))
import { getStatus } from "./filters"
import {
    canResume,
    commandState,
    getAccessories,
    getOperatorMessage,
    isAlarmActive,
    isAtRest,
    isKnownStill,
    isQuestion,
    keepOperatorMessage,
    liveCodes,
    quickStopCommand,
} from "./liveState"

describe("Quick Stop", () => {
    // the states one after the other, as the machine reports them
    const sentAfter = (states: string[], setting = "#SAFETYDOOR#") =>
        quickStopCommand(setting, states.reduce(isAlarmActive, false))

    test("resets in an alarm, also when a safety door or an error hides it", () => {
        expect(sentAfter(["Run", "Alarm"])).toBe("#SOFTRESET#")
        expect(sentAfter(["Run", "Alarm", "Door", "Door"])).toBe("#SOFTRESET#")
        expect(sentAfter(["Alarm", "Error"])).toBe("#SOFTRESET#")
        expect(sentAfter(["Alarm"], " #SAFETYDOOR# ")).toBe("#SOFTRESET#")
    })

    test("is a safety door everywhere else, also pressed twice and after an alarm has ended", () => {
        expect(sentAfter(["Run"])).toBe("#SAFETYDOOR#")
        expect(sentAfter(["Run", "Door"])).toBe("#SAFETYDOOR#")
        expect(sentAfter(["Alarm", "Idle", "Run", "Door"])).toBe("#SAFETYDOOR#")
    })

    test("a command the user chose is never replaced", () => {
        expect(sentAfter(["Alarm"], "!;M5")).toBe("!;M5")
    })
})

const accessories = (report: string) => getAccessories(getStatus(report))

describe("getAccessories", () => {
    test("reads spindle direction, flood and mist", () => {
        expect(accessories("<Run|MPos:0.000|FS:800,12000|Ov:100,100,100|A:SF>")).toEqual({
            spindle: "M3",
            flood: true,
            mist: false,
        })
        expect(accessories("<Run|MPos:0.000|FS:0,900|Ov:100,100,100|A:CM>")).toEqual({
            spindle: "M4",
            flood: false,
            mist: true,
        })
    })

    test("Ov without A means that everything is off", () => {
        expect(accessories("<Door:1|MPos:0.000|FS:0,0|Ov:100,100,100>")).toEqual({
            spindle: undefined,
            flood: false,
            mist: false,
        })
    })

    test("a report with neither says nothing, so the last known state stays", () => {
        expect(accessories("<Run|MPos:0.000|FS:800,12000>")).toBeUndefined()
    })
})

describe("getOperatorMessage", () => {
    test("reads both ways FluidNC writes a (MSG) comment", () => {
        expect(getOperatorMessage("INFO: MSG, Install tool #2 then resume to continue")).toBe(
            "Install tool #2 then resume to continue"
        )
        expect(getOperatorMessage("INFO: MSG,: Install tool #1")).toBe("Install tool #1")
    })

    test("FluidNC's own log lines are not for the operator", () => {
        expect(getOperatorMessage("INFO: ATC:atc_manual")).toBeUndefined()
        expect(getOperatorMessage("WARN: MSG, x")).toBeUndefined()
        expect(getOperatorMessage("INFO: MSG,  ")).toBeUndefined()
    })
})

describe("keepOperatorMessage", () => {
    const text = "Install tool #2"

    test("stays from the last moves before M0 until the machine goes on", () => {
        expect(keepOperatorMessage(text, "Run", "Run", true)).toBe(text)
        expect(keepOperatorMessage(text, "Run", "Hold", true)).toBe(text)
        expect(keepOperatorMessage(text, "Hold", "Hold", true)).toBe(text)
        expect(keepOperatorMessage(text, "Hold", "Run", true)).toBeUndefined()
    })

    test("stays while a job dwells, but not on an idle machine", () => {
        expect(keepOperatorMessage(text, "Run", "Idle", true)).toBe(text)
        expect(keepOperatorMessage(text, "Run", "Idle", false)).toBeUndefined()
    })
})

describe("commandState", () => {
    const off = { flood: false, mist: false }

    test("shows what really runs, not what was last programmed", () => {
        // an open door: the parser still says M3 M8
        expect(commandState("M3", off, ["M3", "M8"])).toBeUndefined()
        expect(commandState("M5", off, ["M3", "M8"])).toBe("rest")
        expect(commandState("M9", off, ["M3", "M8"])).toBe("rest")
    })

    test("flood and mist can both be on, and M9 is then not current", () => {
        const both = { spindle: "M4" as const, flood: true, mist: true }
        expect(["M3", "M4", "M5", "M7", "M8", "M9"].map((command) => commandState(command, both, []))).toEqual([
            undefined,
            "on",
            undefined,
            "on",
            "on",
            undefined,
        ])
    })

    test("uses the parser modes until the first report", () => {
        expect(commandState("M3", undefined, ["M3", "M9"])).toBe("on")
        expect(commandState("M9", undefined, ["M3", "M9"])).toBe("rest")
        expect(commandState("M6", undefined, ["M6"])).toBeUndefined()
    })
})

describe("liveCodes", () => {
    test("names what runs, or the codes that turned it off", () => {
        expect(liveCodes({ spindle: "M4", flood: true, mist: true })).toEqual({
            spindle_mode: ["M4"],
            coolant_mode: ["M7", "M8"],
        })
        expect(liveCodes({ flood: false, mist: false })).toEqual({ spindle_mode: ["M5"], coolant_mode: ["M9"] })
    })
})

describe("canResume", () => {
    test("a hold and a closed door can go on", () => {
        expect(canResume({ state: "Hold", code: "0" })).toBe(true)
        expect(canResume({ state: "Door", code: "0" })).toBe(true)
    })

    test("not while the door is open, stopping or already resuming", () => {
        for (const code of ["1", "2", "3"]) expect(canResume({ state: "Door", code })).toBe(false)
        expect(canResume({ state: "Run", code: "" })).toBe(false)
    })
})

describe("isKnownStill", () => {
    const idle = { isBusy: false, accessories: { flood: false, mist: false }, lastReportAt: 2000 }

    test("only when the last report shows no motion and no spindle", () => {
        expect(isKnownStill(idle)).toBe(true)
        expect(isKnownStill({ ...idle, isBusy: true })).toBe(false)
        expect(isKnownStill({ ...idle, accessories: { spindle: "M3", flood: false, mist: false } })).toBe(false)
        expect(isKnownStill({ ...idle, lastReportAt: undefined })).toBe(false)
        // no report with A: or Ov: yet
        expect(isKnownStill({ ...idle, accessories: undefined })).toBe(false)
    })

    test("not when a command was sent after that report", () => {
        expect(isKnownStill({ ...idle, lastCommandAt: 1000 })).toBe(true)
        expect(isKnownStill({ ...idle, lastCommandAt: 2500 })).toBe(false)
    })
})

test("isQuestion: polling is not taken for a command that starts something", () => {
    expect(["?", "$G", "$I", "$#"].map(isQuestion)).toEqual([true, true, true, true])
    expect(
        ["$J=G91 X10", "$H", "M3 S1000", "~", "$SD/Run=/a.nc", "[ESP700]/a.nc", "[ESP220]/a.nc"].map(isQuestion)
    ).toEqual(Array(7).fill(false))
})

test("isAtRest: only a report that shows the spindle off proves that a reset worked", () => {
    const restAfter = (report: string) => isAtRest(getStatus(report))
    expect(restAfter("<Idle|MPos:0,0,0|FS:0,0|Ov:100,100,100>")).toBe(true)
    expect(restAfter("<Alarm|MPos:0,0,0|FS:0,0|Ov:100,100,100>")).toBe(true)
    expect(restAfter("<Idle|MPos:0,0,0|FS:0,1000|Ov:100,100,100|A:S>")).toBe(false)
    expect(restAfter("<Idle|MPos:0,0,0|FS:0,1000|WCO:0,0,0>")).toBe(false)
    expect(restAfter("<Door:0|MPos:0,0,0|FS:0,0|Ov:100,100,100>")).toBe(false)
})
