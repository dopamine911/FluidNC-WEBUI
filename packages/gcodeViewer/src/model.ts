/*
 model.ts - the toolpath on the graphics card, and which of its layers are shown
*/
import { createBuffer, createProgram, gl, bindColors, bindNormals, bindPositions, selectProgram } from "./gl"
import type { Matrix } from "./matrix"
import { settings } from "./settings"
import { gcodeFragmentShader, gcodeVertexShader } from "./shaders"
import type { Move, Point } from "./toolpath"
import { createTubes } from "./tubes"

interface Part {
    firstLayer: number
    lastLayer: number
    positions: WebGLBuffer
    colors: WebGLBuffer
    normals: WebGLBuffer
    vertexCount: number
}

// From and to a layer, both included
interface LayerRange {
    first: number
    last: number
}

let program: WebGLProgram | null = null
let parts: Part[] = []

const createModelProgram = (): boolean => {
    const names = ["gcode_aVertexPosition", "gcode_aVertexColor", "gcode_aVertexNormal"]
    program = createProgram(gcodeVertexShader, gcodeFragmentShader, names)
    return program != null
}

// With "Invert X/Y" x of the drawing is X and z is Y
const place = (point: Point): Point => (settings.invertXY ? { x: point.z, y: point.y, z: point.x } : point)

// Loads all layers; drawModel() chooses. onProgress: 0 to 1
const createModel = async (moves: Move[], onProgress: (done: number) => void): Promise<void> => {
    for (const { positions, colors, normals } of parts)
        for (const buffer of [positions, colors, normals]) gl.deleteBuffer(buffer)
    parts = []
    const shown = moves
        .filter(({ type, layer }) => (settings.showTravels || type == "extrude") && layer >= 0)
        .map((move) => ({ ...move, start: place(move.start), end: place(move.end) }))
    for (const { vertices, colors, normals, firstLayer, lastLayer } of await createTubes(shown, onProgress))
        parts.push({
            firstLayer,
            lastLayer,
            positions: createBuffer(new Float32Array(vertices)),
            colors: createBuffer(new Float32Array(colors)),
            normals: createBuffer(new Int8Array(normals)),
            vertexCount: vertices.length / 3,
        })
}

const hasModel = (): boolean => parts.length > 0

// side: of the grid, in mm; the light stands next to it
const drawModel = (projection: Matrix, camera: Matrix, side: number, range: LayerRange): void => {
    if (!program || !hasModel()) return
    selectProgram(program, true)
    const uniform = (name: string) => (program ? gl.getUniformLocation(program, name) : null)
    gl.uniformMatrix4fv(uniform("gcode_uPMatrix"), false, projection)
    gl.uniformMatrix4fv(uniform("gcode_uMVMatrix"), false, camera)
    const light = settings.invertXY ? [-2 * side, -side, side] : [2 * side, -side, side * 2]
    gl.uniform3fv(uniform("gcode_uLightPosition"), light)
    gl.uniform3fv(uniform("gcode_uAmbientColor"), [0.2, 0.2, 0.2])
    gl.uniform3fv(uniform("gcode_uDiffuseColor"), [0.8, 0.8, 0.8])

    for (const { firstLayer, lastLayer, positions, colors, normals, vertexCount } of parts) {
        if (lastLayer < range.first || firstLayer > range.last) continue
        // about where a layer starts, as if all layers of the part had the same number of triangles
        const vertexOf = (layer: number): number => ((layer - firstLayer) / (lastLayer - firstLayer + 1)) * vertexCount
        const start = firstLayer < range.first ? Math.floor(vertexOf(range.first)) : 0
        const end = lastLayer > range.last ? Math.ceil(vertexOf(range.last + 1)) : vertexCount
        bindPositions(positions, start)
        bindNormals(normals, start)
        bindColors(colors, start)
        gl.drawArrays(gl.TRIANGLES, 0, end - start)
    }
}

export { createModel, createModelProgram, drawModel, hasModel }
export type { LayerRange }
