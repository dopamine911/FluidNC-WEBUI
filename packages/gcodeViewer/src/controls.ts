/*
 controls.ts - mouse and touch on the drawing: turn, move and zoom
*/
import { pan, turn, zoomBy } from "./camera"
import { settings } from "./settings"

interface ControlsOptions {
    // of the grid, in mm
    getSide: () => number
    // while a file is processed
    isBusy: () => boolean
    onStart: () => void
    onChange: () => void
}

interface Position {
    clientX: number
    clientY: number
}

const rightButton = 2

const listenToPointer = (canvas: HTMLCanvasElement, options: ControlsOptions): void => {
    const { getSide, isBusy, onStart, onChange } = options
    let last: Position | null = null
    let isPanning = false
    // px between two fingers, 0: not known yet
    let pinchDistance = 0

    const start = ({ clientX, clientY }: Position, isPan: boolean): void => {
        onStart()
        if (isBusy()) return
        last = { clientX, clientY }
        isPanning = isPan
    }
    const move = ({ clientX, clientY }: Position): void => {
        if (!last) return
        const [deltaX, deltaY] = [clientX - last.clientX, clientY - last.clientY]
        last = { clientX, clientY }
        if (isPanning) pan(deltaX, deltaY)
        else turn(deltaX, deltaY, getSide())
        onChange()
    }
    const stop = (): void => {
        last = null
        pinchDistance = 0
    }
    // amount: only its sign counts, positive is further away
    const zoom = (amount: number, { clientX, clientY }: Position): void => {
        onStart()
        if (isBusy()) return
        const { left, top } = canvas.getBoundingClientRect()
        const pointer = {
            x: ((clientX - left) / canvas.width) * 2 - 1,
            y: 1 - ((clientY - top) / canvas.height) * 2,
        }
        zoomBy(Math.sign(settings.invertWheelDirection ? amount : -amount), pointer, getSide())
        onChange()
    }

    canvas.addEventListener("mousedown", (e) => {
        if (settings.controlRendering) start(e, e.button == rightButton)
    })
    document.addEventListener("mousemove", (e) => {
        if (settings.controlRendering) move(e)
    })
    document.addEventListener("mouseup", stop)
    canvas.addEventListener("contextmenu", (e) => e.preventDefault())
    canvas.addEventListener(
        "wheel",
        (e) => {
            if (!settings.controlRendering) return
            e.preventDefault()
            zoom(e.deltaY, e)
        },
        { passive: false }
    )

    canvas.addEventListener(
        "touchstart",
        (e) => {
            if (!settings.controlRendering) return
            e.preventDefault()
            const [touch] = e.touches
            if (touch) start(touch, false)
        },
        { passive: false }
    )
    canvas.addEventListener(
        "touchmove",
        (e) => {
            if (!settings.controlRendering) return
            e.preventDefault()
            const [first, second] = e.touches
            if (!first) return
            if (!second) {
                move(first)
                return
            }
            const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY)
            const middle = {
                clientX: (first.clientX + second.clientX) / 2,
                clientY: (first.clientY + second.clientY) / 2,
            }
            if (pinchDistance) zoom(pinchDistance - distance, middle)
            pinchDistance = distance
        },
        { passive: false }
    )
    canvas.addEventListener("touchend", stop)
}

export { listenToPointer }
