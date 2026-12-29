/*
 watchCamera.ts - gets the pictures of a camera, and knows when they stop

 The camera is a device of its own; the browser loads from it directly. Where the camera allows other pages to read its
 pictures (CORS), each picture is read here, so it is known when the last one came. Others can only be shown: then a
 video that stops cannot be told from one where nothing moves in Chrome, and the state is "video" instead of "live".
*/
import { createFrameReader } from "./frames"

interface CameraSettings {
    address: string
    // "video": MJPEG; "pictures": one JPEG per request
    kind: "video" | "pictures"
    // between two single pictures
    seconds: number
    // clockwise
    turn: 0 | 90 | 180 | 270
    // as seen after turning
    mirrorX: boolean
    mirrorY: boolean
}

// waiting: nothing yet; lost: they stopped; failed: there never was one
type CameraState = "waiting" | "live" | "video" | "lost" | "failed"

interface CameraListener {
    // isReadable: the picture can be saved
    onPicture: (picture: CanvasImageSource & { width: number; height: number }, isReadable: boolean) => void
    onState: (state: CameraState) => void
}

// ms without a picture until it counts as stopped
const longestGap = 5000
const retryDelay = 2000
// a video that can only be shown is copied to the page's canvas this often, in ms
const copyInterval = 100

const watchCamera = (
    { address, kind, seconds }: Pick<CameraSettings, "address" | "kind" | "seconds">,
    { onPicture, onState }: CameraListener
): (() => void) => {
    const gap = kind == "video" ? longestGap : Math.max(longestGap, 3000 * seconds)
    let isStopped = false
    let hasPicture = false
    let isDecoding = false
    // known after the first picture
    let isReadable: boolean | undefined
    // 0: not running
    let watchdog = 0
    let next = 0
    let cancelRequest = () => {}

    const isLate = (): void => {
        onState(hasPicture ? "lost" : "failed")
        cancelRequest()
        start(0)
        // also for the next attempt, which may hang as well
        watch()
    }
    // Counts from the last picture. An attempt to connect does not start it anew: it would never end then
    const watch = (): void => {
        clearTimeout(watchdog)
        watchdog = window.setTimeout(isLate, gap)
    }
    const seen = (state: CameraState): void => {
        if (isStopped) return
        hasPicture = true
        watch()
        onState(state)
    }

    const showBytes = async (jpeg: Blob): Promise<void> => {
        // the next one comes soon; a slow phone shows fewer pictures instead of falling behind
        if (isDecoding) return
        isDecoding = true
        try {
            const picture = await createImageBitmap(jpeg)
            if (!isStopped) {
                onPicture(picture, true)
                seen("live")
            }
            picture.close()
        } finally {
            isDecoding = false
        }
    }

    // false: the browser may not read from this camera, or it does not answer
    const read = async (): Promise<boolean> => {
        const controller = new AbortController()
        cancelRequest = () => controller.abort()
        let response: Response
        try {
            response = await fetch(address, { cache: "no-store", signal: controller.signal })
        } catch {
            return controller.signal.aborted
        }
        isReadable = true
        if (!response.ok || !response.body) throw new Error(response.statusText)
        if (kind == "pictures") {
            await showBytes(await response.blob())
            return true
        }
        const push = createFrameReader((jpeg) => {
            // one broken picture is no reason to stop
            showBytes(new Blob([jpeg as BlobPart], { type: "image/jpeg" })).catch(() => {})
        })
        const reader = response.body.getReader()
        for (;;) {
            const { done, value } = await reader.read()
            if (done) return true
            push(value)
        }
    }

    // As an <img> does it: for a camera that lets nobody read its pictures
    const show = (): Promise<void> =>
        new Promise((resolve, reject) => {
            const image = new Image()
            let copying = 0
            let count = 0
            const close = () => {
                clearInterval(copying)
                image.onload = image.onerror = null
                // ends the connection of a video
                image.src = ""
            }
            const end = () => {
                close()
                resolve()
            }
            cancelRequest = end
            image.onerror = () => {
                close()
                reject(new Error("No picture"))
            }
            image.onload = () => {
                isReadable = false
                count++
                onPicture(image, false)
                if (kind == "pictures") {
                    seen("live")
                    end()
                    return
                }
                // Firefox reports every picture of a video, Chrome only the first one
                if (count > 1) seen("live")
                else {
                    hasPicture = true
                    // it cannot be known when this one stops
                    clearTimeout(watchdog)
                    watchdog = 0
                    onState("video")
                    copying = window.setInterval(() => onPicture(image, false), copyInterval)
                }
            }
            const separator = address.includes("?") ? "&" : "?"
            image.src = kind == "video" ? address : `${address}${separator}_=${Date.now()}`
        })

    const start = (delay: number): void => {
        clearTimeout(next)
        if (isStopped) return
        next = window.setTimeout(async () => {
            const isCurrent = next
            try {
                if (isReadable == false || !(await read())) await show()
            } catch {
                if (isStopped) return
                if (!hasPicture) onState("failed")
                else if (!watchdog) {
                    onState("lost")
                    watch()
                }
                // otherwise the watchdog finds the last picture too old if no new one comes
            }
            // a late answer of a request that was given up
            if (isCurrent == next) start(kind == "pictures" ? 1000 * seconds : retryDelay)
        }, delay)
    }

    onState("waiting")
    watch()
    start(0)
    return () => {
        isStopped = true
        clearTimeout(watchdog)
        clearTimeout(next)
        cancelRequest()
    }
}

export { watchCamera }
export type { CameraSettings, CameraState }
