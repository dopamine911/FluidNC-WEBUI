/*
 gl.ts - the WebGL context of the canvas, and what both programs need from it
*/
// Set by openGl(), before anything else here is used
let gl: WebGLRenderingContext

// Places of the attributes, the same in every program
const attributes = { position: 0, color: 1, normal: 2 } as const

const openGl = (canvas: HTMLCanvasElement): boolean => {
    const context = canvas.getContext("webgl")
    if (!context) return false
    gl = context
    gl.clearColor(1, 1, 1, 1)
    gl.enable(gl.DEPTH_TEST)
    return true
}

const createShader = (type: GLenum, source: string): WebGLShader | null => {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source.trim())
    gl.compileShader(shader)
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
    console.error("Shader:", gl.getShaderInfoLog(shader))
    return null
}

// names: of the position, the color and, if there is one, the normal
const createProgram = (vertexSource: string, fragmentSource: string, names: string[]): WebGLProgram | null => {
    const vertexShader = createShader(gl.VERTEX_SHADER, vertexSource)
    const fragmentShader = createShader(gl.FRAGMENT_SHADER, fragmentSource)
    const program = gl.createProgram()
    if (!vertexShader || !fragmentShader || !program) return null
    gl.attachShader(program, vertexShader)
    gl.attachShader(program, fragmentShader)
    names.forEach((name, place) => gl.bindAttribLocation(program, place, name))
    gl.linkProgram(program)
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program
    console.error("Shader program:", gl.getProgramInfoLog(program))
    return null
}

const selectProgram = (program: WebGLProgram, hasNormals: boolean): void => {
    gl.useProgram(program)
    gl.enableVertexAttribArray(attributes.position)
    gl.enableVertexAttribArray(attributes.color)
    if (hasNormals) gl.enableVertexAttribArray(attributes.normal)
    else gl.disableVertexAttribArray(attributes.normal)
}

const createBuffer = (data: BufferSource, target: GLenum = gl.ARRAY_BUFFER): WebGLBuffer => {
    const buffer = gl.createBuffer()
    gl.bindBuffer(target, buffer)
    gl.bufferData(target, data, gl.STATIC_DRAW)
    return buffer
}

// firstVertex: where the drawing starts
const bindPositions = (buffer: WebGLBuffer, firstVertex = 0): void => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.vertexAttribPointer(attributes.position, 3, gl.FLOAT, false, 0, firstVertex * 12)
}
const bindColors = (buffer: WebGLBuffer, firstVertex = 0): void => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.vertexAttribPointer(attributes.color, 4, gl.FLOAT, false, 0, firstVertex * 16)
}
const bindNormals = (buffer: WebGLBuffer, firstVertex = 0): void => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.vertexAttribPointer(attributes.normal, 3, gl.BYTE, true, 0, firstVertex * 3)
}

export { createBuffer, createProgram, gl, openGl, bindColors, bindNormals, bindPositions, selectProgram }
