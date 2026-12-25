import { describe, expect, test } from "vite-plus/test"
import { createFrameReader } from "./frames"

const bytes = (text: string) => new TextEncoder().encode(text)
const read = (video: string, chunkSize: number): string[] => {
    const pictures: string[] = []
    const push = createFrameReader((jpeg) => pictures.push(new TextDecoder().decode(jpeg)))
    const all = bytes(video)
    for (let i = 0; i < all.length; i += chunkSize) push(all.slice(i, i + chunkSize))
    return pictures
}
const part = (jpeg: string, header: string) => `--frame\r\nContent-Type: image/jpeg\r\n${header}\r\n${jpeg}\r\n`

describe("createFrameReader", () => {
    const withLength = ["one", "picture two", "3"]
        .map((jpeg) => part(jpeg, `Content-Length: ${jpeg.length}\r\n`))
        .join("")
    const withoutLength = `${["one", "picture two", "3"].map((jpeg) => part(jpeg, "")).join("")}--frame--`

    test.each([1, 7, 1000])("pieces of %i bytes, cut anywhere", (size) => {
        expect(read(withLength, size)).toEqual(["one", "picture two", "3"])
        expect(read(withoutLength, size)).toEqual(["one", "picture two", "3"])
    })

    test("a picture may contain the end of a header or of a part when its length is known", () => {
        const jpeg = "a\r\n\r\nb\r\n--c"
        expect(read(part(jpeg, `content-length: ${jpeg.length}\r\n`), 5)).toEqual([jpeg])
    })

    test("a picture that is not complete is not reported", () => {
        expect(read(part("half", "Content-Length: 100\r\n"), 9)).toEqual([])
    })

    test("something else than a video ends with an error instead of filling the memory", () => {
        const push = createFrameReader(() => {})
        expect(() => {
            for (let i = 0; i < 10; i++) push(new Uint8Array(1024 * 1024))
        }).toThrow()
    })
})
