import { describe, expect, it } from "vite-plus/test"
import { formatStructure } from "./formatHelper"
import type { RawSettingItem } from "./formatHelper"

// Shaped like the controller's [ESP400] answer
const setting = (F: string, P: string, extra: Partial<RawSettingItem> = {}): RawSettingItem => ({
    F,
    P,
    T: "S",
    V: "x",
    H: P,
    ...extra,
})

describe("formatStructure", () => {
    it("groups settings by section and subsection, keeping the controller's order", () => {
        const s = formatStructure([
            setting("network/sta", "Sta/SSID"),
            setting("network/ap", "AP/SSID"),
            setting("network/sta", "Sta/Password"),
            setting("system/system", "Hostname"),
        ])
        expect(Object.keys(s)).toEqual(["network", "system"])
        expect(Object.keys(s["network"]!)).toEqual(["sta", "ap"])
        expect(s["network"]!["sta"]!.map((f) => f.id)).toEqual(["Sta/SSID", "Sta/Password"])
        expect(s["system"]!["system"]!.map((f) => f.id)).toEqual(["Hostname"])
    })

    it("names the subsection after the section when F has no slash", () => {
        const s = formatStructure([setting("network", "A"), setting("network/sta", "B")])
        expect(Object.keys(s["network"]!)).toEqual(["network", "sta"])
    })

    it("turns one-entry option objects into select options", () => {
        const s = formatStructure([setting("a/b", "Mode", { T: "B", O: [{ Off: "0" }, { On: "1" }, {}] })])
        const field = s["a"]!["b"]![0]!
        expect(field.type).toBe("select")
        expect(field.options).toEqual([
            { label: "Off", value: "0" },
            { label: "On", value: "1" },
        ])
    })
})
