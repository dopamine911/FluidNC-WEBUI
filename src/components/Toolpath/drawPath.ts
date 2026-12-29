/*
 drawPath.ts - draws a toolpath from above on a canvas
*/
import type { AxisLimits } from "./limits"
import { moveKind } from "./parseGcode"
import type { Range, Toolpath } from "./parseGcode"
import { placeOnMove } from "./toolPosition"

// What the canvas shows: the place in its middle, in mm, and its scale
interface View {
    x: number
    y: number
    pixelsPerMm: number
}

interface Size {
    width: number
    height: number
}

const margin = 0.08
// a file that moves only up and down still gets a drawing, in mm
const leastExtent = 1
// px between two lines of the grid
const leastGridStep = 38

const fitView = ({ x, y }: { x?: Range; y?: Range }, { width, height }: Size): View => {
    const [wide, high] = [x, y].map((range) => (range ? Math.max(leastExtent, range.max - range.min) : leastExtent))
    const part = 1 - 2 * margin
    return {
        x: x ? (x.min + x.max) / 2 : 0,
        y: y ? (y.min + y.max) / 2 : 0,
        pixelsPerMm: Math.min((width * part) / (wide ?? 1), (height * part) / (high ?? 1)),
    }
}

const toPixel = (view: View, { width, height }: Size, x: number, y: number): [number, number] => [
    width / 2 + (x - view.x) * view.pixelsPerMm,
    height / 2 - (y - view.y) * view.pixelsPerMm,
]

// 1, 2, 5, 10, 20, 50, ...
const gridStep = (pixelsPerMm: number): number => {
    const least = leastGridStep / pixelsPerMm
    const power = 10 ** Math.floor(Math.log10(least))
    return ([1, 2, 5, 10].find((factor) => factor * power >= least) ?? 10) * power
}

const themeColor = (canvas: HTMLCanvasElement, name: string): string =>
    getComputedStyle(canvas).getPropertyValue(`--color-${name}`).trim()

// Sets the canvas to its size on the screen, in the screen's own pixels, and empties it
const prepare = (canvas: HTMLCanvasElement, { width, height }: Size): CanvasRenderingContext2D | null => {
    const ratio = window.devicePixelRatio || 1
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    const context = canvas.getContext("2d")
    context?.scale(ratio, ratio)
    return context
}

// Adds the moves of one kind to the current path of the canvas
const trace = (
    context: CanvasRenderingContext2D,
    { x, y, kind }: Toolpath,
    view: View,
    size: Size,
    wanted: number,
    from: number,
    to: number
): void => {
    let isDown = false
    for (let i = Math.max(1, from); i < to; i++) {
        if (kind[i] != wanted) {
            isDown = false
            continue
        }
        if (!isDown) context.moveTo(...toPixel(view, size, x[i - 1] ?? 0, y[i - 1] ?? 0))
        context.lineTo(...toPixel(view, size, x[i] ?? 0, y[i] ?? 0))
        isDown = true
    }
}

interface BaseOptions {
    showRapids: boolean
    // in work coordinates; only with a path that leaves them
    limits?: AxisLimits
}

// All that does not change while the job runs
const drawBase = (
    canvas: HTMLCanvasElement,
    path: Toolpath,
    view: View,
    size: Size,
    { showRapids, limits }: BaseOptions
): void => {
    const context = prepare(canvas, size)
    if (!context) return
    const { width, height } = size
    const color = themeColor(canvas, "base-content")
    const step = gridStep(view.pixelsPerMm)
    const halfWidth = width / 2 / view.pixelsPerMm
    const halfHeight = height / 2 / view.pixelsPerMm
    const decimals = Math.max(0, -Math.floor(Math.log10(step)))
    context.lineJoin = context.lineCap = "round"
    context.strokeStyle = context.fillStyle = color
    context.font = `12px ${getComputedStyle(canvas).fontFamily}`

    const lines = (middle: number, half: number): number[] => {
        const first = Math.ceil((middle - half) / step)
        return Array.from(
            { length: Math.max(0, Math.floor((middle + half) / step) - first + 1) },
            (_, i) => (first + i) * step
        )
    }
    const columns = lines(view.x, halfWidth)
    const rows = lines(view.y, halfHeight)
    const line = (alpha: number, draw: () => void): void => {
        context.globalAlpha = alpha
        context.beginPath()
        draw()
        context.stroke()
    }
    context.lineWidth = 1
    const vertical = (x: number) => {
        const [at] = toPixel(view, size, x, 0)
        context.moveTo(at, 0)
        context.lineTo(at, height)
    }
    const horizontal = (y: number) => {
        const [, at] = toPixel(view, size, 0, y)
        context.moveTo(0, at)
        context.lineTo(width, at)
    }
    line(0.12, () => {
        columns.forEach(vertical)
        rows.forEach(horizontal)
    })
    line(0.5, () => {
        vertical(0)
        horizontal(0)
    })

    if (showRapids) {
        context.setLineDash([4, 4])
        line(0.55, () => trace(context, path, view, size, moveKind.rapid, 0, path.count))
        context.setLineDash([])
    }
    context.lineWidth = 1.5
    line(0.6, () => trace(context, path, view, size, moveKind.cut, 0, path.count))
    context.globalAlpha = 1

    if (limits) {
        const { x, y } = limits
        const [left, top] = toPixel(view, size, x?.min ?? -1e6, y?.max ?? 1e6)
        const [right, bottom] = toPixel(view, size, x?.max ?? 1e6, y?.min ?? -1e6)
        // the same path once more in red, cut to what lies outside
        context.save()
        const outside = new Path2D()
        outside.rect(0, 0, width, height)
        outside.rect(left, top, right - left, bottom - top)
        context.clip(outside, "evenodd")
        context.strokeStyle = themeColor(canvas, "error")
        context.lineWidth = 3
        for (const kind of showRapids ? [moveKind.cut, moveKind.rapid] : [moveKind.cut])
            line(1, () => trace(context, path, view, size, kind, 0, path.count))
        context.restore()
        context.strokeStyle = themeColor(canvas, "warning")
        context.lineWidth = 2
        context.setLineDash([8, 5])
        line(1, () => context.rect(left, top, right - left, bottom - top))
        context.setLineDash([])
    }

    context.globalAlpha = 0.8
    context.textBaseline = "bottom"
    context.textAlign = "center"
    for (const x of columns) {
        const [at] = toPixel(view, size, x, 0)
        // not under the numbers at the left edge, and not cut off at the right one
        if (at > 34 && at < width - 12) context.fillText(x.toFixed(decimals), at, height - 2)
    }
    context.textBaseline = "middle"
    context.textAlign = "left"
    for (const y of rows) {
        const [, at] = toPixel(view, size, 0, y)
        if (at > 8 && at < height - 20) context.fillText(y.toFixed(decimals), 4, at)
    }
}

// The cuts up to a point, and the part of the move to it that the tool has done
const drawDone = (
    canvas: HTMLCanvasElement,
    context: CanvasRenderingContext2D,
    path: Toolpath,
    view: View,
    size: Size,
    from: number,
    to: number,
    tool: [number, number, number]
): void => {
    context.strokeStyle = themeColor(canvas, "primary")
    context.lineJoin = context.lineCap = "round"
    context.lineWidth = 3
    context.beginPath()
    trace(context, path, view, size, moveKind.cut, from, to)
    const place = path.kind[to] == moveKind.cut ? placeOnMove(path, to, tool) : undefined
    if (place) {
        context.moveTo(...toPixel(view, size, path.x[to - 1] ?? 0, path.y[to - 1] ?? 0))
        context.lineTo(...toPixel(view, size, ...place))
    }
    context.stroke()
}

export { drawBase, drawDone, fitView, prepare, toPixel }
export type { Size, View }
