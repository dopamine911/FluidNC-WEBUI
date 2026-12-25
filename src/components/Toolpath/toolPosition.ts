/*
 toolPosition.ts - how far along its path the tool is

 FluidNC reports how much of the file it has read. That is ahead of the motion by the moves it has planned already, so
 the place on the path that is closest to the tool is looked for among the last moves before it.
*/
import { moveKind } from "./parseGcode"
import type { Toolpath } from "./parseGcode"

// more than FluidNC plans ahead; an arc of the file is several points
const lookBack = 600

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

// Square of the distance from the tool to the line that ends in this point
const distanceTo = ({ x, y, z }: Toolpath, index: number, tool: [number, number, number]): number => {
    const lists = [x, y, z]
    const start = lists.map((list) => list[index - 1] ?? NaN)
    const end = lists.map((list) => list[index] ?? NaN)
    // a height that is not known counts as right
    const known = [0, 1, 2].filter((i) => !isNaN(start[i] ?? NaN) && !isNaN(end[i] ?? NaN) && !isNaN(tool[i] ?? NaN))
    const along = known.map((i) => (end[i] ?? 0) - (start[i] ?? 0))
    const from = known.map((i) => (tool[i] ?? 0) - (start[i] ?? 0))
    const lengthSquared = along.reduce((sum, value) => sum + value * value, 0)
    const dot = along.reduce((sum, value, i) => sum + value * (from[i] ?? 0), 0)
    const part = lengthSquared > 0 ? Math.min(1, Math.max(0, dot / lengthSquared)) : 0
    return from.reduce((sum, value, i) => sum + (value - part * (along[i] ?? 0)) ** 2, 0)
}

// Index of the point that the tool is moving to: all before it is done
const findToolIndex = (path: Toolpath, percent: number, tool: [number, number, number]): number => {
    const last = Math.min(path.count - 1, pointAfter(path, (path.size * percent) / 100))
    let best = Math.max(0, last)
    let bestDistance = Infinity
    for (let index = last; index > Math.max(0, last - lookBack); index--) {
        if (path.kind[index] == moveKind.none) continue
        const distance = distanceTo(path, index, tool)
        // the later one of two equal places, such as a corner
        if (distance < bestDistance - 1e-6) {
            best = index
            bestDistance = distance
        }
    }
    return best
}

export { findToolIndex }
