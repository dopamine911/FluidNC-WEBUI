/*
 limits.ts - whether a path leaves the machine's travel

 FluidNC stops with an alarm in the middle of the job then (soft limits), or the axis runs against its end.
*/
import type { AxisName, Range, Toolpath } from "./parseGcode"

type AxisLimits = Partial<Record<AxisName, Range>>

const axisNames: AxisName[] = ["x", "y", "z"]
// mm; less than this is rounding
const tolerance = 0.05

// From the answer to "$/axes", as limitsMinPosition and limitsMaxPosition do it in FluidNC (Limit.cpp). Without homing the
// travel goes from machine zero to the negative side; it counts only if soft limits are on, as there is no fixed place
// where the axis ends. Undefined: this is not the answer
const parseAxisLimits = (answer: string): AxisLimits | undefined => {
    if (!/^\/axes:/m.test(answer)) return undefined
    const limits: AxisLimits = {}
    // each axis is a block two spaces in, up to the next line that is not further in
    for (const [, letter = "", block = ""] of answer.matchAll(/^ {2}([XYZ]):[ \t]*\r?\n((?:(?: {3}.*)?\r?\n)*)/gim)) {
        const homing = /^ {4}homing:[ \t]*\r?\n((?: {6}.*\r?\n?)*)/im.exec(block)?.[1]
        const travel = Number(/^ {4}max_travel_mm:\s*([-\d.]+)/im.exec(block)?.[1])
        const hasSoftLimits = /^ {4}soft_limits:\s*true/im.test(block)
        if (!(travel > 0) || (homing == undefined && !hasSoftLimits)) continue
        const home = Number(/mpos_mm:\s*([-\d.]+)/i.exec(homing ?? "")?.[1] ?? 0)
        const isPositive = homing == undefined || /positive_direction:\s*true/i.test(homing)
        limits[letter.toLowerCase() as AxisName] = isPositive
            ? { min: home - travel, max: home }
            : { min: home, max: home + travel }
    }
    return limits
}

interface Excess {
    axis: AxisName
    // mm
    distance: number
    isPastMax: boolean
}

// offsets: machine position minus work position
const findExcess = (
    { travel }: Pick<Toolpath, "travel">,
    limits: AxisLimits,
    offsets: Partial<Record<AxisName, number>>
): Excess[] =>
    axisNames.flatMap((axis) => {
        const range = travel[axis]
        const limit = limits[axis]
        const offset = offsets[axis]
        if (!range || !limit || offset == undefined || isNaN(offset)) return []
        return [
            { axis, distance: limit.min - (range.min + offset), isPastMax: false },
            { axis, distance: range.max + offset - limit.max, isPastMax: true },
        ].filter(({ distance }) => distance > tolerance)
    })

export { findExcess, parseAxisLimits }
export type { AxisLimits, Excess }
