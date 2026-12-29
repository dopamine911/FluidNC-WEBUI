/*
 toolPosition.ts - how far along its path the tool is

 FluidNC reports how much of the file it has read. That is ahead of the motion by the moves it has planned already, so
 the move that the tool is on is looked for among the last ones before it.
*/
import { moveKind } from "./parseGcode"
import type { Toolpath } from "./parseGcode"
import type { Job } from "../../targets/CNC/FluidNC/jobProgress"

// more than FluidNC plans ahead; an arc of the file is several points
const lookBack = 600
// in mm, how far the tool may be from its line: arcs are drawn as short lines, and the motors move in steps
const sidewaysTolerance = 0.1
// in mm, less than between two depths
const heightTolerance = 0.02
// ms. Seen this soon, a job has just started
const startTime = 2000
// ms without a report, after which the tool can be anywhere
const longestGap = 5000

type Place = [number, number, number]

// Index of the first point after this position in the file
const pointAfter = ({ offset, count }: Toolpath, position: number): number => {
    let low = 0
    let high = count
    while (low < high) {
        const middle = (low + high) >> 1
        if ((offset[middle] ?? 0) <= position) low = middle + 1
        else high = middle
    }
    return low
}

// Index of the last point that FluidNC can have read. It reports two decimals: rounded down, the place is just before the
// end of the line, and of an arc only the first point would count as read
const lastRead = (path: Toolpath, percent: number): number =>
    Math.min(path.count - 1, pointAfter(path, (path.size * (percent + 0.005)) / 100))

// Where the move that ends in this point is closest to the tool. part: 0 at its start, 1 at its end; along: the same in
// mm. sideways and height: how far the tool is from there
const closestOnMove = (
    { x, y, z }: Toolpath,
    index: number,
    [toolX, toolY, toolZ]: Place
): { part: number; along: number; sideways: number; height: number } => {
    const [startX, startY, startZ] = [x[index - 1] ?? NaN, y[index - 1] ?? NaN, z[index - 1] ?? NaN]
    const [alongX, alongY, alongZ] = [
        (x[index] ?? NaN) - startX,
        (y[index] ?? NaN) - startY,
        (z[index] ?? NaN) - startZ,
    ]
    const [fromX, fromY, fromZ] = [toolX - startX, toolY - startY, toolZ - startZ]
    const lengthSquared = alongX * alongX + alongY * alongY
    // without a length seen from above it goes straight up or down, or nowhere
    const place = lengthSquared > 0 ? (alongX * fromX + alongY * fromY) / lengthSquared : fromZ / alongZ
    const part = Math.min(1, Math.max(0, place || 0))
    const height = Math.abs(fromZ - part * alongZ)
    return {
        part,
        along: part * (Math.sqrt(lengthSquared) || Math.abs(alongZ) || 0),
        sideways: Math.hypot(fromX - part * alongX, fromY - part * alongY),
        // a height that is not known counts as right
        height: isNaN(height) ? 0 : height,
    }
}

const isOnMove = (path: Toolpath, index: number, tool: Place): boolean => {
    const { sideways, height } = closestOnMove(path, index, tool)
    return sideways <= sidewaysTolerance && height <= sidewaysTolerance
}

// How far the move that ends in this point is done, seen from above. undefined: the tool is not on it, as in a macro
// that the file calls
const placeOnMove = (path: Toolpath, index: number, tool: Place): [number, number] | undefined => {
    const { part, sideways } = closestOnMove(path, index, tool)
    if (sideways > sidewaysTolerance) return undefined
    const between = (list: Float32Array): number => {
        const start = list[index - 1] ?? 0
        return start + part * ((list[index] ?? 0) - start)
    }
    return [between(path.x), between(path.y)]
}

// Index of the point that the tool is moving to: all before it is done. done: the last answer in this job, and how far
// along that move the tool was. If it is less far now, it is on a later move that goes back over the same line.
// Of the moves under the tool it is the one at its height, and of those the first: a line can be cut twice, or cross
// another. Too early an answer is made up for by the next one, too late a one stays
const findToolIndex = (path: Toolpath, percent: number, tool: Place, done = 0, doneAlong = 0): number => {
    const last = lastRead(path, percent)
    // the tool can be elsewhere, as in a macro that the file calls
    let best = done
    let bestHeight = Infinity
    for (let index = Math.max(1, done, last - lookBack + 1); index <= last; index++) {
        if (path.kind[index] == moveKind.none) continue
        const { along, sideways, height } = closestOnMove(path, index, tool)
        if (index == done && along < doneAlong - sidewaysTolerance) continue
        if (sideways <= sidewaysTolerance && height < bestHeight - heightTolerance) {
            best = index
            bestHeight = height
        }
    }
    return best
}

// Without knowing where the tool was before: the latest one of the moves that are closest to it. If a line is cut
// several times, the first pass would be wrong for longer, and the drawing would stay behind until the end of the job
const findLatestIndex = (path: Toolpath, percent: number, tool: Place, done: number): number => {
    const last = lastRead(path, percent)
    let best = done
    let bestDistance = Infinity
    for (let index = Math.max(1, done, last - lookBack + 1); index <= last; index++) {
        if (path.kind[index] == moveKind.none) continue
        const { sideways, height } = closestOnMove(path, index, tool)
        const distance = Math.hypot(sideways, height)
        if (sideways <= sidewaysTolerance && distance <= bestDistance + 0.01) {
            best = index
            bestDistance = Math.min(distance, bestDistance)
        }
    }
    return best
}

// Index of the only move that the tool can be on, from this one on. undefined: there is none, or more than one
const findOnlyIndex = (path: Toolpath, percent: number, tool: Place, from: number): number | undefined => {
    const last = lastRead(path, percent)
    let only: number | undefined
    for (let index = Math.max(1, from, last - lookBack + 1); index <= last; index++) {
        if (path.kind[index] == moveKind.none || !isOnMove(path, index, tool)) continue
        if (only != undefined) return undefined
        only = index
    }
    return only
}

interface Progress {
    // of the point that the tool is moving to: all before it is done
    index: number
    // how far the tool is along the move to that point, in mm
    along: number
    // on the way to the first point: how far it still was, in mm. The file does not say where that way starts, and it
    // can lead over any line of the path
    toStart?: number
    // the same up or down, once it is above or below that point
    toHeight?: number
    // the tool was not followed all the time, and several moves lead over its place
    isGuess?: boolean
}

// along: kept while the tool is elsewhere
const progressAt = (path: Toolpath, tool: Place, index: number, before?: Progress): Progress => {
    const { along, sideways } = closestOnMove(path, index, tool)
    const isSameMove = before?.index == index
    if (sideways > sidewaysTolerance) return { index, along: isSameMove ? before.along : 0 }
    return { index, along: isSameMove ? Math.max(along, before.along) : along }
}

// before: the last answer in this job; undefined: it has just started
const followTool = (path: Toolpath, percent: number, tool: Place, before?: Progress): Progress => {
    const toStart = Math.hypot(tool[0] - (path.x[0] ?? 0), tool[1] - (path.y[0] ?? 0))
    const isAbove = toStart <= sidewaysTolerance
    // a height that is not known counts as reached
    const toHeight = isAbove ? Math.abs(tool[2] - (path.z[0] ?? NaN)) : undefined
    // farther away than before: it was there between two reports
    const isCloser = (now: number, last = Infinity): boolean => now < last + sidewaysTolerance
    const isOnTheWay =
        (!before || before.toStart != undefined) &&
        isCloser(toStart, before?.toStart) &&
        (toHeight == undefined || (toHeight > sidewaysTolerance && isCloser(toHeight, before?.toHeight)))
    if (isOnTheWay)
        return {
            index: 0,
            along: 0,
            toStart: Math.min(toStart, before?.toStart ?? toStart),
            toHeight: toHeight && Math.min(toHeight, before?.toHeight ?? toHeight),
        }
    return progressAt(path, tool, findToolIndex(path, percent, tool, before?.index, before?.along), before)
}

// What is known about the tool's way in a job
interface Tracked {
    toolpath: Toolpath
    startedAt?: number
    // of the last report
    at: number
    tool: Place
    progress: Progress
}

// To be called with every report of a job, also while nothing shows it: what was missed cannot be told later.
// before: the last answer
const trackJob = (
    before: Tracked | undefined,
    toolpath: Toolpath,
    job: Pick<Job, "startedAt" | "lastSeen" | "percent" | "isRead" | "loops">,
    tool: Place
): Tracked | undefined => {
    const { startedAt, lastSeen: at, loops } = job
    const known = before?.toolpath == toolpath && before.startedAt == startedAt ? before : undefined
    // after a jump back in the file, the percentage does not tell the place any more
    if (loops || isNaN(tool[0]) || isNaN(tool[1])) return known
    const percent = job.isRead ? 100 : job.percent
    const isFollowed = known ? at - known.at < longestGap : startedAt != undefined && at - startedAt < startTime
    const last = known?.progress
    const locate = (): Progress => {
        if (isFollowed && !last?.isGuess) return followTool(toolpath, percent, tool, last)
        // a guess can be too far
        const only = findOnlyIndex(toolpath, percent, tool, last?.isGuess ? 0 : (last?.index ?? 0))
        if (only != undefined) return progressAt(toolpath, tool, only)
        const guess = isFollowed
            ? followTool(toolpath, percent, tool, last)
            : progressAt(toolpath, tool, findLatestIndex(toolpath, percent, tool, last?.index ?? 0))
        return { ...guess, isGuess: true }
    }
    return { toolpath, startedAt, at, tool, progress: locate() }
}

// Number of the line in the file that the tool is on. While it stands, that is the line of its last move: a dwell, a tool
// change or a spindle start has no place in the path. undefined: not known, and then no line is better than a wrong one
const lineAt = ({ toolpath, tool, progress }: Tracked): number | undefined => {
    const { index, along, isGuess } = progress
    // a part that is missing can lead over the same places. 0: on the way to the start
    if (toolpath.isPartial || isGuess || index < 1) return undefined
    // elsewhere, as in a macro that the file calls
    if (!isOnMove(toolpath, index, tool)) return undefined
    return toolpath.line[along <= heightTolerance ? index - 1 : index]
}

export { findToolIndex, followTool, lineAt, placeOnMove, trackJob }
export type { Progress, Tracked }
