/*
 parseGcode.ts - the path of the tool in a G-code file, in mm and in the work coordinates at the start of the file

 It follows what FluidNC does with the lines, as far as it can be known without running them: expressions (#1, [..]) and
 O-code depend on the machine's state. After such a line the position is unknown until the file names one again, nothing
 is drawn for that part, and the path is marked as partial. A wrong line would be worse than a missing one.
*/

// How the tool gets to a point from the one before it. None: the way there is not known, or there is none before it
const moveKind = { none: 0, rapid: 1, cut: 2 } as const

interface Range {
    min: number
    max: number
}

interface Toolpath {
    // number of points; the arrays may be longer
    count: number
    x: Float32Array
    y: Float32Array
    // NaN: not known yet
    z: Float32Array
    kind: Uint8Array
    // position in the file, in bytes, after the line that a point comes from
    offset: Uint32Array
    // number of that line, from 1
    line: Uint32Array
    // of the file, in bytes and in lines
    size: number
    lineCount: number
    // of all moves whose place is known, for the machine's limits; without a value: there is none for this axis
    travel: { x?: Range; y?: Range; z?: Range }
    // the same for moves in machine coordinates (G53)
    machineTravel: { x?: Range; y?: Range; z?: Range }
    // of all that is drawn
    drawn: { x?: Range; y?: Range; z?: Range }
    // of the cuts, for the size of the part
    cuts: { x?: Range; y?: Range; z?: Range }
    // the coordinate system that the file names first, such as "G54"; the drawing is in this one
    system?: string
    // G49 ends a tool length that may be active before the file starts
    endsToolLength: boolean
    // some moves are missing in the drawing or in the travel: their place cannot be known from the file
    isPartial: boolean
}

type AxisName = "x" | "y" | "z"
type Position = [number, number, number]

const axisNames: AxisName[] = ["x", "y", "z"]
const mmPerInch = 25.4
// how far a chord may be from its arc, in mm
const arcTolerance = 0.02
const maxArcSteps = 256
// ms of work between two pauses, so that a press on Quick Stop is not kept waiting while a large file is read; by the
// clock, as a phone is many times slower than a computer. It is looked at once in so many lines
const longestTurn = 15
const linesPerLook = 100

// The plane's two axes and the one across it, for G17, G18 and G19
const planes: Record<string, [number, number, number]> = { "17": [0, 1, 2], "18": [2, 0, 1], "19": [1, 2, 0] }
// G54
const firstSystem = 54
const cannedCycle = /^(73|8[1-9])$/
const word = /([A-Z])\s*([-+]?(?:\d+\.?\d*|\.\d+))/g

const createPoints = () => {
    let capacity = 4096
    let count = 0
    let x = new Float32Array(capacity)
    let y = new Float32Array(capacity)
    let z = new Float32Array(capacity)
    let kind = new Uint8Array(capacity)
    let offset = new Uint32Array(capacity)
    let line = new Uint32Array(capacity)
    const longer = <List extends Float32Array | Uint8Array | Uint32Array>(list: List, empty: List): List => {
        empty.set(list)
        return empty
    }
    return {
        add: (position: Position, how: number, at: number, lineNumber: number): void => {
            if (count == capacity) {
                capacity *= 2
                x = longer(x, new Float32Array(capacity))
                y = longer(y, new Float32Array(capacity))
                z = longer(z, new Float32Array(capacity))
                kind = longer(kind, new Uint8Array(capacity))
                offset = longer(offset, new Uint32Array(capacity))
                line = longer(line, new Uint32Array(capacity))
            }
            x[count] = position[0]
            y[count] = position[1]
            z[count] = position[2]
            kind[count] = how
            offset[count] = at
            line[count] = lineNumber
            count++
        },
        result: () => ({ count, x, y, z, kind, offset, line }),
    }
}

const widen = (ranges: Toolpath["travel"], axis: AxisName, value: number): void => {
    const range = ranges[axis]
    if (isNaN(value)) return
    if (!range) ranges[axis] = { min: value, max: value }
    else {
        range.min = Math.min(range.min, value)
        range.max = Math.max(range.max, value)
    }
}

// The way FluidNC finds the center from R (GCode.cpp): of the two possible ones, a negative R means the longer arc
const centerFromRadius = (da: number, db: number, radius: number, isClockwise: boolean): [number, number] => {
    const distance = Math.hypot(da, db)
    let h = -Math.sqrt(Math.max(0, 4 * radius * radius - da * da - db * db)) / distance
    if (!isClockwise) h = -h
    if (radius < 0) h = -h
    return [0.5 * (da - db * h), 0.5 * (db + da * h)]
}

// text: one character per byte (Latin-1), so that positions in it are positions in the file
const parseGcode = async (text: string, isStopped: () => boolean = () => false): Promise<Toolpath> => {
    const points = createPoints()
    const travel: Toolpath["travel"] = {}
    const machineTravel: Toolpath["machineTravel"] = {}
    const drawn: Toolpath["drawn"] = {}
    const cuts: Toolpath["cuts"] = {}
    let endsToolLength = false
    let isPartial = false
    const position: Position = [NaN, NaN, NaN]
    // G92 and G10 L20 rename the place where the tool is; the drawing stays where it is
    const shift: Position = [0, 0, 0]
    // false: the zero of this axis was moved to a place that is not known. The shape is still right, its place is not
    const isZeroKnown = [true, true, true]
    let scale = 1
    let isRelative = false
    let plane = planes["17"] ?? [0, 1, 2]
    // 0 to 3; undefined after G80 or a move that cannot be followed
    let motion: number | undefined
    let system: string | undefined
    // in another coordinate system: where it lies is not in the file
    let isElsewhere = false
    let hasToolLength = false
    let hasPoint = false
    // that were run
    let lines = 0

    const forget = (): void => {
        position.fill(NaN)
        hasPoint = false
    }
    const moveTo = (target: Position, isRapid: boolean, at: number): void => {
        const place: Position = [target[0] + shift[0], target[1] + shift[1], target[2] + shift[2]]
        const isDrawn = !isNaN(target[0]) && !isNaN(target[1])
        axisNames.forEach((axis, i) => {
            const value = place[i] ?? NaN
            if (target[i] !== position[i] && isZeroKnown[i]) widen(travel, axis, value)
            if (isDrawn) widen(drawn, axis, value)
            if (!isRapid && hasPoint) {
                widen(cuts, axis, value)
                widen(cuts, axis, (position[i] ?? NaN) + (shift[i] ?? 0))
            }
        })
        target.forEach((value, i) => (position[i] = value))
        if (!isDrawn) return
        points.add(place, !hasPoint ? moveKind.none : isRapid ? moveKind.rapid : moveKind.cut, at, lines + 1)
        hasPoint = true
    }

    // The named axes get another zero: where the tool is becomes this value
    const renamePlace = (words: Record<string, number>): void =>
        axisNames.forEach((axis, i) => {
            const value = words[axis.toUpperCase()]
            if (value == undefined) return
            const before = position[i] ?? NaN
            position[i] = value * scale
            if (!isNaN(before)) shift[i] = (shift[i] ?? 0) + before - value * scale
            else {
                isZeroKnown[i] = false
                isPartial = true
            }
        })
    // Another zero whose place is not in the file
    const loseZero = (axes: number[]): void => {
        for (const i of axes) {
            isZeroKnown[i] = false
            position[i] = NaN
        }
        hasPoint = false
        isPartial = true
    }

    const arcTo = (target: Position, words: Record<string, number>, isClockwise: boolean, at: number): void => {
        const [a, b, across] = plane
        const start: Position = [...position]
        const [startA, startB, endA, endB] = [start[a], start[b], target[a], target[b]]
        if ([startA, startB, endA, endB].some((value) => isNaN(value ?? NaN))) {
            // how far it bulges out is not known
            isPartial = true
            forget()
            target.forEach((value, i) => (position[i] = value))
            return
        }
        const [da, db] = [(endA ?? 0) - (startA ?? 0), (endB ?? 0) - (startB ?? 0)]
        const [offsetA, offsetB] = [a, b].map((axis) => words["IJK"[axis] ?? ""])
        let center: [number, number]
        if (words["R"] != undefined && (da != 0 || db != 0))
            center = centerFromRadius(da, db, words["R"] * scale, isClockwise)
        else center = [(offsetA ?? 0) * scale, (offsetB ?? 0) * scale]
        const radius = Math.hypot(...center)
        const from = Math.atan2(-center[1], -center[0])
        let turn = Math.atan2(db - center[1], da - center[0]) - from
        // the same start and end are a full circle
        const isTiny = Math.abs(da) < 1e-6 && Math.abs(db) < 1e-6
        if (isClockwise && (turn >= -1e-9 || isTiny)) turn -= turn > 1e-9 ? 2 * Math.PI : isTiny ? 2 * Math.PI : 0
        if (!isClockwise && (turn <= 1e-9 || isTiny)) turn += turn < -1e-9 ? 2 * Math.PI : isTiny ? 2 * Math.PI : 0
        const stepAngle = radius > arcTolerance ? 2 * Math.acos(1 - arcTolerance / radius) : Math.PI / 2
        const steps = Math.min(maxArcSteps, Math.max(1, Math.ceil(Math.abs(turn) / stepAngle)))
        for (let step = 1; step < steps; step++) {
            const angle = from + (turn * step) / steps
            const point: Position = [...start]
            point[a] = (startA ?? 0) + center[0] + radius * Math.cos(angle)
            point[b] = (startB ?? 0) + center[1] + radius * Math.sin(angle)
            point[across] = (start[across] ?? NaN) + (((target[across] ?? NaN) - (start[across] ?? NaN)) * step) / steps
            moveTo(point, false, at)
        }
        moveTo(target, false, at)
    }

    const runLine = (line: string, at: number): boolean => {
        const code = line
            .replace(/\([^)]*\)?|;.*$/g, "")
            .trim()
            .toUpperCase()
        // "$..." is a command and "%" a mark at the ends of the file
        if (!code || code.startsWith("$") || code.startsWith("%")) return true
        if (/[#[]|^(N\d+\s*)?O/.test(code)) {
            isPartial = true
            forget()
            return true
        }
        const words: Record<string, number> = {}
        const codes: string[] = []
        for (const [, letter = "", digits = ""] of code.matchAll(word)) {
            if (letter == "G") codes.push(String(Number(digits)))
            else if (letter == "M") {
                const m = Number(digits)
                // the end of the program: FluidNC reads no further
                if (m == 2 || m == 30) return false
            } else words[letter] = Number(digits)
        }
        let isMachinePosition = false
        let isMove = true
        for (const g of codes) {
            if (["0", "1", "2", "3"].includes(g)) motion = Number(g)
            else if (g == "20") scale = mmPerInch
            else if (g == "21") scale = 1
            else if (g == "90") isRelative = false
            else if (g == "91") isRelative = true
            else if (planes[g]) plane = planes[g] ?? plane
            else if (g == "53") isMachinePosition = true
            else if (g == "80") motion = undefined
            else if (g == "4") isMove = false
            else if (g == "92") {
                isMove = false
                renamePlace(words)
            } else if (g == "92.1") {
                isMove = false
                loseZero([0, 1, 2])
            } else if (g == "10") {
                isMove = false
                const named = [0, 1, 2].filter((i) => words["XYZ"[i] ?? ""] != undefined)
                // P1 is G54, P2 is G55, ...; P0 is the one that is active
                const chosen = words["P"] ?? 0
                const isActive = chosen == 0 || (system != undefined && chosen == Number(system) - firstSystem + 1)
                // the file does not say which one is active: it may be this one
                if (!isActive && system == undefined) loseZero(named)
                else if (isActive && !isElsewhere) {
                    if (words["L"] == 20) renamePlace(words)
                    else loseZero(named)
                }
            } else if (g == "43.1") {
                // its Z is the length of the tool, not a place. What it was before is not in the file
                isMove = false
                loseZero([0, 1, 2].filter((i) => words["XYZ"[i] ?? ""] != undefined))
                hasToolLength = true
            } else if (g == "49") {
                isMove = false
                if (hasToolLength) loseZero([2])
                else endsToolLength = true
            } else if (/^5[4-9](\.\d)?$/.test(g)) {
                system ??= g
                if (isElsewhere != (system != g)) forget()
                isElsewhere = system != g
                if (isElsewhere) isPartial = true
            } else if (g == "28.1" || g == "30.1") isMove = false
            else if (g == "28" || g == "30") {
                // to a place that is stored in the machine
                isMove = false
                forget()
            } else if (/^38\.\d$/.test(g)) {
                // where the probe touches is not in the file, and without a touch it goes on to the end
                isPartial = true
                isMove = false
                forget()
            } else if (cannedCycle.test(g)) {
                isPartial = true
                isMove = false
                motion = undefined
                forget()
            }
        }
        if (isElsewhere) return true
        const isAxisNamed = axisNames.some((axis) => words[axis.toUpperCase()] != undefined)
        const isArc = motion == 2 || motion == 3
        const hasCenter = ["I", "J", "K"].some((letter) => words[letter] != undefined)
        if (!isMove || motion == undefined || !(isAxisNamed || (isArc && hasCenter))) return true
        const target: Position = [...position]
        axisNames.forEach((axis, i) => {
            const value = words[axis.toUpperCase()]
            if (value == undefined) return
            // machine coordinates are not in the drawing's
            if (isMachinePosition) {
                widen(machineTravel, axis, value * scale)
                target[i] = NaN
                return
            }
            // from a place that is not known to another one
            if (isRelative && isNaN(position[i] ?? NaN)) isPartial = true
            target[i] = isRelative ? (position[i] ?? NaN) + value * scale : value * scale
        })
        if (isMachinePosition) {
            target.forEach((value, i) => (position[i] = value))
            if (isNaN(target[0]) || isNaN(target[1])) hasPoint = false
        } else if (isArc) arcTo(target, words, motion == 2, at)
        else moveTo(target, motion == 0, at)
        return true
    }

    let start = 0
    let turnStart = performance.now()
    while (start < text.length) {
        const lineEnd = text.indexOf("\n", start)
        const end = lineEnd < 0 ? text.length : lineEnd + 1
        if (!runLine(text.slice(start, end), end)) break
        start = end
        if (++lines % linesPerLook == 0 && performance.now() - turnStart > longestTurn) {
            await new Promise((resolve) => setTimeout(resolve))
            if (isStopped()) break
            turnStart = performance.now()
        }
    }
    let lineCount = lines
    // what follows the end of the program
    while (start < text.length) {
        const lineEnd = text.indexOf("\n", start)
        start = lineEnd < 0 ? text.length : lineEnd + 1
        lineCount++
    }
    return {
        ...points.result(),
        size: text.length,
        lineCount,
        travel,
        machineTravel,
        drawn,
        cuts,
        system: system && `G${system}`,
        endsToolLength,
        isPartial,
    }
}

export { moveKind, parseGcode }
export type { AxisName, Range, Toolpath }
