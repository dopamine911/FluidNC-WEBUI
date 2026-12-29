import { describe, expect, test } from "vite-plus/test"
import common from "../translations/en.json"
import own from "./translations/en.json"
import { alarmStep } from "./alarms"
import { unnamedAlarm } from "./homing"

const texts: Record<string, string> = { ...common, ...own }
const codes = Array.from({ length: 18 }, (_, i) => i + 1)
const homed = { canHome: true, isNotHomed: false, isSpindleOn: false }
const lost = { ...homed, isNotHomed: true }
const withoutHoming = { ...homed, canHome: false }
const actionOf = (code: number, facts: typeof homed) => alarmStep({ code, ...facts }).action
const codesFor = (action: string, facts: typeof homed) => codes.filter((code) => actionOf(code, facts) == action)

describe("alarmStep", () => {
    // as measured: Unlock does nothing in these, and a reset nothing in the others
    const needReset = [1, 2, 13, 16]

    test("Soft Reset exactly where Unlock does nothing", () => {
        for (const facts of [homed, lost, withoutHoming]) expect(codesFor("reset", facts)).toEqual(needReset)
    })

    test("Home when the position is lost, but not where homing would refuse again", () => {
        const others = codes.filter((code) => ![...needReset, 12].includes(code))
        expect(codesFor("home", lost)).toEqual(others)
        expect(codesFor("home", homed)).toEqual([3, 6, 7, 8, 9, 18])
    })

    test("no Home on a machine without homing", () => {
        expect(codesFor("home", withoutHoming)).toEqual([])
        expect(alarmStep({ code: 1, ...withoutHoming }).texts).toContain("S484")
        expect(alarmStep({ code: 3, ...withoutHoming }).texts).toContain("S487")
    })

    test("a spindle that is still on is stopped first", () => {
        for (const code of [0, unnamedAlarm, ...codes])
            expect(actionOf(code, { ...lost, isSpindleOn: true })).toBe("reset")
    })

    test("the reset that stops the spindle does not make the text longer", () => {
        const length = (keys: string[]) => keys.map((key) => texts[key]).join(" ").length
        for (const code of codes.filter((known) => !needReset.includes(known)))
            for (const facts of [homed, lost, withoutHoming])
                expect(
                    length(alarmStep({ code, ...facts, isSpindleOn: true }).texts),
                    String(code)
                ).toBeGreaterThanOrEqual(length(alarmStep({ code, ...facts }).texts))
    })

    test("a soft limit keeps the position, an alarm without a name promises nothing", () => {
        expect(alarmStep({ code: 2, ...homed }).texts).toContain("S482")
        expect(alarmStep({ code: 2, ...lost }).texts).toContain("S483")
        expect(alarmStep({ code: unnamedAlarm, ...homed })).toEqual({ action: "reset", texts: ["S488"] })
    })

    test("not known yet: as before, without advice", () => {
        expect(alarmStep({ code: 0, ...homed })).toEqual({ action: "unlock", texts: [] })
    })

    test("every alarm has its text and says what to do, in words", () => {
        for (const code of codes) {
            expect(texts[`ALARM:${code}`], `ALARM:${code}`).toBeTruthy()
            for (const facts of [homed, lost, withoutHoming]) {
                const keys = alarmStep({ code, ...facts }).texts
                expect(keys.length, String(code)).toBeGreaterThan(0)
                for (const key of keys) expect(texts[key], key).toBeTruthy()
            }
        }
    })
})
