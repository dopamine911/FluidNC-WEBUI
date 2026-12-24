/*
 toolpath.ts - reads a G-code file of a 3D printer into the moves that are drawn
*/
interface Point {
    x: number
    y: number
    z: number
}

type MoveType = "extrude" | "retract" | "move"

interface Move {
    // in the axes of the drawing: x is the machine's Y, y its Z, z its X
    start: Point
    end: Point
    type: MoveType
    // counted from 0, at each new height
    layer: number
}

interface Toolpath {
    moves: Move[]
    layerCount: number
    // mm: the longest side of the box around it, from 0 if it is on the positive side
    size: number
}

const chunkSize = 8192

const toDrawing = ({ x, y, z }: Point): Point => ({ x: y, y: z, z: x })

const createParser = (isXYInverted: boolean) => {
    const moves: Move[] = []
    const min: Point = { x: Infinity, y: Infinity, z: Infinity }
    const max: Point = { x: -Infinity, y: -Infinity, z: -Infinity }
    let last: Point = { x: 0, y: 0, z: 0 }
    let layer = -1
    let layerZ = -Infinity

    const readLine = (line: string): void => {
        const command = line.trim()
        const isHoming = command.startsWith("G28")
        if (!isHoming && !command.startsWith("G0") && !command.startsWith("G1")) return

        const words: Partial<Record<string, number>> = {}
        for (const word of line.split(" ")) {
            const letter = word[0] ?? ""
            const value = isHoming ? 0 : parseFloat(word.substring(1))
            if ("XYZE".includes(letter) && letter && !Number.isNaN(value)) words[letter] ??= value
        }
        const { X, Y, Z, E } = words
        const isHomingAll = isHoming && X == undefined && Y == undefined && Z == undefined
        const next: Point = isHomingAll ? { x: 0, y: 0, z: 0 } : { x: X ?? last.x, y: Y ?? last.y, z: Z ?? last.z }

        if (next.z !== last.z && Math.abs(next.z - layerZ) > 0.001) {
            layerZ = next.z
            layer++
        }
        for (const axis of ["x", "y", "z"] as const) {
            min[axis] = Math.min(min[axis], next[axis])
            max[axis] = Math.max(max[axis], next[axis])
        }
        // lines exactly along an axis are not drawn properly
        if (!isXYInverted) {
            if (last.x == next.x) next.x += 0.00001
            if (last.y == next.y) next.y += 0.00001
        }
        if (isHomingAll || X != undefined || Y != undefined || Z != undefined) {
            const type = isHoming || E == undefined ? "move" : E > 0 ? "extrude" : "retract"
            moves.push({ start: toDrawing(last), end: toDrawing(next), type, layer })
        }
        last = next
    }

    const finish = (): Toolpath => ({
        moves,
        layerCount: layer + 1,
        size: Math.max(
            ...(["x", "y", "z"] as const).map((axis) => max[axis] - min[axis] + (min[axis] > 0 ? min[axis] : 0))
        ),
    })
    return { readLine, finish }
}

// onProgress: 0 to 1
const readToolpath = async (
    file: File,
    isXYInverted: boolean,
    onProgress: (done: number) => void
): Promise<Toolpath> => {
    const { readLine, finish } = createParser(isXYInverted)
    let unfinishedLine = ""
    for (let offset = 0; offset < file.size; offset += chunkSize) {
        const lines = (unfinishedLine + (await file.slice(offset, offset + chunkSize).text())).split("\n")
        unfinishedLine = lines.pop() ?? ""
        lines.forEach(readLine)
        onProgress(Math.min(1, (offset + chunkSize) / file.size))
    }
    readLine(unfinishedLine)
    return finish()
}

export { readToolpath }
export type { Move, MoveType, Point, Toolpath }
