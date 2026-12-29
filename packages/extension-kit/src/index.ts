/*
 extension-kit - how an extension talks to the WebUI

 An extension is a page in a frame. It asks the WebUI with messages (docs/extensions/messages.md) and gets the answers the
 same way. startExtension() does what every extension needs: it loads the icons and the saved settings, and saves
 settings that were changed in the settings dialog.
*/

// One field of the settings dialog, or a group of them. More types and options are in messages.md
interface SettingsField {
    id: string
    type: "number" | "text" | "boolean" | "group"
    label: string
    // of a group: its fields. Of the others: used if openSettings() gets no value for it
    value: SettingsField[] | number | string | boolean
    help?: string
    append?: string
    placeholder?: string
    min?: string
    max?: string
    step?: string
}

interface Dialog {
    // identifies the answer
    id: string
    title: string
    // name of an icon of the WebUI
    icon?: string
    // HTML
    text: string
    // text or translation key of its only button
    button: string
}

// The content of the answer to sendCommand()
type CommandResult = { status: "success" } | { status: "error"; error: string }

interface Answer {
    type: string
    id?: string
    content: any
}

interface ExtensionOptions {
    // the key of its settings in preferences.json; all ids of its messages start with it
    name: string
    // names of the WebUI's icons that it shows
    icons: readonly string[]
    // SVG source by name
    onIcons: (icons: Record<string, string>) => void
    // Once, after onIcons. undefined: none were saved
    onSettings: (saved: Record<string, any> | undefined) => void
    // the values from the settings dialog, when it is closed with Save
    onSettingsChanged: (values: Record<string, any>) => void
    // answer to sendCommand()
    onCommandResult?: (result: CommandResult) => void
}

const send = (message: { type: string; id?: string; [key: string]: unknown }): void =>
    window.parent.postMessage({ target: "webui", ...message }, "*")

const showToast = (text: string, type: "success" | "error" | "default" = "default"): void =>
    send({ type: "toast", content: { text, type } })

const showDialog = ({ id, title, icon, text, button }: Dialog): void =>
    send({
        type: "modal",
        id,
        content: {
            id: "simple_modal",
            style: "default",
            title,
            icon,
            text,
            bt1Txt: button,
            response1: "ok",
            overlay: true,
        },
    })

const settingsDialogId = (name: string): string => `${name}_settings`
const commandId = (name: string): string => `${name}_command`

// title: text or translation key
const openSettings = (name: string, title: string, fields: SettingsField[], values: object): void =>
    send({
        type: "modal",
        id: settingsDialogId(name),
        content: {
            id: "fields_modal",
            style: "fields",
            title,
            icon: "Settings",
            fields,
            values,
            validation: "bt1",
            bt1Txt: "S61",
            response1: "update",
            bt2Txt: "S28",
            response2: "cancel",
            hideclose: true,
        },
    })

// Replaces all saved settings of the extension. A toast tells the result
const saveSettings = (name: string, values: object): void =>
    send({ type: "extensionsData", id: name, content: { ...values } })

// Refused unless the machine is idle: during a job the command would wait and run by itself after it
const sendCommandWhenIdle = (name: string, command: string): void =>
    send({ type: "query", id: commandId(name), url: "command", args: { cmd: command }, onlyIdle: true })

// Red, green and blue, 0 to 1, of a colour of the theme, such as "--color-primary": for WebGL. On a 2D canvas the CSS
// value can be used as it is. fallback: a CSS colour, for a page without the WebUI's styles
const themeRgb = (name: string, fallback: string): [number, number, number] => {
    const pixel = document.createElement("canvas")
    pixel.width = pixel.height = 1
    const ctx = pixel.getContext("2d")
    if (!ctx) return [0, 0, 0]
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name) || fallback
    ctx.fillRect(0, 0, 1, 1)
    const [red = 0, green = 0, blue = 0] = ctx.getImageData(0, 0, 1, 1).data
    return [red / 255, green / 255, blue / 255]
}

// For drawings: CSS follows the theme by itself. Also called when the WebUI's styles arrive, which can be after onSettings
const onThemeChange = (redraw: () => void): void => {
    const observer = new MutationObserver(redraw)
    observer.observe(document.documentElement, { attributeFilter: ["data-theme"] })
    observer.observe(document.head, { childList: true })
    // without data-theme the theme follows the computer's setting
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redraw)
}

const startExtension = (options: ExtensionOptions): void => {
    const { name, onIcons, onSettings, onSettingsChanged, onCommandResult } = options
    const icons: Record<string, string> = {}
    let hasIcons = false

    const onIcon = (iconName: string, svg: string): void => {
        if (!options.icons.includes(iconName)) return
        icons[iconName] = svg
        if (Object.keys(icons).length < options.icons.length) return
        hasIcons = true
        onIcons(icons)
    }

    // Answers go to every extension that is shown: only the ones with its own ids count
    const onAnswer = ({ type, id, content }: Answer): void => {
        if (type == "capabilities" && id == "extensions" && content.initiator.name == name) {
            // without saved settings the WebUI answers "{}", as a text
            const saved = content.response
            onSettings(saved && typeof saved == "object" ? saved : undefined)
        } else if (type == "modal" && id == settingsDialogId(name)) {
            if (content.response == "update") onSettingsChanged(content.inputData)
        } else if (type == "extensionsData" && id == name) {
            const isSaved = content.response.status == "success"
            showToast(isSaved ? "Settings saved successfully" : "Error saving settings", isSaved ? "success" : "error")
        } else if (type == "query" && id == commandId(name)) onCommandResult?.(content)
    }

    // The WebUI knows the frame only after its load event
    window.addEventListener("load", () => {
        window.addEventListener("message", ({ data, source }: MessageEvent<Answer>) => {
            // Any page that is shown next to this one can send messages too. A false answer could change the settings or
            // bring in code, and the WebUI would obey what this extension sends then
            if (source != window.parent) return
            if (!hasIcons) {
                if (data.type == "icon" && data.id) onIcon(data.id, data.content.response)
            } else if (data.type) onAnswer(data)
        })
        for (const icon of options.icons) send({ type: "icon", id: icon })
        send({ type: "capabilities", id: "extensions", name })
    })
}

export {
    onThemeChange,
    openSettings,
    saveSettings,
    sendCommandWhenIdle,
    showDialog,
    showToast,
    startExtension,
    themeRgb,
}
export type { CommandResult, SettingsField }
