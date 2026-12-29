// Vite plugin: writes the colours of the CSS in a form that older browsers know (#83). Tailwind and daisyUI use oklch() and
// color-mix(), which need Chrome 111 or Firefox 113; Chrome 109 is the last one for Windows 7 and 8. Without the
// colours, dialogs are transparent and disabled buttons are dark blocks. The colours stay the same, and hex is shorter.
import type { Plugin } from "vite-plus"

// oklch(L C H, up to its end or its transparency
const oklch = /oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(\s*\)|(?=\s*\/))/g
// a theme colour made transparent
const transparentMix =
    /color-mix\(\s*in \w+\s*,\s*var\(--color-([\w-]+)\)\s+([\d.]+%)\s*,\s*(?:transparent|#0000)\s*\)/g
const mixCondition = /@supports\s*\(color:\s*color-mix\(in lab,\s*red,\s*red\)\)\s*\{/g

// https://www.w3.org/TR/css-color-4/#color-conversion-code
const oklchToRgb = (lightness: number, chroma: number, hue: number): number[] => {
    const angle = (hue * Math.PI) / 180
    const [a, b] = [chroma * Math.cos(angle), chroma * Math.sin(angle)]
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
    return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map((part) => {
        const light = Math.min(1, Math.max(0, part))
        return Math.round(255 * (light <= 0.0031308 ? 12.92 * light : 1.055 * light ** (1 / 2.4) - 0.055))
    })
}

const hexToRgb = (hex: string): number[] => {
    const digits = hex.length == 3 ? hex.replace(/./g, "$&$&") : hex
    return [0, 2, 4].map((at) => parseInt(digits.slice(at, at + 2), 16))
}

// Takes the condition away around rules that no longer mix colours
const dropConditions = (css: string): string => {
    let result = ""
    let rest = 0
    for (const { index, 0: head } of css.matchAll(mixCondition)) {
        const start = index + head.length
        let end = start
        for (let depth = 1; end < css.length; end++) {
            if (css[end] == "{") depth++
            else if (css[end] == "}" && --depth == 0) break
        }
        const rules = css.slice(start, end)
        if (rules.includes("color-mix(")) continue
        result += css.slice(rest, index) + rules
        rest = end + 1
    }
    return result + css.slice(rest)
}

const toPlainColors = (css: string): string => {
    const names = new Set<string>()
    const plain = css
        .replace(oklch, (_, lightness, percent, chroma, hue, end) => {
            const rgb = oklchToRgb(Number(lightness) / (percent ? 100 : 1), Number(chroma), Number(hue))
            return end ? `#${rgb.map((part) => part.toString(16).padStart(2, "0")).join("")}` : `rgb(${rgb.join(" ")}`
        })
        .replace(transparentMix, (_, name, percent) => {
            names.add(name)
            return `rgb(var(--rgb-${name}) / ${percent})`
        })
        // "59 67 81" beside each of the colours that are made transparent
        .replace(/(--color-([\w-]+):\s*)#([\da-f]{6}|[\da-f]{3})(?=\s*[;}])/gi, (color, _, name, hex) =>
            names.has(name) ? `${color};--rgb-${name}:${hexToRgb(hex).join(" ")}` : color
        )
    return dropConditions(plain)
}

// After Tailwind's plugin, which is one of the "pre" ones too
const plainColors = (): Plugin => ({
    name: "plain-colors",
    enforce: "pre",
    transform: {
        filter: { id: /\.css($|\?)/ },
        handler: (css) => ({ code: toPlainColors(css), map: null }),
    },
})

export { plainColors, toPlainColors }
