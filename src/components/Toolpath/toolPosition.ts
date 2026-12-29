/*
 toolPosition.ts - how far along its path the tool is

 FluidNC reports how much of the file it has read. That is ahead of the motion by the moves it has planned already, so
 the move that the tool is on is looked for among the last ones before it.
*/
import { moveKind } from "./parseGcode"
import type { Toolpath } from "./parseGcode"

// more than FluidNC plans ahead; an arc of the file is several points
const lookBack = 600
// in mm, how far the tool may be from its line: arcs are drawn as short lines, and the motors move in steps
const sidewaysTolerance = 0.1
// in mm, less than between two depths
const heightTolerance = 0.02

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

// Where the move that ends in this point is closest to the tool. part: 0 at its start, 1 at its end. sideways and height:
// how far the tool is from there
const closestOnMove = (
    { x, y, z }: Toolpath,
    index: number,
    [toolX, toolY, toolZ]: [number, number, number]
): { part: number; sideways: number; height: number } => {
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
        sideways: Math.hypot(fromX - part * alongX, fromY - part * alongY),
        // a height that is not known counts as right
        height: isNaN(height) ? 0 : height,
    }
}

// How far the move that ends in this point is done, seen from above. undefined: the tool is not on it, as in a macro
// that the file calls
const placeOnMove = (path: Toolpath, index: number, tool: [number, number, number]): [number, number] | undefined => {
    const { part, sideways } = closestOnMove(path, index, tool)
    if (sideways > sidewaysTolerance) return undefined
    const between = (list: Float32Array): number => {
        const start = list[index - 1] ?? 0
        return start + part * ((list[index] ?? 0) - start)
    }
    return [between(path.x), between(path.y)]
}

// Index of the point that the tool is moving to: all before it is done. done: the last answer in this job.
// Of the moves under the tool it is the one at its height, and of those the first: a line can be cut twice, or cross
// another. Too early an answer is made up for by the next one, too late a one stays
const findToolIndex = (path: Toolpath, percent: number, tool: [number, number, number], done = 0): number => {
    const last = Math.min(path.count - 1, pointAfter(path, (path.size * percent) / 100))
    // the tool can be elsewhere, as in a macro that the file calls
    let best = done
    let bestHeight = Infinity
    for (let index = Math.max(1, done, last - lookBack + 1); index <= last; index++) {
        if (path.kind[index] == moveKind.none) continue
        const { sideways, height } = closestOnMove(path, index, tool)
        if (sideways <= sidewaysTolerance && height < bestHeight - heightTolerance) {
            best = index
            bestHeight = height
        }
    }
    return best
}

interface Progress {
    // of the point that the tool is moving to: all before it is done
    index: number
    // on the way to the first point: how far it still was, in mm. The file does not say where that way starts, and it
    // can lead over any line of the path
    toStart?: number
}

// before: the last answer in this job; undefined: it has just started
const followTool = (path: Toolpath, percent: number, tool: [number, number, number], before?: Progress): Progress => {
    const toStart = Math.hypot(tool[0] - (path.x[0] ?? 0), tool[1] - (path.y[0] ?? 0))
    // farther away than before: it was there between two reports
    const isOnTheWay =
        toStart > sidewaysTolerance &&
        (!before || (before.toStart != undefined && toStart < before.toStart + sidewaysTolerance))
    if (isOnTheWay) return { index: 0, toStart: Math.min(toStart, before?.toStart ?? toStart) }
    return { index: findToolIndex(path, percent, tool, before?.index) }
}

export { findToolIndex, followTool, placeOnMove }
export type { Progress }
