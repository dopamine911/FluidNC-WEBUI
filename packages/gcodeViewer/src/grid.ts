/*
 grid.ts - the floor grid, the three axes and their letters

 In the drawing x is the machine's Y, y its Z and z its X; with "Invert X/Y" x is X and z is Y.
*/
import { themeRgb } from "@fluidnc-webui/extension-kit"
import { createBuffer, createProgram, gl, bindColors, bindPositions, selectProgram } from "./gl"
import type { Matrix, Vector } from "./matrix"
import { settings } from "./settings"
import { gridFragmentShader, gridVertexShader } from "./shaders"

interface Shape {
    positions: WebGLBuffer
    colors: WebGLBuffer
    vertexCount: number
}

type Color = [number, number, number, number]

const step = 10
const axisThickness = 0.5
// from the theme, set by createGrid()
let red: Color
let green: Color
let blue: Color
let grey: Color

let program: WebGLProgram | null = null
// each a set of lines
let lineShapes: Shape[] = []
let axes: (Shape & { indices: WebGLBuffer; indexCount: number }) | null = null

const createGridProgram = (): boolean => {
    program = createProgram(gridVertexShader, gridFragmentShader, ["grid_aVertexPosition", "grid_aVertexColor"])
    return program != null
}

const readColors = (): void => {
    red = [...themeRgb("--color-error", "red"), 1]
    green = [...themeRgb("--color-success", "green"), 1]
    blue = [...themeRgb("--color-info", "blue"), 1]
    // the text colour, a quarter of it
    const [text, background] = [themeRgb("--color-base-content", "black"), themeRgb("--color-base-100", "white")]
    const mix = (i: 0 | 1 | 2): number => background[i] + (text[i] - background[i]) / 4
    grey = [mix(0), mix(1), mix(2), 1]
}

const createShape = (positions: number[], colorOf: (vertex: number) => Color): Shape => {
    const vertexCount = positions.length / 3
    const colors = Array.from({ length: vertexCount }, (_, vertex) => colorOf(vertex)).flat()
    return {
        positions: createBuffer(new Float32Array(positions)),
        colors: createBuffer(new Float32Array(colors)),
        vertexCount,
    }
}

const deleteShape = ({ positions, colors }: Shape): void => {
    gl.deleteBuffer(positions)
    gl.deleteBuffer(colors)
}

const gridLines = (side: number): number[] => {
    const lines: number[] = []
    for (let i = 0; i <= side; i += step) lines.push(0, 0, i, side, 0, i, i, 0, 0, i, 0, side)
    return lines
}

// A long box along one axis of the drawing: its corners go around the axis, each at the start and at the end
const axisBox = (axis: 0 | 1 | 2, side: number): number[] => {
    const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
    ] as const
    return corners.flatMap(([a, b]) =>
        [0, side].flatMap((along) => {
            const position = [a * axisThickness, b * axisThickness]
            position.splice(axis, 0, along)
            return position
        })
    )
}
// the triangles of one box
const boxIndices = [0, 1, 2, 2, 1, 3, 2, 3, 6, 6, 3, 7, 4, 5, 6, 6, 5, 7, 0, 4, 1, 1, 4, 5]

// Lines of the letters, flat, in a square of the given size
const letterX = (size: number): Vector[] => [
    [0, 0, 0],
    [size, size, 0],
    [0, size, 0],
    [size, 0, 0],
]
const letterY = (size: number): Vector[] => {
    const half = size / 2
    return [
        [0, 0, half],
        [half, 0, 0],
        [size, 0, half],
        [half, 0, 0],
        [half, 0, 0],
        [half, 0, -half],
    ]
}
const letterZ = (size: number, isMirrored: boolean): Vector[] => {
    const [left, right] = isMirrored ? [size, 0] : [0, size]
    return [
        [left, 0, 0],
        [right, 0, 0],
        [right, 0, 0],
        [left, 0, size],
        [left, 0, size],
        [right, 0, size],
    ]
}

// Each letter at the end of its axis, turned so that it can be read from the front
const createLabels = (side: number): Shape[] => {
    const size = side * 0.05
    const label = (color: Color, letter: Vector[], place: (point: Vector) => Vector): Shape =>
        createShape(letter.flatMap(place), () => color)
    if (settings.invertXY)
        return [
            label(red, letterX(size), ([a, b, c]) => [a + side + size / 4, b - size / 2, c]),
            label(green, letterY(size), ([a, b, c]) => [a - size - 10, c, b + side + (side * 0.06) / 2]),
            label(blue, letterZ(size, settings.invertFrontBack), ([a, b, c]) => [a - size / 2, side * 1.07 - c, b]),
        ]
    return [
        label(green, letterY(size), ([a, b, c]) => [b + side + size / 4, c, a - size]),
        label(red, letterX(size), ([a, b, c]) => [c, a - size / 4, b + side + size / 2]),
        label(blue, letterZ(size, settings.invertFrontBack), ([a, b, c]) => [b, c + side + size / 2, a - size / 2]),
    ]
}

// side: mm. Again after a change of the size, the settings or the theme
const createGrid = (side: number): void => {
    readColors()
    lineShapes.forEach(deleteShape)
    if (axes) {
        deleteShape(axes)
        gl.deleteBuffer(axes.indices)
    }
    lineShapes = [createShape(gridLines(side), () => grey), ...createLabels(side)]

    // along x, z and y of the drawing
    const positions = [...axisBox(0, side), ...axisBox(2, side), ...axisBox(1, side)]
    const axisColors = settings.invertXY ? [red, green, blue] : [green, red, blue]
    const indices = [0, 8, 16].flatMap((first) => boxIndices.map((index) => first + index))
    axes = {
        ...createShape(positions, (vertex) => axisColors[Math.floor(vertex / 8)] ?? blue),
        indices: createBuffer(new Uint16Array(indices), gl.ELEMENT_ARRAY_BUFFER),
        indexCount: indices.length,
    }
}

const bindShape = ({ positions, colors }: Shape): void => {
    bindPositions(positions)
    bindColors(colors)
}

const drawGrid = (projection: Matrix, camera: Matrix): void => {
    if (!program || !axes) return
    selectProgram(program, false)
    gl.uniformMatrix4fv(gl.getUniformLocation(program, "grid_uPMatrix"), false, projection)
    gl.uniformMatrix4fv(gl.getUniformLocation(program, "grid_uMVMatrix"), false, camera)
    for (const shape of lineShapes) {
        bindShape(shape)
        gl.drawArrays(gl.LINES, 0, shape.vertexCount)
    }
    bindShape(axes)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, axes.indices)
    gl.drawElements(gl.TRIANGLES, axes.indexCount, gl.UNSIGNED_SHORT, 0)
}

export { createGrid, createGridProgram, drawGrid }
