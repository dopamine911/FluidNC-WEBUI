import { expect, test } from "vite-plus/test"
import { exportPreferencesSection } from "./exportHelper"
import { formatPreferences, importPreferencesSection } from "./importHelper"

const createSettings = () =>
    formatPreferences({
        general: [{ id: "theme", type: "select", value: "default" }],
        macros: [{ id: "macros", type: "list", value: [{ id: "m1", name: "Park", action: "G0 X0" }] }],
    })
const saved = (settings: ReturnType<typeof createSettings>) => exportPreferencesSection(settings as any, false)

test("a file without macros leaves the macros as they are", () => {
    const result = importPreferencesSection(createSettings(), { theme: "nord" })
    expect(saved(formatPreferences(result.preferences))).toEqual({ ...saved(createSettings()), theme: "nord" })
})

test("a file with macros replaces them", () => {
    const macros = [{ id: "m2", name: "Probe", action: "G38.2 Z-5", group: "", color: "", when: "" }]
    const result = importPreferencesSection(createSettings(), { macros })
    expect(saved(formatPreferences(result.preferences))).toEqual({ theme: "default", macros })
})
