/*
 frames.ts - splits the video of a camera (MJPEG: "multipart/x-mixed-replace") into its pictures

 Each part has a few header lines, an empty line and one JPEG. Browsers show such a video in an <img>, but Chrome says
 nothing when it stops: it looks the same as a picture where nothing moves. Reading it here shows when a picture came.
*/
const headerEnd = [13, 10, 13, 10]
// line end and the two dashes that every boundary starts with
const partEnd = [13, 10, 45, 45]
// more without a complete picture is not a video
const maxPartBytes = 8 * 1024 * 1024

const indexOf = (bytes: Uint8Array, pattern: number[], from: number): number => {
    const last = bytes.length - pattern.length
    for (let i = Math.max(from, 0); i <= last; i++) if (pattern.every((byte, j) => bytes[i + j] == byte)) return i
    return -1
}

// Gets the video in pieces of any size, and calls onPicture for every complete JPEG
const createFrameReader = (onPicture: (jpeg: Uint8Array) => void) => {
    let bytes: Uint8Array = new Uint8Array(0)
    let isInHeader = true
    // of the current part; undefined if its header does not tell
    let length: number | undefined
    // how far the end of the part was searched already
    let searched = 0

    const drop = (count: number): void => {
        bytes = bytes.slice(count)
        searched = 0
    }

    return (chunk: Uint8Array): void => {
        const joined = new Uint8Array(bytes.length + chunk.length)
        joined.set(bytes)
        joined.set(chunk, bytes.length)
        bytes = joined

        for (;;) {
            const pattern = isInHeader ? headerEnd : partEnd
            const isLengthKnown = !isInHeader && length != undefined
            const end = isLengthKnown ? (length ?? 0) : indexOf(bytes, pattern, searched)
            if (end < 0 || end > bytes.length) {
                searched = Math.max(0, bytes.length - pattern.length + 1)
                if (bytes.length > maxPartBytes) throw new Error("Not a video")
                return
            }
            if (isInHeader) {
                const header = new TextDecoder().decode(bytes.subarray(0, end))
                const found = /^content-length:\s*(\d+)/im.exec(header)?.[1]
                length = found ? Number(found) : undefined
                drop(end + headerEnd.length)
            } else {
                if (end > 0) onPicture(bytes.slice(0, end))
                drop(end)
            }
            isInHeader = !isInHeader
        }
    }
}

export { createFrameReader }
