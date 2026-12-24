/*
 tubes.ts - the triangles of the drawing: each move is a tube with eight sides
*/
import { vec3_cross, vec3_normalize } from "./matrix"
import type { Vector } from "./matrix"
import type { Move, MoveType, Point } from "./toolpath"

// The triangles of some layers, as large as one buffer of the graphics card should be
interface Batch {
    vertices: number[]
    colors: number[]
    normals: number[]
    layerStarts: LayerStart[]
}

// Where the triangles of a layer start. Layers without any are left out
interface LayerStart {
    layer: number
    vertex: number
}

const maxVertices = 1000000
const sides = 8
// mm
const widths: Record<MoveType, number> = { extrude: 0.4, move: 0.1, retract: 0.1 }
// not from the theme, or a large file would have to be loaded again after a change: readable on light and dark
const colors: Record<MoveType, number[]> = { extrude: [0, 1, 1, 1], move: [0.3, 0.5, 1, 1], retract: [1, 0, 0, 1] }

const createBatch = (): Batch => ({ vertices: [], colors: [], normals: [], layerStarts: [] })

const add = ({ x, y, z }: Point, [dx, dy, dz]: Vector, length: number): Vector => [
    x + dx * length,
    y + dy * length,
    z + dz * length,
]

const addTube = (batch: Batch, { start, end, type, layer }: Move): void => {
    if (batch.layerStarts.at(-1)?.layer != layer) batch.layerStarts.push({ layer, vertex: batch.vertices.length / 3 })
    const direction = vec3_normalize([end.x - start.x, end.y - start.y, end.z - start.z])
    // two directions across the tube
    const across = vec3_normalize(vec3_cross(direction, Math.abs(direction[1]) < 0.99 ? [0, 1, 0] : [1, 0, 0]))
    const up = vec3_cross(direction, across)
    const outwards = (side: number): Vector => {
        const angle = (side / sides) * 2 * Math.PI
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
        return [across[0] * cos + up[0] * sin, across[1] * cos + up[1] * sin, across[2] * cos + up[2] * sin]
    }
    // stored in one byte each
    const normalOf = (vector: Vector): number[] => vec3_normalize(vector).map((value) => Math.round(value * 127))

    const radius = widths[type] / 2
    for (let side = 0; side < sides; side++) {
        const [from, to] = [outwards(side), outwards(side + 1)]
        const [v1, v2] = [add(start, from, radius), add(start, to, radius)]
        const [v3, v4] = [add(end, from, radius), add(end, to, radius)]
        batch.vertices.push(...v1, ...v2, ...v3, ...v2, ...v3, ...v4)
        const [n1, n2] = [normalOf(from), normalOf(to)]
        batch.normals.push(...n1, ...n2, ...n1, ...n2, ...n1, ...n2)
        for (let vertex = 0; vertex < 6; vertex++) batch.colors.push(...colors[type])
    }
}

// With pauses, so that the page still reacts. onProgress: 0 to 1
const createTubes = async (moves: Move[], onProgress: (done: number) => void): Promise<Batch[]> => {
    const batches: Batch[] = []
    let batch = createBatch()
    const pauseEvery = Math.max(1, Math.floor(moves.length / 100))
    for (const [index, move] of moves.entries()) {
        addTube(batch, move)
        if (batch.vertices.length >= maxVertices || index == moves.length - 1) {
            batches.push(batch)
            batch = createBatch()
        }
        if ((index + 1) % pauseEvery == 0) {
            onProgress((index + 1) / moves.length)
            await new Promise((resolve) => setTimeout(resolve, 0))
        }
    }
    return batches
}

export { createTubes }
export type { LayerStart }
