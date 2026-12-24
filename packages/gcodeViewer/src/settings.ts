/*
 settings.ts - the settings of gcodeViewer, and their fields in the settings dialog
*/
import type { SettingsField } from "@fluidnc-webui/extension-kit"

// Saved in preferences.json with these names
const settings = {
    showTravels: false,
    invertXY: false,
    invertFrontBack: false,
    controlRendering: true,
    enableSmartZoom: false,
    invertWheelDirection: false,
}

type SettingId = keyof typeof settings
const ids = Object.keys(settings) as SettingId[]

const readSettings = (values: Record<string, any>): void => {
    for (const id of ids) if (typeof values[id] == "boolean") settings[id] = values[id]
}

const field = (id: SettingId, label: string, help = label): SettingsField => ({
    id,
    type: "boolean",
    label,
    help,
    value: settings[id],
})

const settingsFields: SettingsField[] = [
    field("showTravels", "Show Travels", "Show/Hide travels without extrusion"),
    field("invertXY", "Invert X/Y", "Invert X/Y axes"),
    field("invertFrontBack", "Invert Front/Back", "Invert Front/Back views"),
    field("controlRendering", "Enable View Control"),
    field("enableSmartZoom", "Enable Smart Zoom"),
    field("invertWheelDirection", "Invert Wheel Direction", "Invert Wheel Direction for the Zoom"),
]

export { readSettings, settings, settingsFields }
