/*
 map.ts - the map of the work area on the canvas, and the cursor on it

 Two kinds of coordinates: pixels of the canvas, and mm of the machine. The colours and fonts are CSS variables of the
 canvas (style.css).
*/
import { canvas, container } from "./elements"
import { settings } from "./settings"

interface Point {
    x: number
    y: number
}

const ctx = canvas.getContext("2d") as CanvasRenderingContext2D
const labelPaddingLeft = 10
const labelPaddingTop = 20

// around the map, for the labels; from the width of the longest one
let margin = 40
// px. The last place on the map, also while the pointer is beside it
let cursor: Point = { x: 0, y: 0 }
let isPointerOnMap = false
// mm: the marked spot
let target: Point | null = null

const cssValue = (name: string): string => getComputedStyle(canvas).getPropertyValue(name)
const format = (value: number): string => value.toFixed(settings.gotoprecision)

const setTarget = (spot: Point | null): void => {
    target = spot
}

// The spot under the cursor, if the pointer is on the map
const spotAtCursor = (): Point | null => (isPointerOnMap ? toMachine(cursor) : null)

const toMachine = ({ x, y }: Point): Point => {
    const { gotoxmin, gotoxmax, gotoymin, gotoymax } = settings
    const width = canvas.width - margin * 2
    const height = canvas.height - margin * 2
    return {
        x: ((x - margin) / width) * (gotoxmax - gotoxmin) + gotoxmin,
        y: ((height - (y - margin)) / height) * (gotoymax - gotoymin) + gotoymin,
    }
}

const toCanvas = ({ x, y }: Point): Point => {
    const { gotoxmin, gotoxmax, gotoymin, gotoymax } = settings
    return {
        x: margin + ((x - gotoxmin) / (gotoxmax - gotoxmin)) * (canvas.width - margin * 2),
        y: canvas.height - margin - ((y - gotoymin) / (gotoymax - gotoymin)) * (canvas.height - margin * 2),
    }
}

const updateMargin = (): void => {
    ctx.font = cssValue("--axis-label-font-step")
    margin = Math.ceil(ctx.measureText(format(settings.gotoxmax)).width) + labelPaddingLeft * 2
    cursor = { x: margin, y: margin }
}

const line = (x1: number, y1: number, x2: number, y2: number): void => {
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
}

const drawAxes = (): void => {
    const { gotoxmin, gotoxmax, gotoxsteps, gotoymin, gotoymax, gotoysteps } = settings
    const right = canvas.width - margin
    const bottom = canvas.height - margin
    ctx.font = cssValue("--axis-label-font-step")
    ctx.fillStyle = cssValue("--axis-label-font-step-color")
    ctx.strokeStyle = cssValue("--axis-color")
    line(margin, bottom, right, bottom)
    line(margin, margin, margin, bottom)
    for (let i = 0; i <= gotoxsteps; i++) {
        const x = margin + (i * (right - margin)) / gotoxsteps
        line(x, bottom - 5, x, bottom + 5)
        ctx.fillText(format(gotoxmin + (i * (gotoxmax - gotoxmin)) / gotoxsteps), x, bottom + labelPaddingTop)
    }
    for (let i = 0; i <= gotoysteps; i++) {
        const y = bottom - (i * (bottom - margin)) / gotoysteps
        line(margin - 5, y, margin + 5, y)
        ctx.fillText(format(gotoymin + (i * (gotoymax - gotoymin)) / gotoysteps), labelPaddingLeft, y)
    }
    ctx.font = cssValue("--axis-label-font")
    ctx.fillStyle = cssValue("--axis-label-font-color")
    ctx.fillText("X", right + 10, bottom + 5)
    ctx.fillText("Y", margin - 5, margin - 10)
}

const drawPositions = (): void => {
    const { x, y } = toMachine(cursor)
    ctx.font = cssValue("--positions-font")
    ctx.fillStyle = cssValue("--positions-font-color")
    ctx.fillText(`X: ${format(x)}, Y: ${format(y)}`, margin * 2, 20)
    if (!target) return
    ctx.font = cssValue("--last-click-font")
    ctx.fillStyle = cssValue("--last-click-font-color")
    ctx.fillText(`Xc: ${format(target.x)}, Yc: ${format(target.y)}`, margin * 2, 35)
}

const drawTarget = (): void => {
    if (!target) return
    const { x, y } = toCanvas(target)
    ctx.beginPath()
    ctx.arc(x, y, 5, 0, 2 * Math.PI)
    ctx.fillStyle = cssValue("--last-click-font-color")
    ctx.fill()
}

const drawMap = (): void => {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = cssValue("--background-color")
    ctx.fillRect(margin, margin, canvas.width - margin * 2, canvas.height - margin * 2)
    drawAxes()
    drawPositions()
    drawTarget()
}

const drawCrosshair = (): void => {
    ctx.strokeStyle = cssValue("--cursor-color")
    line(cursor.x, margin, cursor.x, canvas.height - margin)
    line(margin, cursor.y, canvas.width - margin, cursor.y)
}

// px, anywhere on the canvas. Beside the map the cursor stays where the pointer left it
const moveCursor = (pointer: Point): void => {
    const right = canvas.width - margin
    const bottom = canvas.height - margin
    const { x, y } = pointer
    if (x >= margin && x <= right && y >= margin && y <= bottom) {
        isPointerOnMap = true
        cursor = pointer
    } else if (isPointerOnMap) {
        isPointerOnMap = false
        cursor = {
            x: x < margin ? margin : x > right ? right : cursor.x,
            y: y < margin ? margin : y > bottom ? bottom : cursor.y,
        }
    }
    canvas.style.cursor = isPointerOnMap ? "none" : "default"
    drawMap()
    drawCrosshair()
}

// A square, as large as fits
const resizeMap = (): void => {
    const size = Math.min(container.clientWidth, container.clientHeight)
    canvas.width = size
    canvas.height = size
    updateMargin()
    drawMap()
}

export { drawCrosshair, drawMap, format, moveCursor, resizeMap, setTarget, spotAtCursor, updateMargin }
export type { Point }
