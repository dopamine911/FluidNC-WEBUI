import { describe, expect, test } from "vite-plus/test"
import {
    homingAxes,
    isAlarmUnseen,
    lostAfterAlarm,
    lostAfterMessage,
    noteActiveAlarm,
    noteAlarm,
    noteConnection,
    noteMessage,
    noteState,
    notHomed,
    parseActiveAlarm,
    parseHomingAxes,
    unnamedAlarm,
} from "./homing"

const all = "xyzabcuvw"

describe("lostAfterAlarm", () => {
    test("alarms that lose the position", () => {
        for (const code of [1, 3, 6, 7, 8, 9, 13, 14, 18])
            expect(lostAfterAlarm("", code, false), String(code)).toBe(all)
    })

    test("soft limit, probe and other alarms keep what was known", () => {
        for (const code of [2, 4, 5, 11, 12, 17]) {
            expect(lostAfterAlarm("", code, true), String(code)).toBe("")
            expect(lostAfterAlarm("z", code, true), String(code)).toBe("z")
        }
    })

    test("spindle: only if it stops a move", () => {
        expect(lostAfterAlarm("", 10, true)).toBe(all)
        expect(lostAfterAlarm("y", 10, false)).toBe("y")
    })

    test("a move refused because of Y does not take X for unhomed", () => {
        const lost = lostAfterMessage("", "INFO: Unhomed axes: Y")
        expect(lostAfterAlarm(lost, 14, false)).toBe("y")
    })
})

describe("lostAfterMessage", () => {
    test("each axis ends with its own homing", () => {
        const afterZ = lostAfterMessage(all, "Homed:Z")
        expect(afterZ).toBe("xyabcuvw")
        expect(lostAfterMessage(afterZ, "Homed:XY")).toBe("abcuvw")
    })

    test("other messages change nothing, also those that a program writes", () => {
        for (const message of ["INFO: Caution: Unlocked", "INFO: MSG, Homed:X", "INFO: Homed:X", "Homed:"])
            expect(lostAfterMessage("xy", message), message).toBe("xy")
    })
})

test("parseHomingAxes: only axes that can be homed and say so", () => {
    const axis = (name: string, homing: string) =>
        `  ${name}:\n    steps_per_mm: 100\n${homing}    motor0:\n      x: 1\n`
    const homing = (cycle: number) => `    homing:\n      cycle: ${cycle}\n      mpos_mm: 0\n`
    const answer = `/axes:\n  shared: 1\n${axis("x", homing(2))}${axis("y", "")}${axis("z", homing(-1))}${axis("a", homing(0))}ok\n`
    expect(parseHomingAxes(answer)).toBe("xa")
    expect(parseHomingAxes(`/axes:\n${axis("x", "")}`)).toBe("")
    expect(parseHomingAxes("error:8")).toBeUndefined()
})

test("parseActiveAlarm: the active one, not the list that follows", () => {
    expect(parseActiveAlarm("Active alarm: 14 (Unhomed)\n0: None\n1: Hard Limit\n")).toBe(14)
    // in an alarm that needs a reset FluidNC only sends the list
    expect(parseActiveAlarm("0: None\n1: Hard Limit\n")).toBe(unnamedAlarm)
    expect(parseActiveAlarm("Configuration alarm is active. Check.\n0: None\n1: Hard Limit\n")).toBeUndefined()
    expect(parseActiveAlarm("error:8")).toBeUndefined()
})

describe("notHomed", () => {
    test("again after all axes of the machine were homed", () => {
        homingAxes.value = "xyz"
        noteAlarm(9, true)
        expect(notHomed.value).toEqual(["x", "y", "z"])
        noteMessage("Homed:Z")
        noteMessage("Homed:XY")
        expect(notHomed.value).toEqual([])
        noteAlarm(14, false)
        expect(notHomed.value).toEqual(["x", "y", "z"])
    })

    const unhomed = "Active alarm: 14 (Unhomed)\n"
    const homeAll = () => noteMessage("Homed:XYZ")
    // the page connects, and the first report says that there is an alarm
    const connectInAlarm = () => {
        noteConnection()
        noteState("Alarm")
    }

    test("connected during the alarm of a start: what was homed before does not count", () => {
        homingAxes.value = "xyz"
        homeAll()
        // seen by the page, and then the board restarts
        noteAlarm(5, false)
        noteState("Alarm")
        expect(notHomed.value).toEqual([])
        connectInAlarm()
        noteActiveAlarm(unhomed)
        expect(notHomed.value).toEqual(["x", "y", "z"])
    })

    test("connected during another alarm: what is known stays", () => {
        homingAxes.value = "xyz"
        noteAlarm(1, true)
        noteMessage("Homed:X")
        connectInAlarm()
        noteActiveAlarm("Active alarm: 5 (Probe Fail Contact)\n")
        expect(notHomed.value).toEqual(["y", "z"])
    })

    test("homing one axis does not make it unhomed again, though FluidNC goes back to alarm 14", () => {
        homingAxes.value = "xyz"
        connectInAlarm()
        expect(isAlarmUnseen.value).toBe(true)
        noteActiveAlarm(unhomed)
        noteState("Home")
        noteMessage("Homed:Z")
        noteState("Alarm")
        expect(isAlarmUnseen.value).toBe(false)
        noteActiveAlarm(unhomed)
        expect(notHomed.value).toEqual(["x", "y"])
    })

    test("asks once, and not for an alarm that it was told", () => {
        connectInAlarm()
        noteActiveAlarm(unhomed)
        expect(isAlarmUnseen.value).toBe(false)
        connectInAlarm()
        noteAlarm(9, true)
        expect(isAlarmUnseen.value).toBe(false)
        noteConnection()
        noteAlarm(9, true)
        noteState("Alarm")
        expect(isAlarmUnseen.value).toBe(false)
    })

    test("an answer that comes when the alarm is over is too late", () => {
        homingAxes.value = "xyz"
        homeAll()
        connectInAlarm()
        noteState("Idle")
        noteActiveAlarm(unhomed)
        expect(notHomed.value).toEqual([])
    })

    test("a machine without homing gets no warning, one that is not known does", () => {
        homingAxes.value = undefined
        noteAlarm(1, true)
        expect(notHomed.value).toContain("x")
        homingAxes.value = ""
        expect(notHomed.value).toEqual([])
    })
})
