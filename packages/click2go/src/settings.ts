/*
 settings.ts - the settings of click2go, and their fields in the settings dialog
*/
import type { SettingsField } from "@fluidnc-webui/extension-kit"

// Saved in preferences.json with these names
interface Settings {
    // the area that the map shows, in mm
    gotoxmin: number
    gotoxmax: number
    gotoymin: number
    gotoymax: number
    // divisions of the axes
    gotoxsteps: number
    gotoysteps: number
    // decimals
    gotoprecision: number
    gotofeedrate: number
    // {X}, {Y} and {F} stand for the spot and the feed rate
    gotocommand: string
}

const settings: Settings = {
    gotoxmin: 0,
    gotoxmax: 100,
    gotoymin: 0,
    gotoymax: 100,
    gotoxsteps: 5,
    gotoysteps: 10,
    gotoprecision: 4,
    gotofeedrate: 500,
    gotocommand: "G1 X{X} Y{Y} F{F}",
}

const floats = ["gotoxmin", "gotoxmax", "gotoymin", "gotoymax"] as const
const integers = ["gotoxsteps", "gotoysteps", "gotoprecision", "gotofeedrate"] as const

// Takes over what is valid; the dialog gives numbers as text
const readSettings = (values: Record<string, any>): void => {
    for (const id of floats) {
        const value = parseFloat(values[id])
        if (!Number.isNaN(value)) settings[id] = value
    }
    for (const id of integers) {
        const value = parseInt(values[id])
        if (!Number.isNaN(value)) settings[id] = value
    }
    if (values.gotocommand !== undefined) settings.gotocommand = values.gotocommand
}

const limit = (id: keyof Settings, label: string, help: string): SettingsField => ({
    id,
    type: "number",
    label,
    append: "mm",
    help,
    value: 0,
    placeholder: "Enter a number",
})

const settingsFields: SettingsField[] = [
    {
        id: "area",
        type: "group",
        label: "Area",
        value: [
            limit("gotoxmin", "Xmin", "Minimum value of X"),
            limit("gotoxmax", "Xmax", "Maximum value of X"),
            limit("gotoymin", "Ymin", "Minimum value of Y"),
            limit("gotoymax", "Ymax", "Maximum value of Y"),
        ],
    },
    {
        id: "display",
        type: "group",
        label: "Display",
        value: [
            { id: "gotoprecision", type: "number", label: "Precision", value: 0, min: "0", max: "5" },
            { id: "gotoxsteps", type: "number", label: "X steps", value: 0, min: "0" },
            { id: "gotoysteps", type: "number", label: "Y steps", value: 0, min: "0", step: "1" },
        ],
    },
    { id: "gotofeedrate", type: "number", label: "Feedrate", value: 0, min: "1" },
    {
        id: "gotocommand",
        type: "text",
        label: "Command",
        value: "G1 X{X} Y{Y} F{F}",
        help: "Command to send to the machine. Use {X}, {Y} and {F} as placeholders for the coordinates and feedrate.",
    },
]

export { readSettings, settings, settingsFields }
