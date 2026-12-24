/*
 gcodeViewer - an extension of the WebUI: a 3D view of a G-code file, for 3D printers

 By Luc Lebosse, 2024. License: LGPL
*/
import "./style.css"
import {
    onThemeChange,
    openSettings,
    saveSettings,
    showDialog,
    startExtension,
    themeRgb,
} from "@fluidnc-webui/extension-kit"
import { version } from "../package.json"
import { getCamera, setView, turnSideways } from "./camera"
import { listenToPointer } from "./controls"
import { gl, openGl } from "./gl"
import { createGrid, createGridProgram, drawGrid } from "./grid"
import { perspectiveMatrix } from "./matrix"
import { createModel, createModelProgram, drawModel } from "./model"
import type { LayerRange } from "./model"
import { readSettings, settings, settingsFields } from "./settings"
import { readToolpath } from "./toolpath"
import type { Move } from "./toolpath"
import { viewNames } from "./views"

const name = "gcodeViewer"
const settingsTitle = "GCode Viewer Settings"

const aboutText = `<div class='modal-content'>
<h2>GCode Viewer Extension v${version}</h2>
<p>This ESP3D-WebUI extension is a WebGL-based G-code viewer designed to provide an interactive and high-performance visualization of G-code files directly in the web browser.</p>
<p>It offers the following features:</p>
<ul>
<li>Real-time 3D rendering of 3D printing toolpaths.</li>
<li>Efficient loading and processing of large G-code files.</li>
<li>Intuitive user interface with visualization controls.</li>
<li>Dynamic filtering of print layers.</li>
<li>Customizable viewing options (auto-rotation, axis inversion, etc.).</li>
<li>Performance optimizations for smooth experience even with complex models.</li>
</ul>
<p>
  Developed by <a href='https://github.com/luc-github/esp3d-webui' target='_blank'>Luc Lebosse</a>.
  Licensed under <a href='https://www.gnu.org/licenses/lgpl-3.0.en.html' target='_blank'>LGPL</a>.
  Copyright © 2024.
</p>
</div>`

// The page is ours: an element that is missing is a mistake in index.html
const element = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T
const canvas = element<HTMLCanvasElement>("glCanvas")
const fileInput = element<HTMLInputElement>("fileInput")
const progressBar = element("progressBar")
const startSlider = element<HTMLInputElement>("startLayerSlider")
const endSlider = element<HTMLInputElement>("endLayerSlider")

// radians per ms
const rotationSpeed = 0.0001
const defaultSide = 200

let icons: Record<string, string> = {}
let moves: Move[] = []
// mm: the longest side of the toolpath, with a margin
let side = defaultSide
let layers: LayerRange = { first: 0, last: 0 }
// false: the browser has no WebGL
let canDraw = false
let isBusy = false
// 0: not turning
let animationFrame = 0

const showBackground = (): void => gl.clearColor(...themeRgb("--color-base-100", "white"), 1)

const draw = (): void => {
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const projection = perspectiveMatrix(Math.PI / 4, canvas.width / canvas.height, 0.1, 10000)
    drawGrid(projection, getCamera())
    if (moves.length) drawModel(projection, getCamera(), side, layers)
}

// percent: from 100 on, the bar is hidden
const showProgress = (text: string, percent: number): void => {
    progressBar.style.display = percent < 100 ? "block" : "none"
    progressBar.style.width = `${percent}%`
    progressBar.textContent = `${text} ${percent.toFixed(1)}%`
}

const showAnimationState = (): void => {
    element("animateIcon").innerHTML = icons[animationFrame ? "CheckCircle" : "Circle"] ?? ""
}

const stopAnimation = (): void => {
    cancelAnimationFrame(animationFrame)
    animationFrame = 0
    showAnimationState()
}

const startAnimation = (): void => {
    let lastTime = performance.now()
    const turnOn = (time: number): void => {
        turnSideways(rotationSpeed * (time - lastTime), side)
        lastTime = time
        draw()
        animationFrame = requestAnimationFrame(turnOn)
    }
    animationFrame = requestAnimationFrame(turnOn)
    showAnimationState()
}

const showFront = (): void => {
    setView("front", side)
    draw()
}

const showLayers = (): void => {
    startSlider.value = String(layers.first)
    endSlider.value = String(layers.last)
    element("startLayerDisplay").textContent = String(layers.first + 1)
    element("endLayerDisplay").textContent = String(layers.last + 1)
}

const loadModel = async (): Promise<void> => {
    await createModel(moves, (done) => showProgress("Processing G-code:", done * 100))
    showProgress("", 100)
}

// One task at a time: reading a file, or loading its moves again after a change of the settings
const runTask = async (task: () => Promise<void>): Promise<void> => {
    isBusy = true
    try {
        await task()
    } catch (error) {
        console.error("Error processing file:", error)
        showProgress("", 100)
    } finally {
        isBusy = false
    }
}

const formatSize = (bytes: number): string => {
    const units = ["Bytes", "KB", "MB", "GB"]
    const unit = bytes ? Math.floor(Math.log(bytes) / Math.log(1024)) : 0
    return `${parseFloat((bytes / 1024 ** unit).toFixed(2))} ${units[unit]}`
}

const openFile = async (file: File): Promise<void> => {
    element("fileName").textContent = `${file.name} (${formatSize(file.size)})`
    moves = []
    showFront()
    const toolpath = await readToolpath(file, settings.invertXY, (done) => showProgress("Loading file:", done * 90))
    moves = toolpath.moves
    side = moves.length ? Math.ceil(toolpath.size / 10) * 10 + 10 : defaultSide
    createGrid(side)

    layers = { first: 0, last: Math.max(0, toolpath.layerCount - 1) }
    startSlider.max = endSlider.max = String(layers.last)
    showLayers()
    if (moves.length) element("layers_control").classList.remove("hidden")

    await loadModel()
    showFront()
}

const onFileChosen = (): void => {
    const file = fileInput.files?.[0]
    if (!file || isBusy) return
    stopAnimation()
    void runTask(() => openFile(file)).then(() => {
        // so that the same file can be chosen again
        fileInput.value = ""
    })
}

// The other end moves along, so that at least one layer is shown
const onLayerChosen = (slider: HTMLInputElement): void => {
    if (!isBusy && moves.length) {
        stopAnimation()
        const layer = Number(slider.value)
        layers =
            slider == startSlider
                ? { first: layer, last: Math.max(layer, layers.last) }
                : { first: Math.min(layer, layers.first), last: layer }
        draw()
    }
    showLayers()
}

const onSettingsItem = (): void => {
    if (!isBusy) openSettings(name, settingsTitle, settingsFields, settings)
    else
        showDialog({
            id: `${name}_please_wait`,
            title: settingsTitle,
            text: "Please wait end of processing. ",
            button: "S126",
        })
}

const applySettings = (values: Record<string, any>): void => {
    const previous = { ...settings }
    readSettings(values)
    saveSettings(name, settings)
    if (!canDraw) return
    const isChanged = (id: keyof typeof settings): boolean => settings[id] != previous[id]

    stopAnimation()
    if (isChanged("invertXY") || isChanged("invertFrontBack")) createGrid(side)
    if (moves.length && (isChanged("invertXY") || isChanged("showTravels"))) void runTask(loadModel).then(showFront)
    else if (isChanged("invertFrontBack") || isChanged("invertXY")) showFront()
}

const resizeCanvas = (): void => {
    stopAnimation()
    const { clientWidth, clientHeight } = canvas.parentElement ?? canvas
    canvas.width = clientWidth
    canvas.height = clientHeight
    draw()
}

const startViewer = (): void => {
    if (!openGl(canvas)) {
        alert("Failed to initialize WebGL. Your browser may not support this feature.")
        return
    }
    canDraw = createGridProgram() && createModelProgram()
    if (!canDraw) return
    showBackground()
    createGrid(side)
    setView("front", side)
    resizeCanvas()

    onThemeChange(() => {
        showBackground()
        createGrid(side)
        draw()
    })
    window.addEventListener("resize", resizeCanvas)
    for (const view of viewNames)
        element(`${view}View`).addEventListener("click", () => {
            setView(view, side)
            draw()
        })
    listenToPointer(canvas, {
        getSide: () => side,
        isBusy: () => isBusy,
        onStart: stopAnimation,
        onChange: draw,
    })
    fileInput.addEventListener("change", onFileChosen)
    for (const slider of [startSlider, endSlider]) slider.addEventListener("input", () => onLayerChosen(slider))
    element("uploadItem").addEventListener("click", () => fileInput.click())
    element("animateItem").addEventListener("click", () => (animationFrame ? stopAnimation() : startAnimation()))
}

const iconPlaces = { Settings: "settingsIcon", Info: "aboutIcon", Upload: "uploadButtonIcon", List: "drop-btn" }

startExtension({
    name,
    icons: [...Object.keys(iconPlaces), "CheckCircle", "Circle"],
    onIcons: (loaded) => {
        icons = loaded
        for (const [icon, id] of Object.entries(iconPlaces)) element(id).innerHTML = icons[icon] ?? ""
        showAnimationState()
        element("aboutItem").addEventListener("click", () =>
            showDialog({
                id: `${name}_about`,
                title: "About gcodeViewer",
                icon: "Info",
                text: aboutText,
                button: "S24",
            })
        )
    },
    onSettings: (saved) => {
        if (saved) readSettings(saved)
        element("settingsItem").addEventListener("click", onSettingsItem)
        startViewer()
        // inline: the rule for .loader-container in style.css is stronger than the WebUI's class "hidden"
        element("loaderContainer").style.display = "none"
    },
    onSettingsChanged: applySettings,
})
