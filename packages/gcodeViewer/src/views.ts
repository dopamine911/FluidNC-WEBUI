/*
 views.ts - the camera for each view button. inverted: for the setting "Invert X/Y"
*/
import type { Matrix } from "./matrix"

const viewNames = ["front", "back", "left", "right", "top", "bottom"] as const
type ViewName = (typeof viewNames)[number]

const initialCameraDistance = 500

const viewMatrices: Record<ViewName, { normal: Matrix; inverted: Matrix }> = {
    front: {
        normal: [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, -initialCameraDistance, 1],
        inverted: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -initialCameraDistance, 1],
    },
    back: {
        normal: [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, initialCameraDistance, 1],
        inverted: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, initialCameraDistance, 1],
    },
    right: {
        normal: [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, initialCameraDistance, 0, 0, 1],
        inverted: [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, -initialCameraDistance, 1],
    },
    left: {
        normal: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -initialCameraDistance, 0, 0, 1],
        inverted: [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, -initialCameraDistance, 1],
    },
    bottom: {
        normal: [0, 1, 0, 0, 0, 0, -1, 0, -1, 0, 0, 0, 0, 0, initialCameraDistance, 1],
        inverted: [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, initialCameraDistance, 0, 1],
    },
    top: {
        normal: [0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 0, -initialCameraDistance, 1],
        inverted: [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, -initialCameraDistance, 0, 1],
    },
}

export { initialCameraDistance, viewMatrices, viewNames }
export type { ViewName }
