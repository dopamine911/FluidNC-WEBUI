import { describe, expect, test } from "vite-plus/test"
import { isStop, parseConfigMacros, runsAtOnce, startsSomething } from "./macros"
import realCommandsTable from "../../targets/CNC/FluidNC/realCommandsTable"
import { formatPreferences } from "../../tabs/interface/importHelper"

describe("only commands FluidNC handles at once may run during a job", () => {
    const atOnce = (action: string) => runsAtOnce(action, realCommandsTable)

    // #T-FLOODCOOLANT# is \xA0, which trim() takes for a space
    test.each(realCommandsTable.map(({ name }) => name))("%s", (name) => {
        expect(atOnce(name)).toBe(true)
        expect(atOnce(` ${name} ; ! `)).toBe(true)
        expect(atOnce(`${name};G0 X0`)).toBe(false)
    })

    test("other commands, or none", () => {
        expect(atOnce("$SD/Run=/a.nc")).toBe(false)
        expect(atOnce("M5")).toBe(false)
        expect(atOnce(" ; ")).toBe(false)
    })
})

describe("what may still be sent after a stop", () => {
    test.each([
        "$J=G91 G21 X10 F500",
        "$Jog=G91 X1 F100",
        "$H",
        "$HX",
        "$Home/X",
        "$X",
        "$Alarm/Disable",
        "$RM=0",
        "$G+=5",
        "$GO=5",
        "$C",
        "[ESP220]/part.nc",
        "$HTTP/Enable=ON",
        "$SomethingNew",
        "$SD/Run=/part.nc\n",
        "$Macros/Run=1",
        "[ESP700]/macro.nc",
        "G0 X0",
        "M3 S1000",
        "~",
        "M50",
    ])("not %s", (command) => expect(startsSomething(command)).toBe(true))

    test.each([
        "?",
        "$$",
        "$#",
        "$G",
        "$CMD",
        "$Settings/List",
        "$SD/ListJSON=/",
        "[ESP400]json=yes",
        "[ESP800]json=yes",
        "M5",
        "M5 S0",
        " M9 ",
    ])("%s", (command) => expect(startsSomething(command)).toBe(false))
})

test("Hold, Soft Reset, door and jog cancel are stops, Resume and overrides are not", () => {
    const stops = realCommandsTable.filter(({ value }) => isStop(value)).map(({ name }) => name)
    expect(stops).toEqual(["#SOFTRESET#", "#FEEDHOLD#", "#SAFETYDOOR#", "#JOGCANCEL#"])
})

test("shows the config macros that are set, not the event macros", () => {
    const answer = [
        "/macros:",
        "  startup_line0: G54",
        "  Macro0: G4 P2&G1 Z-1 F200",
        "  Macro1: ",
        "  Macro2: $SD/Run=/tool: change.nc",
        "  after_homing: G0 X5",
        "",
    ].join("\r\n")
    expect(parseConfigMacros(answer)).toEqual([
        { index: 0, gcode: "G4 P2&G1 Z-1 F200" },
        { index: 2, gcode: "$SD/Run=/tool: change.nc" },
    ])
})

describe("macros saved before groups, colours and states existed", () => {
    const saved = { id: "m1", name: "Probe", icon: "Play", action: "G38.2", type: "CMD", key: "p" }
    const fields = (macro: object) => {
        const { macros } = formatPreferences({ macros: [{ id: "macros", type: "list", value: [macro] }] })
        const values: { name: string; initial: string }[] = macros?.[0].value[0].value
        return Object.fromEntries(values.map(({ name, initial }) => [name, initial]))
    }

    test("keep their settings and get the defaults for the new ones", () => {
        expect(fields(saved)).toMatchObject({
            name: "Probe",
            action: "G38.2",
            key: "p",
            group: "",
            color: "",
            when: "",
        })
    })

    test("new settings are kept", () => {
        expect(fields({ ...saved, group: "Tools", color: "success", when: "idle" })).toMatchObject({
            group: "Tools",
            color: "success",
            when: "idle",
        })
    })
})
