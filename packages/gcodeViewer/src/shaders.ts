/*
 shaders.ts - the programs for the graphics card: the grid with its axes, and the toolpath with light and shadow
*/
const gridVertexShader = `
    attribute vec3 grid_aVertexPosition;
    attribute vec4 grid_aVertexColor;
    uniform mat4 grid_uMVMatrix;
    uniform mat4 grid_uPMatrix;
    varying vec4 grid_vColor;
    void main(void) {
        gl_Position = grid_uPMatrix * grid_uMVMatrix * vec4(grid_aVertexPosition, 1.0);
        grid_vColor = grid_aVertexColor;
    }
`

const gridFragmentShader = `
    precision mediump float;
    varying vec4 grid_vColor;
    void main(void) {
        gl_FragColor = grid_vColor;
    }
`

const gcodeVertexShader = `
    attribute vec3 gcode_aVertexPosition;
    attribute vec3 gcode_aVertexNormal;
    attribute vec4 gcode_aVertexColor;

    uniform mat4 gcode_uMVMatrix;
    uniform mat4 gcode_uPMatrix;
    uniform vec3 gcode_uLightPosition;

    varying vec3 vNormal;
    varying vec3 vLightRay;
    varying vec4 vColor;

    void main(void) {
        vec4 vertex = gcode_uMVMatrix * vec4(gcode_aVertexPosition, 1.0);
        gl_Position = gcode_uPMatrix * vertex;

        vNormal = mat3(gcode_uMVMatrix) * gcode_aVertexNormal;
        vLightRay = gcode_uLightPosition - vertex.xyz;
        vColor = gcode_aVertexColor;
    }
`

const gcodeFragmentShader = `
    precision mediump float;

    varying vec3 vNormal;
    varying vec3 vLightRay;
    varying vec4 vColor;

    uniform vec3 gcode_uAmbientColor;
    uniform vec3 gcode_uDiffuseColor;

    void main(void) {
        vec3 L = normalize(vLightRay);
        vec3 N = normalize(vNormal);

        float lambertTerm = max(dot(N, L), 0.0);

        vec3 finalColor = gcode_uAmbientColor + lambertTerm * gcode_uDiffuseColor;

        gl_FragColor = vec4(finalColor * vColor.rgb, vColor.a);
    }
`

export { gcodeFragmentShader, gcodeVertexShader, gridFragmentShader, gridVertexShader }
