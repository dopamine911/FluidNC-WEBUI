import { describe, expect, test } from "vite-plus/test"
import { checkLimits, parseAxisLimits } from "./limits"

// as FluidNC v4.1.1 answers "$/axes", shortened: X and Z with homing, Y and A without
const answer = `/axes:
  shared_stepper_disable_pin: NO_PIN
  homing_runs: 2
  X: 
    steps_per_mm: 80.000000
    max_travel_mm: 100.000000
    soft_limits: true
    homing: 
      cycle: 1
      positive_direction: true
      mpos_mm: 0.000000
      feed_scaler: 1.100000

    motor0: 
      hard_limits: false

  Y: 
    max_travel_mm: 200.000000
    soft_limits: true
    motor0: 
      hard_limits: false

  Z: 
    max_travel_mm: 50.000000
    soft_limits: false
    homing: 
      positive_direction: false
      mpos_mm: 5.000000
ok
`

describe("parseAxisLimits", () => {
    test("travel goes away from the switch; without homing from zero to the negative side", () => {
        const limits = { x: { min: -100, max: 0 }, y: { min: -200, max: 0 }, z: { min: 5, max: 55 } }
        expect(parseAxisLimits(answer)).toEqual(limits)
        expect(parseAxisLimits(answer.replaceAll("\n", "\r\n"))).toEqual(limits)
    })

    test("without homing and without soft limits nothing stops the axis: no limits", () => {
        const free = answer.replace(
            "max_travel_mm: 200.000000\n    soft_limits: true",
            "max_travel_mm: 200.000000\n    soft_limits: false"
        )
        expect(parseAxisLimits(free)).not.toHaveProperty("y")
    })

    test("another answer is not taken for a machine without limits", () => {
        expect(parseAxisLimits("error:3")).toBeUndefined()
        expect(parseAxisLimits("")).toBeUndefined()
        expect(parseAxisLimits("/axes:\n  shared_stepper_disable_pin: NO_PIN\nok\n")).toEqual({})
    })
})

describe("checkLimits", () => {
    const limits = parseAxisLimits(answer) ?? {}
    const path = {
        travel: { x: { min: 0, max: 60 }, y: { min: 0, max: 20 } },
        machineTravel: {},
        isPartial: false,
        endsToolLength: false,
    }
    const machine = { limits, offsets: { x: -80, y: -50, z: 20 }, system: "G54", hasToolLength: false }

    test("inside, and nothing left out: only then there is nothing to say", () => {
        expect(checkLimits(path, machine)).toEqual({ excess: [], gaps: [], isAnyChecked: true })
        expect(checkLimits({ ...path, system: "G54" }, machine).gaps).toEqual([])
    })

    test("past either end, by how much", () => {
        const at = (x: number) => checkLimits(path, { ...machine, offsets: { ...machine.offsets, x } }).excess
        expect(at(-50)).toEqual([{ axis: "x", distance: 10, isPastMax: true, dependsOnZero: true }])
        expect(at(-112)).toEqual([{ axis: "x", distance: 12, isPastMax: false, dependsOnZero: true }])
    })

    test("as measured on FluidNC: X-500 without homing raises a soft limit at [-100, 0]", () => {
        const moved = { ...path, travel: { x: { min: -500, max: -500 } } }
        const measured = checkLimits(moved, { ...machine, limits: { x: { min: -100, max: 0 } }, offsets: { x: 0 } })
        expect(measured.excess).toEqual([{ axis: "x", distance: 400, isPastMax: false, dependsOnZero: true }])
    })

    test("machine coordinates are compared as they are, also in another system", () => {
        const moved = { ...path, travel: {}, machineTravel: { x: { min: -900, max: -900 } }, system: "G55" }
        expect(checkLimits(moved, machine)).toEqual({
            excess: [{ axis: "x", distance: 800, isPastMax: false, dependsOnZero: false }],
            gaps: [{ reason: "system", system: "G55" }],
            isAnyChecked: true,
        })
    })

    test.each([
        ["no answer", path, { ...machine, limits: undefined }, { reason: "noAnswer" }, false],
        ["another system", { ...path, system: "G55" }, machine, { reason: "system", system: "G55" }, false],
        ["no position yet", path, { ...machine, offsets: {} }, { reason: "position" }, false],
        ["parts unknown", { ...path, isPartial: true }, machine, { reason: "partial" }, true],
        ["no limits at all", path, { ...machine, limits: {} }, { reason: "axes", axes: ["x", "y"] }, false],
    ] as const)("not checked is said: %s", (_name, file, setup, gap, isAnyChecked) => {
        expect(checkLimits(file, setup)).toEqual({ excess: [], gaps: [gap], isAnyChecked })
    })

    test("an axis without limits does not hide the others", () => {
        const { z: _z, ...without } = limits
        const deep = { ...path, travel: { ...path.travel, z: { min: -900, max: 0 } } }
        const checked = checkLimits(deep, { ...machine, limits: without, offsets: { ...machine.offsets, x: -50 } })
        expect(checked.excess).toHaveLength(1)
        expect(checked.gaps).toEqual([{ reason: "axes", axes: ["z"] }])
    })

    test("G49 matters only while a tool length is active", () => {
        const file = { ...path, travel: { ...path.travel, z: { min: -900, max: 0 } }, endsToolLength: true }
        expect(checkLimits(file, machine).excess).toHaveLength(1)
        expect(checkLimits(file, { ...machine, hasToolLength: true })).toMatchObject({
            excess: [],
            gaps: [{ reason: "partial" }],
        })
    })
})
