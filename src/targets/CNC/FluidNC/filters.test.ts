import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"
import { useSettingsContextFn } from "../../../contexts"

// The real contexts module pulls in the whole app (and `window`); the parser only needs getValue.
vi.mock("../../../contexts", () => ({ useSettingsContextFn: {} }))
import {
    getAlarm,
    getError,
    getGcodeParameter,
    getMessage,
    getOptions,
    getSensor,
    getStates,
    getStatus,
    getVersion,
    isAlarm,
    isError,
    isFullReport,
    isGcodeParameter,
    isMessage,
    isReset,
    isStatus,
} from "./filters"

// The axis letters come from the board's [ESP800] answer at runtime.
let axisLetters: string | undefined
beforeEach(() => {
    axisLetters = undefined
    useSettingsContextFn.getValue = (key: string) => (key === "Axisletters" ? axisLetters : undefined)
})
afterEach(() => {
    // getStatus keeps the last work offset between calls, as the board only sends WCO now and then
    getStatus("<Idle|MPos:0.000,0.000,0.000|WCO:0.000,0.000,0.000>")
})

describe("isFullReport", () => {
    it("takes a whole report only", () => {
        expect(isFullReport("<Idle|MPos:1.000,2.000,3.000|FS:0,0>")).toBe(true)
        expect(isFullReport("<Hold:0|WPos:1.000,2.000,3.000|FS:0,0>")).toBe(true)
        // the end of a line, and two lines run together
        expect(isFullReport("2.000,3.000|FS:0,0>")).toBe(false)
        expect(isFullReport("<Idle|MPos:19.000,0.0<Run|MPos:25.000,0.000,0.000|FS:500,0>")).toBe(false)
        // without a position
        expect(isFullReport("<Run|FS:500,0>")).toBe(false)
    })
})

describe("getStatus", () => {
    // Real report from FluidNC v4.1.1 with this machine's config
    const idle = "<Idle|MPos:100.000,50.000,-20.000|FS:0,0|WCO:0.000,0.000,0.000|Ov:100,100,100>"

    it("reads state, machine position, feed/speed and overrides", () => {
        expect(isStatus(idle)).toBe(true)
        const s = getStatus(idle)
        expect(s.status).toEqual({ state: "Idle", code: "" })
        expect(s.positions).toMatchObject({ x: "100.000", y: "50.000", z: "-20.000" })
        expect(s.f.value).toBe("0")
        expect(s.rpm.value).toBe("0")
        expect(s.ov).toEqual({ feed: "100", rapid: "100", spindle: "100" })
    })

    it("derives work position from MPos minus the work offset", () => {
        const s = getStatus("<Idle|MPos:100.000,50.000,-20.000|FS:0,0|WCO:10.000,5.000,-1.500>")
        expect(s.positions).toMatchObject({ wx: "90.000", wy: "45.000", wz: "-18.500" })
    })

    it("keeps the last work offset for reports that do not repeat it", () => {
        getStatus("<Idle|MPos:0.000,0.000,0.000|FS:0,0|WCO:10.000,5.000,0.000>")
        const s = getStatus("<Jog|MPos:12.500,5.000,0.000|FS:1000,0>")
        expect(s.status.state).toBe("Jog")
        expect(s.positions).toMatchObject({ x: "12.500", wx: "2.500", wy: "0.000" })
    })

    it("derives machine position from WPos plus the work offset", () => {
        const s = getStatus("<Idle|WPos:1.000,2.000,3.000|WCO:10.000,20.000,30.000>")
        expect(s.positions).toMatchObject({ wx: "1.000", x: "11.000", y: "22.000", z: "33.000" })
    })

    it("splits the sub-state code from the state", () => {
        expect(getStatus("<Hold:0|MPos:0.000,0.000,0.000|FS:0,0>").status).toEqual({ state: "Hold", code: "0" })
    })

    it("reads SD job progress, active pins and spindle accessory flags", () => {
        const s = getStatus("<Run|MPos:0.000,0.000,1.000|SD:0.2,pcb_zebra.gcode|FS:800,12000|Pn:XZP|A:SF>")
        expect(s.sd).toEqual({ status: "processing", processed: "0.2", type: "SD", name: "pcb_zebra.gcode" })
        expect(getStatus("<Run|MPos:0.000|FS:0,0|SD:45.10,/sd/a, b.nc>").sd.name).toBe("/sd/a, b.nc")
        // a file that was just opened; without any field there is none
        expect(getStatus("<Run|MPos:0.000|FS:0,0|>").sd).toEqual({ status: "starting", type: "SD" })
        expect(getStatus("<Run|MPos:0.000|FS:0,0>").sd).toEqual({})
        expect(getStatus("<Run|MPos:0.000|FS:0,0|SD: a, b.nc: Sent>").sd).toEqual({
            type: "SD",
            sent: true,
            name: "a, b.nc",
        })
        expect(s.pn).toEqual({ X: true, Z: true, P: true })
        expect(s.a).toEqual({ S: true, F: true })
        expect(s.rpm.value).toBe("12000")
        expect(s.ov).toBeNull()
    })

    it("reads positions sent without decimals", () => {
        const s = getStatus("<Idle|MPos:12,5,0|WCO:2,0,0>")
        expect(s.positions).toMatchObject({ x: "12", y: "5", z: "0", wx: "10", wy: "5" })
    })

    it("names positions after the board's axis letters", () => {
        axisLetters = "XYZA"
        const s = getStatus("<Idle|MPos:1.000,2.000,3.000,90.000|WCO:0.000,0.000,0.000,0.000>")
        expect(s.positions).toMatchObject({ a: "90.000", wa: "90.000" })
        expect(s.positions).not.toHaveProperty("b")
    })
})

describe("getStates", () => {
    it("reads the parser state line, including feed, spindle speed and tool", () => {
        const s = getStates("[GC:G0 G54 G17 G21 G90 G94 M3 M9 T0 F0 S12000]")
        expect(s).toMatchObject({
            motion_mode: { value: "G0" },
            coordinate_system_select: { value: "G54" },
            units: { value: "G21" },
            spindle_mode: { value: "M3" },
            coolant_mode: { value: "M9" },
            spindle_speed: { value: 12000 },
            feed_rate: { value: 0 },
            active_tool: { value: 0 },
        })
    })
})

describe("messages, errors and alarms", () => {
    it("reads error and alarm codes", () => {
        expect(isError("error:9")).toBe(true)
        expect(getError("error:9")).toBe(9)
        expect(isAlarm("ALARM:2")).toBe(true)
        expect(getAlarm("ALARM:2")).toBe(2)
    })

    it("treats an alarm message as a message, not an alarm code", () => {
        const line = "[MSG:INFO: ALARM: Soft Limit]"
        expect(isAlarm(line)).toBe(false)
        expect(isMessage(line)).toBe(true)
        expect(getMessage(line)).toBe("INFO: ALARM: Soft Limit")
    })
})

describe("isReset", () => {
    it("recognises FluidNC's startup greeting", () => {
        // Real line from FluidNC v4.1.1 (default $Start/Message)
        expect(isReset("Grbl 4.1 [FluidNC v4.1.1 (main-5ab6bc50) (linux-capture) '$' for help]")).toBe(true)
        expect(isReset("Grbl 4.1 [FluidNC v4.1.1 (wifi) '$' for help]")).toBe(true)
    })

    it("still recognises the classic Grbl greeting", () => {
        expect(isReset("Grbl 1.1h ['$' for help]")).toBe(true)
    })

    it("does not fire on messages that mention Grbl or help", () => {
        expect(isReset("[MSG:INFO: FluidNC v4.1.1 (main-5ab6bc50) https://github.com/bdring/FluidNC.git]")).toBe(false)
        expect(isReset("[MSG:INFO: Grbl 4.1 compatible ['$' for help]]")).toBe(false)
        expect(isReset("ok")).toBe(false)
    })
})

describe("other reports", () => {
    it("reads a probe result with its success flag", () => {
        const line = "[PRB:1.000,2.000,-3.250:1]"
        expect(isGcodeParameter(line)).toBe(true)
        expect(getGcodeParameter(line)).toEqual({ code: "PRB", data: ["1.000", "2.000", "-3.250"], success: true })
        expect(getGcodeParameter("[PRB:0.000,0.000,0.000:0]")?.success).toBe(false)
    })

    it("reads a work offset without a success flag", () => {
        expect(getGcodeParameter("[G54:10.000,5.000,0.000]")).toEqual({
            code: "G54",
            data: ["10.000", "5.000", "0.000"],
        })
    })

    it("reads the version report", () => {
        expect(getVersion("[VER:3.0 FluidNC v4.1.1:]")).toEqual({ value: "3.0 FluidNC v4.1.1", string: "" })
    })

    it("reads the build options with and without buffer sizes", () => {
        expect(getOptions("[OPT:VZ,15,128]")).toEqual({ options: ["V", "Z"], blockBufffer: "15", rxBuffer: "128" })
        expect(getOptions("[OPT:VZ]")).toEqual({ options: ["V", "Z"], blockBufffer: undefined, rxBuffer: undefined })
    })

    it("reads sensor values with units", () => {
        expect(getSensor("SENSOR:21.5[C] 40[%]")).toEqual([
            { value: "21.5", unit: "C" },
            { value: "40", unit: "%" },
        ])
    })
})
