/*
 camera.ts - from where the drawing is seen: the view buttons, turning, moving and zooming
*/
import { createRotationMatrix, createTranslationMatrix, multiplyMatrices, vec3_normalize } from "./matrix"
import type { Matrix, Vector } from "./matrix"
import { settings } from "./settings"
import { initialCameraDistance, viewMatrices } from "./views"
import type { ViewName } from "./views"

const minZoom = 0.1
const maxZoom = 15
const zoomStep = 0.1
// radians per pixel
const turnSpeed = 0.005
const panSpeed = 0.5

let camera: Matrix = [...viewMatrices.front.normal]
let zoom = 1

const getCamera = (): Matrix => camera

const mirroredViews: Partial<Record<ViewName, ViewName>> = {
    front: "back",
    back: "front",
    right: "left",
    left: "right",
}

// side: of the grid, in mm. The cube over the grid is in the middle of each view
const setView = (view: ViewName, side: number): void => {
    zoom = 1
    const name = (settings.invertFrontBack && mirroredViews[view]) || view
    const { normal, inverted } = viewMatrices[name]
    const half = side / 2
    camera = multiplyMatrices(settings.invertXY ? inverted : normal, createTranslationMatrix(-half, -half, -half))
    // the far side of the cube faces the camera
    const isFromBehind = ["back", "right", "bottom"].includes(name)
    camera[14] = -initialCameraDistance + (isFromBehind ? side : 0)
    if (settings.invertXY) {
        if (name == "back" || name == "left") camera[12] += side
        if (name == "top") camera[13] = half
        if (name == "bottom") camera[13] = -half
    } else {
        if (name != "back") camera[12] = name == "left" ? -half : half
        if (name == "top") camera[13] = half
        if (name == "bottom") camera[13] = -half
    }
}

// The axes of the screen, as directions in the drawing
const rightAxis = (): Vector => vec3_normalize([camera[0], camera[4], camera[8]])
const upAxis = (): Vector => vec3_normalize([camera[1], camera[5], camera[9]])

const applyAroundCenter = (steps: Matrix[], side: number): void => {
    const half = side / 2
    camera = multiplyMatrices(createTranslationMatrix(half, half, half), camera)
    for (const step of steps) camera = multiplyMatrices(step, camera)
    camera = multiplyMatrices(createTranslationMatrix(-half, -half, -half), camera)
}

const turnSideways = (radians: number, side: number): void =>
    applyAroundCenter([createRotationMatrix(radians, upAxis())], side)

// deltaX, deltaY: how far the pointer moved, in pixels
const turn = (deltaX: number, deltaY: number, side: number): void =>
    applyAroundCenter(
        [createRotationMatrix(-deltaX * turnSpeed, upAxis()), createRotationMatrix(-deltaY * turnSpeed, rightAxis())],
        side
    )

const pan = (deltaX: number, deltaY: number): void => {
    camera[12] += deltaX * panSpeed
    camera[13] -= deltaY * panSpeed
}

// direction: 1 nearer, -1 further. pointer: from the middle of the canvas, -1 to 1
const zoomBy = (direction: number, pointer: { x: number; y: number }, side: number): void => {
    const previous = zoom
    zoom = Math.max(minZoom, Math.min(zoom + direction * zoomStep, maxZoom))
    const factor = zoom / previous
    // prettier-ignore
    applyAroundCenter([[
        factor, 0, 0, 0,
        0, factor, 0, 0,
        0, 0, factor, 0,
        0, 0, 0, 1,
    ]], side)
    if (!settings.enableSmartZoom) return
    const shift = (1 - factor) * camera[14]
    camera[12] += pointer.x * shift
    camera[13] += pointer.y * shift
}

export { getCamera, pan, setView, turn, turnSideways, zoomBy }
