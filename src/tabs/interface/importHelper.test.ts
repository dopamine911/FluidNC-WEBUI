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

test("a file saved with the old Notifications panel imports without an error and without the panel", () => {
    const settings = formatPreferences({
        panels: [{ id: "panelsorder", type: "list", value: [{ id: "Status", name: "status" }] }],
    })
    const panelsorder = ["Jog", "Notifications", "Status"].map((id) => ({ id, name: id.toLowerCase() }))
    const result = importPreferencesSection(settings, { shownotificationspanel: true, panelsorder })
    expect(result.hasErrors).toBe(false)
    expect(saved(formatPreferences(result.preferences)).panelsorder.map(({ id }: any) => id)).toEqual(["Jog", "Status"])
})

test("a file with macros replaces them", () => {
    const macros = [{ id: "m2", name: "Probe", action: "G38.2 Z-5", group: "", color: "", when: "" }]
    const result = importPreferencesSection(createSettings(), { macros })
    expect(saved(formatPreferences(result.preferences))).toEqual({ theme: "default", macros })
})

test("a saved keymap keeps its keys and gets the shortcuts that are newer than the file", () => {
    const keymap = [
        { id: "btnHX", name: "btnHX", key: "X" },
        { id: "btnHold", name: "btnHold", key: "Space" },
        { id: "filesLink", name: "filesLink", key: "F" },
        { id: "terminalLink", name: "terminalLink", key: "T" },
    ]
    const defaults = { jog: [{ id: "keymap", type: "list", value: keymap }] }
    const imported = {
        keymap: [{ id: "btnHX", name: "btnHX", key: "T" }],
        macros: [{ id: "m1", name: "Flood", key: "f" }],
    }
    const { preferences } = importPreferencesSection(defaults, imported)
    expect(preferences.jog?.[0].value).toEqual([
        { id: "btnHX", name: "btnHX", key: "T" },
        { id: "btnHold", name: "btnHold", key: "Space" },
        // taken by the macro and by Home X
        { id: "filesLink", name: "filesLink", key: "" },
        { id: "terminalLink", name: "terminalLink", key: "" },
    ])
})

test("a file imported over the current settings keeps the keys they have for the shortcuts it does not contain", () => {
    // formatted, as the Settings page has them
    const current = formatPreferences({
        jog: [
            {
                id: "keymap",
                type: "list",
                value: [
                    { id: "btnHX", name: "btnHX", key: "X" },
                    { id: "btnHold", name: "btnHold", key: "CONTROL+H" },
                ],
            },
        ],
    })
    const imported = { keymap: [{ id: "btnHX", name: "btnHX", key: "J" }] }
    const { preferences } = importPreferencesSection(current, imported)
    expect(saved(formatPreferences(preferences)).keymap).toEqual([
        { id: "btnHX", name: "btnHX", key: "J" },
        { id: "btnHold", name: "btnHold", key: "CONTROL+H" },
    ])
})
