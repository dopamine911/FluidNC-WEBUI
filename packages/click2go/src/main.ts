/*
 click2go - an extension of the WebUI: a map of the work area. A click marks a spot, and the Move here button moves the
 machine there. Only the button moves it, and only while the machine is idle.

 By Luc Lebosse, 2024. License: LGPL
*/
import "./style.css"
import {
    onThemeChange,
    openSettings,
    saveSettings,
    sendCommandWhenIdle,
    showDialog,
    startExtension,
} from "@fluidnc-webui/extension-kit"
import type { CommandResult } from "@fluidnc-webui/extension-kit"
import { version } from "../package.json"
import { buttonContainer, canvas, moveButton, moveMessage } from "./elements"
import { drawCrosshair, drawMap, format, moveCursor, resizeMap, setTarget, spotAtCursor, updateMargin } from "./map"
import type { Point } from "./map"
import { readSettings, settings, settingsFields } from "./settings"

const name = "click2go"

const aboutText = `<div class='modal-content'>
<h2>Click2go Extension v${version}</h2>
<p>This ESP3D-WebUI extension allows you to visualize and interact with a represention of the workspace of your machine. It offers the following features:</p>
<ul>
<li>Display the workspace with X and Y axes, along with customizable graduations.</li>
<li>Support for mouse and touch interactions, providing intuitive control.</li>
<li>Real-time display of the machine coordinates of the cursor or touch point.</li>
<li>Customizable UI styles using CSS variables.</li>
<li>Customisable travel command to send to the machine.</li>
<li>Customizable precision of the coordinates.</li>
</ul>
<p>
  Developed by <a href='https://github.com/luc-github/esp3d-webui' target='_blank'>Luc Lebosse</a>.
  Licensed under <a href='https://www.gnu.org/licenses/lgpl-3.0.en.html' target='_blank'>LGPL</a>.
  Copyright © 2024.
</p>
</div>`

const buttons = [
    { icon: "Settings", text: "Settings", action: () => openSettings(name, "S14", settingsFields, settings) },
    {
        icon: "Info",
        text: "About",
        action: () =>
            showDialog({ id: `${name}_about`, title: "About click2go", icon: "Info", text: aboutText, button: "S24" }),
    },
]

let spot: Point | null = null

// Only marks it on the map
const markSpot = (next: Point | null): void => {
    spot = next
    setTarget(next)
    moveButton.disabled = !next
    moveButton.textContent = next ? `Move to X ${format(next.x)} Y ${format(next.y)}` : "Move here"
    const movesZ = /z/i.test(settings.gotocommand)
    moveMessage.textContent = !next ? "Click the map to choose a spot" : movesZ ? "" : "Z stays at its current height"
}

const move = (): void => {
    if (!spot) return
    // until the answer
    moveButton.disabled = true
    const command = settings.gotocommand
        .replace("{X}", format(spot.x))
        .replace("{Y}", format(spot.y))
        .replace("{F}", String(settings.gotofeedrate))
    sendCommandWhenIdle(name, command)
}

const onCommandResult = (result: CommandResult): void => {
    if (result.status == "success") {
        // one move for each click on the map
        markSpot(null)
        drawMap()
        return
    }
    moveButton.disabled = false
    moveMessage.textContent =
        result.error == "not idle" ? "Not sent: the machine is not idle" : `Not sent: ${result.error}`
}

const showButtons = (icons: Record<string, string>): void => {
    for (const { icon, text, action } of buttons) {
        const button = document.createElement("button")
        button.type = "button"
        button.className = "btn m-1 feather-icon-container"
        const picture = document.createElement("span")
        picture.className = "feather-icon-container"
        picture.innerHTML = icons[icon] ?? ""
        const label = document.createElement("label")
        label.textContent = text
        button.append(picture, label)
        button.addEventListener("click", action)
        buttonContainer.append(button)
    }
}

// px of the canvas, which can be shown smaller than it is
const pointOf = (e: MouseEvent | Touch): Point => {
    const { left, top, width, height } = canvas.getBoundingClientRect()
    const [x, y] = e instanceof MouseEvent ? [e.offsetX, e.offsetY] : [e.clientX - left, e.clientY - top]
    const toRange = (value: number, max: number): number => Math.max(0, Math.min(value, max))
    return {
        x: toRange((x * canvas.width) / width, canvas.width),
        y: toRange((y * canvas.height) / height, canvas.height),
    }
}

const markSpotAtCursor = (): void => {
    const next = spotAtCursor()
    if (!next) return
    markSpot(next)
    drawMap()
    drawCrosshair()
}

const listen = (): void => {
    window.addEventListener("resize", resizeMap)
    canvas.addEventListener("mousemove", (e) => moveCursor(pointOf(e)))
    canvas.addEventListener("click", markSpotAtCursor)
    canvas.addEventListener(
        "touchmove",
        (e) => {
            e.preventDefault()
            const [touch] = e.touches
            if (touch) moveCursor(pointOf(touch))
        },
        { passive: false }
    )
    canvas.addEventListener("touchend", markSpotAtCursor)
    moveButton.addEventListener("click", move)
}

startExtension({
    name,
    icons: buttons.map(({ icon }) => icon),
    onIcons: showButtons,
    onSettings: (saved) => {
        if (saved) readSettings(saved)
        listen()
        resizeMap()
        onThemeChange(drawMap)
    },
    onSettingsChanged: (values) => {
        readSettings(values)
        // it may be outside the new area
        markSpot(null)
        updateMargin()
        drawMap()
        saveSettings(name, settings)
    },
    onCommandResult,
})
