/*
 limits.ts - whether a path leaves the machine's travel

 FluidNC stops with an alarm in the middle of the job then (soft limits), or the axis runs against its end.
*/
import type { AxisName, Range, Toolpath } from "./parseGcode"

type AxisLimits = Partial<Record<AxisName, Range>>

const axisNames: AxisName[] = ["x", "y", "z"]
// mm; less than this is rounding
const tolerance = 0.05

interface AxisBlock {
    // lower case
    axis: string
    // its part of the answer, and the homing section in it
    block: string
    homing?: string
}

// The axes in the answer to "$/axes". Undefined: this is not the answer
const axisBlocks = (answer: string): AxisBlock[] | undefined => {
    if (!/^\/axes:/m.test(answer)) return undefined
    // each axis is a block two spaces in, up to the next line that is not further in
    const blocks = answer.matchAll(/^ {2}([XYZABCUVW]):[ \t]*\r?\n((?:(?: {3}.*)?\r?\n)*)/gim)
    return [...blocks].map(([, letter = "", block = ""]) => ({
        axis: letter.toLowerCase(),
        block,
        homing: /^ {4}homing:[ \t]*\r?\n((?: {6}.*\r?\n?)*)/im.exec(block)?.[1],
    }))
}

// From the answer to "$/axes", as limitsMinPosition and limitsMaxPosition do it in FluidNC (Limit.cpp). Without homing the
// travel goes from machine zero to the negative side; it counts only if soft limits are on, as there is no fixed place
// where the axis ends. Undefined: this is not the answer
const parseAxisLimits = (answer: string): AxisLimits | undefined => {
    const blocks = axisBlocks(answer)
    if (!blocks) return undefined
    const limits: AxisLimits = {}
    for (const { axis, block, homing } of blocks) {
        const name = axisNames.find((known) => known == axis)
        if (!name) continue
        const travel = Number(/^ {4}max_travel_mm:\s*([-\d.]+)/im.exec(block)?.[1])
        const hasSoftLimits = /^ {4}soft_limits:\s*true/im.test(block)
        if (!(travel > 0) || (homing == undefined && !hasSoftLimits)) continue
        const home = Number(/mpos_mm:\s*([-\d.]+)/i.exec(homing ?? "")?.[1] ?? 0)
        const isPositive = homing == undefined || /positive_direction:\s*true/i.test(homing)
        limits[name] = isPositive ? { min: home - travel, max: home } : { min: home, max: home + travel }
    }
    return limits
}

interface Excess {
    axis: AxisName
    // mm
    distance: number
    isPastMax: boolean
    // another zero would help: it is not a move in machine coordinates (G53)
    dependsOnZero: boolean
}

// What the machine reported, in mm. Undefined: not known
interface MachineSetup {
    limits?: AxisLimits
    // machine position minus work position
    offsets: Partial<Record<AxisName, number>>
    // the active coordinate system, such as "G54"
    system?: string
    hasToolLength: boolean
}

// Why (a part of) the path was not compared with the limits. Without this an unchecked file would look like a safe one
type Gap =
    | { reason: "noAnswer" | "position" | "partial" }
    | { reason: "system"; system: string }
    // these axes have no limits
    | { reason: "axes"; axes: AxisName[] }

interface LimitCheck {
    excess: Excess[]
    gaps: Gap[]
    // false: nothing at all was compared
    isAnyChecked: boolean
}

const checkLimits = (
    path: Pick<Toolpath, "travel" | "machineTravel" | "isPartial" | "system" | "endsToolLength">,
    { limits, offsets, system, hasToolLength }: MachineSetup
): LimitCheck => {
    if (!limits) return { excess: [], gaps: [{ reason: "noAnswer" }], isAnyChecked: false }
    const excess: Excess[] = []
    const gaps: Gap[] = []
    const withoutLimits: AxisName[] = []
    let isPositionMissing = false
    let isAnyChecked = false
    // the zero of the other system is not known here
    const isOtherSystem = path.system != undefined && system != undefined && path.system != system
    // the file ends a tool length that is active now: its heights will be others
    const isHeightUnknown = path.endsToolLength && hasToolLength

    for (const axis of axisNames) {
        const machine = path.machineTravel[axis]
        const work = isOtherSystem || (axis == "z" && isHeightUnknown) ? undefined : path.travel[axis]
        const limit = limits[axis]
        const offset = offsets[axis]
        if (!machine && !work) continue
        if (!limit) {
            withoutLimits.push(axis)
            continue
        }
        const isOffsetKnown = offset != undefined && !isNaN(offset)
        if (work && !isOffsetKnown) isPositionMissing = true
        const shifted = work && isOffsetKnown ? { min: work.min + offset, max: work.max + offset } : undefined
        const ranges = [
            { range: machine, dependsOnZero: false },
            { range: shifted, dependsOnZero: true },
        ].flatMap(({ range, dependsOnZero }) => (range ? [{ ...range, dependsOnZero }] : []))
        if (ranges.length == 0) continue
        isAnyChecked = true
        // the farther one of the two
        const past = [false, true].map((isPastMax) =>
            ranges
                .map(({ min, max, dependsOnZero }) => ({
                    axis,
                    distance: isPastMax ? max - limit.max : limit.min - min,
                    isPastMax,
                    dependsOnZero,
                }))
                .reduce((a, b) => (b.distance > a.distance ? b : a))
        )
        excess.push(...past.filter(({ distance }) => distance > tolerance))
    }
    if (isOtherSystem) gaps.push({ reason: "system", system: path.system ?? "" })
    if (path.isPartial || (isHeightUnknown && path.travel.z)) gaps.push({ reason: "partial" })
    if (isPositionMissing) gaps.push({ reason: "position" })
    if (withoutLimits.length > 0) gaps.push({ reason: "axes", axes: withoutLimits })
    return { excess, gaps, isAnyChecked }
}

export { axisBlocks, checkLimits, parseAxisLimits }
export type { AxisLimits, Excess, Gap, LimitCheck }
