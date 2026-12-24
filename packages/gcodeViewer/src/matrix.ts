/*
 matrix.ts - vectors and 4x4 matrices for WebGL
*/
type Vector = [number, number, number]
// prettier-ignore
type Matrix = [
    number, number, number, number, number, number, number, number,
    number, number, number, number, number, number, number, number,
]

const at = (matrix: Matrix, index: number): number => matrix[index] as number

// Function to calculate the cross product of two vectors
function vec3_cross(a: Vector, b: Vector): Vector {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

// Function to normalize a vector
function vec3_normalize(v: Vector): Vector {
    let length = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
    return [v[0] / length, v[1] / length, v[2] / length]
}

// Function to create a rotation matrix
function createRotationMatrix(angle: number, axis: Vector): Matrix {
    let c = Math.cos(angle)
    let s = Math.sin(angle)
    let t = 1 - c
    let [x, y, z] = axis
    let tx = t * x,
        ty = t * y

    return [
        tx * x + c,
        tx * y - s * z,
        tx * z + s * y,
        0,
        tx * y + s * z,
        ty * y + c,
        ty * z - s * x,
        0,
        tx * z - s * y,
        ty * z + s * x,
        t * z * z + c,
        0,
        0,
        0,
        0,
        1,
    ]
}

// Function to create a translation matrix
function createTranslationMatrix(tx: number, ty: number, tz: number): Matrix {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, tx, ty, tz, 1]
}

//Create a 4x4 identity matrix
function createIdentityMatrix(): Matrix {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
}

// Function to multiply two matrices together
function multiplyMatrices(a: Matrix, b: Matrix): Matrix {
    let result = createIdentityMatrix()
    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
            result[i * 4 + j] =
                at(a, i * 4) * at(b, j) +
                at(a, i * 4 + 1) * at(b, 4 + j) +
                at(a, i * 4 + 2) * at(b, 8 + j) +
                at(a, i * 4 + 3) * at(b, 12 + j)
        }
    }
    return result
}

// Function to create a perspective matrix
function perspectiveMatrix(fieldOfViewInRadians: number, aspect: number, near: number, far: number): Matrix {
    let f = Math.tan(Math.PI * 0.5 - 0.5 * fieldOfViewInRadians)
    let rangeInv = 1.0 / (near - far)

    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (near + far) * rangeInv, -1, 0, 0, near * far * rangeInv * 2, 0]
}

export {
    createIdentityMatrix,
    createRotationMatrix,
    createTranslationMatrix,
    multiplyMatrices,
    perspectiveMatrix,
    vec3_cross,
    vec3_normalize,
}
export type { Matrix, Vector }
