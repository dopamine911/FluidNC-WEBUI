import { describe, expect, test } from "vite-plus/test"
import { findExcess, parseAxisLimits } from "./limits"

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

describe("findExcess", () => {
    const limits = parseAxisLimits(answer) ?? {}
    const travel = { x: { min: 0, max: 60 }, y: { min: 0, max: 20 } }

    test("inside", () => {
        expect(findExcess({ travel }, limits, { x: -80, y: -50, z: 0 })).toEqual([])
    })

    test("past either end, by how much", () => {
        expect(findExcess({ travel }, limits, { x: -50, y: -50 })).toEqual([
            { axis: "x", distance: 10, isPastMax: true },
        ])
        expect(findExcess({ travel }, limits, { x: -112, y: -50 })).toEqual([
            { axis: "x", distance: 12, isPastMax: false },
        ])
    })

    test("as measured on FluidNC: X-500 without homing raises a soft limit at [-100, 0]", () => {
        const measured = findExcess({ travel: { x: { min: -500, max: -500 } } }, { x: { min: -100, max: 0 } }, { x: 0 })
        expect(measured).toEqual([{ axis: "x", distance: 400, isPastMax: false }])
    })

    test("nothing is claimed while the offset is not known", () => {
        expect(findExcess({ travel }, limits, {})).toEqual([])
        expect(findExcess({ travel }, limits, { x: NaN })).toEqual([])
    })
})
