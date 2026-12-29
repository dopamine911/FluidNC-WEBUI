import { describe, expect, test } from "vite-plus/test"
import { toPlainColors } from "./plainColors.mts"

const supports = "@supports (color: color-mix(in lab, red, red))"

describe("oklch", () => {
    test("becomes the same colour as hex", () => {
        // daisyUI's dark base-100, and red, green, blue and white from the CSS Color 4 specification
        expect(toPlainColors("a{color:oklch(25.33% .016 252.42)}")).toBe("a{color:#1d232a}")
        expect(toPlainColors("oklch(62.796% 0.25768 29.2339)")).toBe("#ff0000")
        expect(toPlainColors("oklch(0.51975 0.17686 142.495)")).toBe("#008000")
        expect(toPlainColors("oklch(45.201% .31321 264.052)")).toBe("#0000ff")
        expect(toPlainColors("oklch(100% 0 0)")).toBe("#ffffff")
    })

    test("keeps its transparency, also a calculated one", () => {
        expect(toPlainColors("oklch(0% 0 0/0)")).toBe("rgb(0 0 0/0)")
        expect(toPlainColors("oklch(100% 0 0 / calc(var(--depth) * .15))")).toBe(
            "rgb(255 255 255 / calc(var(--depth) * .15))"
        )
    })

    test("a colour that a screen cannot show gets the nearest value per part, as browsers do", () => {
        expect(toPlainColors("oklch(70% .4 150)")).toMatch(/^#00[0-9a-f]{2}00$/)
    })
})

describe("a theme colour made transparent", () => {
    const theme = ":root{--color-info:oklch(100% 0 0);--color-text:#3b4351;--color-other:#fff}"

    test("uses the colour's parts, which each theme gets", () => {
        const css = `${theme}[data-theme=b]{--color-text:#abc}a{color:color-mix(in oklab, var(--color-text) 20%, transparent)}`
        expect(toPlainColors(css)).toBe(
            ":root{--color-info:#ffffff;--color-text:#3b4351;--rgb-text:59 67 81;--color-other:#fff}" +
                "[data-theme=b]{--color-text:#abc;--rgb-text:170 187 204}a{color:rgb(var(--rgb-text) / 20%)}"
        )
    })

    test("needs no condition any more", () => {
        const css = `${theme}a{color:var(--color-info)}${supports}{a{color:color-mix(in srgb,var(--color-info) 5%,#0000)}}b{margin:0}`
        expect(toPlainColors(css)).toContain("a{color:var(--color-info)}a{color:rgb(var(--rgb-info) / 5%)}b{margin:0}")
    })
})

test("other mixes stay, inside their condition", () => {
    const css = `${supports}{.btn{--a:color-mix(in oklab, var(--btn-color,var(--color-base-200)), #000 7%)}}`
    expect(toPlainColors(css)).toBe(css)
    const both = `${supports}{a{b:color-mix(in oklab, currentColor 10%, #0000);c:color-mix(in oklab, var(--color-x) 1%, #0000)}}`
    expect(toPlainColors(both)).toBe(
        both.replace("color-mix(in oklab, var(--color-x) 1%, #0000)", "rgb(var(--rgb-x) / 1%)")
    )
})
