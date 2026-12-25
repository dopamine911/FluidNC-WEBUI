/*
 Toolpath.tsx - dashboard card with the path of a file from above: what is cut, what is left, and where the tool is (#61)

 Which file: Toolpath/toolpathStore.ts. How the file becomes a path: Toolpath/parseGcode.ts.
*/
import type { ComponentChildren, FunctionalComponent } from "preact"
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks"
import { AlertIcon, FileIcon, FilesIcon, FitIcon, InfoIcon, ToolpathIcon, ZoomInIcon, ZoomOutIcon } from "../Icons"
import { useTargetContext } from "../../targets"
import { isJobFile } from "../../targets/CNC/FluidNC/jobProgress"
import type { Job } from "../../targets/CNC/FluidNC/jobProgress"
import { drawBase, drawDone, fitView, prepare, toPixel } from "../Toolpath/drawPath"
import type { Size, View } from "../Toolpath/drawPath"
import type { AxisLimits } from "../Toolpath/limits"
import type { AxisName, Range, Toolpath } from "../Toolpath/parseGcode"
import { findToolIndex } from "../Toolpath/toolPosition"
import { maxMegabytes, stopReading, toolpathFile } from "../Toolpath/toolpathStore"
import type { ToolpathFile } from "../Toolpath/toolpathStore"
import { excessText, useExcess } from "../Toolpath/useExcess"
import type { AxisOffsets } from "../Toolpath/useExcess"
import { T } from "../Translations"
import { PanelCard } from "./Card"
import { press, useMachineLocks } from "./axisCommands"

const iconSize = "1rem" as any
const zoomStep = 1.5
const maxZoom = 40
const followZoom = 3

const extent = (range: Range | undefined): number => (range ? range.max - range.min : 0)

// The machine's travel, seen from the work zero
const inWorkCoordinates = (limits: AxisLimits, offsets: AxisOffsets): AxisLimits =>
    Object.fromEntries(
        (Object.entries(limits) as [AxisName, Range][]).map(([axis, { min, max }]) => {
            const offset = offsets[axis] ?? 0
            return [axis, { min: min - offset, max: max - offset }]
        })
    )

const Notice: FunctionalComponent<{ icon: ComponentChildren; title: string; children?: ComponentChildren }> = ({
    icon,
    title,
    children,
}) => (
    <div class="flex flex-col items-center justify-center flex-auto gap-3 min-h-72 p-6 text-center">
        {icon}
        <strong class="max-w-full text-lg font-semibold wrap-anywhere">{title}</strong>
        {children}
    </div>
)

const Fact: FunctionalComponent<{ name: string; children: ComponentChildren }> = ({ name, children }) => (
    <div class="flex items-baseline gap-2">
        <span class="text-sm">{name}</span>
        <strong class="font-mono text-sm tabular-nums">{children}</strong>
    </div>
)

const LegendLine: FunctionalComponent<{ label: string; class?: string; width: number; dash?: string }> = ({
    label,
    class: extraClass = "",
    width,
    dash,
}) => (
    <span class="flex items-center gap-1.5">
        <svg aria-hidden="true" width="20" height="8" viewBox="0 0 20 8" class={extraClass}>
            <line
                x1="1"
                y1="4"
                x2="19"
                y2="4"
                stroke="currentColor"
                stroke-width={width}
                stroke-dasharray={dash}
                stroke-linecap="round"
            />
        </svg>
        {label}
    </span>
)

interface PathViewProps {
    file: ToolpathFile
    toolpath: Toolpath
    // undefined: this file is not running
    job?: Job
}

const PathView: FunctionalComponent<PathViewProps> = ({ file, toolpath, job }) => {
    const { positions } = useTargetContext() as unknown as { positions: Record<string, string | undefined> }
    const { excess, limits, offsets } = useExcess(toolpath)
    const [size, setSize] = useState<Size>({ width: 0, height: 0 })
    const [zoom, setZoom] = useState(1)
    const [isFollowing, setIsFollowing] = useState(false)
    const [showRapids, setShowRapids] = useState(true)
    // where the drawing was dragged to, in mm
    const [middle, setMiddle] = useState<{ x: number; y: number } | undefined>()
    const box = useRef<HTMLDivElement>(null)
    const base = useRef<HTMLCanvasElement>(null)
    const top = useRef<HTMLCanvasElement>(null)
    const done = useRef({ key: "", index: 0 })
    const dragFrom = useRef<{ x: number; y: number; view: View } | undefined>(undefined)

    const tool = (["wx", "wy", "wz"] as const).map((axis) => Number(positions[axis])) as [number, number, number]
    const [toolX, toolY] = tool
    const isToolKnown = !isNaN(toolX) && !isNaN(toolY)
    const whole = fitView(toolpath.travel, size)
    const place = isFollowing && isToolKnown ? { x: toolX, y: toolY } : (middle ?? whole)
    const view: View = { x: place.x, y: place.y, pixelsPerMm: whole.pixelsPerMm * zoom }
    const isOutside = excess.length > 0
    const work = isOutside ? inWorkCoordinates(limits, offsets) : undefined
    const theme = document.documentElement.dataset.theme
    const viewKey = [view.x, view.y, view.pixelsPerMm, size.width, size.height, theme].join()
    const limitsKey = work ? JSON.stringify(work) : ""

    useEffect(() => {
        const element = box.current
        if (!element) return
        const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight })
        const observer = new ResizeObserver(measure)
        observer.observe(element)
        measure()
        return () => observer.disconnect()
    }, [])

    // The newest values, for the effects below: they run only when something changes that shows
    const drawAll = useRef(() => {})
    drawAll.current = () => {
        if (base.current && size.width) drawBase(base.current, toolpath, view, size, { showRapids, limits: work })
    }
    useLayoutEffect(() => drawAll.current(), [toolpath, viewKey, showRapids, limitsKey])

    // Only what is new since the last report is drawn: a large file has hundreds of thousands of lines
    const percent = job && !job.loops ? job.percent : undefined
    const drawProgress = useRef(() => {})
    drawProgress.current = () => {
        const canvas = top.current
        if (!canvas || !size.width) return
        const key = [viewKey, file.path, job?.startedAt].join()
        const isNewView = done.current.key != key
        const isSameJob = done.current.key.endsWith([file.path, job?.startedAt].join())
        const context = isNewView ? prepare(canvas, size) : canvas.getContext("2d")
        const last = isSameJob ? done.current.index : 0
        done.current = { key, index: last }
        if (percent == undefined || !isToolKnown || !context) return
        // never backwards: FluidNC does not run a line twice without a loop
        const index = Math.max(last, findToolIndex(toolpath, percent, tool))
        drawDone(canvas, context, toolpath, view, size, isNewView ? 0 : last, index, [toolX, toolY])
        done.current.index = index
    }
    const toolKey = tool.join()
    useLayoutEffect(() => drawProgress.current(), [toolpath, viewKey, percent, toolKey])

    const [markLeft, markTop] = toPixel(view, size, toolX, toolY)
    const isMarkInView =
        isToolKnown && markLeft >= 0 && markTop >= 0 && markLeft <= size.width && markTop <= size.height
    const part = `${extent(toolpath.cuts.x).toFixed(1)} × ${extent(toolpath.cuts.y).toFixed(1)} mm`
    const zoomTo = (next: number): void => {
        // the place in the middle stays there
        if (!middle && next > 1) setMiddle({ x: view.x, y: view.y })
        if (next <= 1) setMiddle(undefined)
        setZoom(next)
    }
    const switchClass = (isOn: boolean) => `btn btn-sm max-sm:h-11 ${isOn ? "btn-primary" : ""}`

    return (
        <div class="flex flex-col flex-auto gap-3 min-h-0 p-3">
            <div class="flex shrink-0 items-center gap-2 min-w-0">
                <FileIcon class="shrink-0 text-primary" size={18} />
                <strong class="flex-1 min-w-0 truncate" title={file.path}>
                    {file.name}
                </strong>
            </div>
            {isOutside && (
                <div role="alert" class="alert alert-warning shrink-0">
                    <AlertIcon class="shrink-0" />
                    <div>
                        <strong>{excessText(excess)}</strong> {!job && T("S443")}
                    </div>
                </div>
            )}
            <div
                ref={box}
                class={`relative shrink-0 aspect-4/3 in-[.fills-full-screen]:aspect-auto in-[.fills-full-screen]:flex-1 in-[.fills-full-screen]:min-h-40 bg-base-200 overflow-hidden ${zoom > 1 ? "cursor-grab touch-none" : ""}`}
                role="img"
                aria-label={T("S455").replace("$1", file.name).replace("$2", part)}
                onPointerDown={(e) => {
                    if (zoom <= 1) return
                    e.currentTarget.setPointerCapture(e.pointerId)
                    dragFrom.current = { x: e.clientX, y: e.clientY, view }
                }}
                onPointerMove={(e) => {
                    const from = dragFrom.current
                    if (!from) return
                    setIsFollowing(false)
                    setMiddle({
                        x: from.view.x - (e.clientX - from.x) / view.pixelsPerMm,
                        y: from.view.y + (e.clientY - from.y) / view.pixelsPerMm,
                    })
                }}
                onPointerUp={() => (dragFrom.current = undefined)}
                onPointerCancel={() => (dragFrom.current = undefined)}>
                <canvas ref={base} class="absolute inset-0 size-full" />
                <canvas ref={top} class="absolute inset-0 size-full" />
                {isMarkInView && (
                    <svg
                        aria-hidden="true"
                        data-tool
                        width="44"
                        height="44"
                        viewBox="-22 -22 44 44"
                        class="absolute text-info pointer-events-none"
                        style={{ left: `${markLeft - 22}px`, top: `${markTop - 22}px` }}>
                        <path d="M-21 0H21M0 -21V21" stroke="currentColor" stroke-width="2" />
                        <circle r="6" fill="currentColor" stroke="var(--color-base-100)" stroke-width="2" />
                    </svg>
                )}
            </div>
            <div class="flex shrink-0 flex-wrap items-center justify-between gap-2">
                <div class="join">
                    {[
                        {
                            label: "S444",
                            icon: <ZoomOutIcon size={iconSize} />,
                            isOff: zoom <= 1,
                            action: () => zoomTo(Math.max(1, zoom / zoomStep)),
                        },
                        {
                            label: "S445",
                            icon: <ZoomInIcon size={iconSize} />,
                            isOff: zoom >= maxZoom,
                            action: () => zoomTo(Math.min(maxZoom, zoom * zoomStep)),
                        },
                        {
                            label: "S446",
                            icon: <FitIcon size={iconSize} />,
                            isOff: false,
                            action: () => {
                                setIsFollowing(false)
                                zoomTo(1)
                            },
                        },
                    ].map(({ label, icon, isOff, action }) => (
                        <button
                            key={label}
                            type="button"
                            class="btn btn-sm btn-square join-item max-sm:size-11"
                            title={T(label)}
                            aria-label={T(label)}
                            disabled={isOff}
                            onClick={(e) => press(e, action)}>
                            {icon}
                        </button>
                    ))}
                </div>
                <div class="flex gap-2">
                    <button
                        type="button"
                        class={switchClass(isFollowing)}
                        aria-pressed={isFollowing}
                        onClick={(e) =>
                            press(e, () => {
                                if (!isFollowing) setZoom(Math.max(zoom, followZoom))
                                else setMiddle({ x: view.x, y: view.y })
                                setIsFollowing(!isFollowing)
                            })
                        }>
                        {T("S447")}
                    </button>
                    <button
                        type="button"
                        class={switchClass(showRapids)}
                        aria-pressed={showRapids}
                        onClick={(e) => press(e, () => setShowRapids(!showRapids))}>
                        {T("S448")}
                    </button>
                </div>
            </div>
            <div class="flex shrink-0 flex-wrap gap-x-3 gap-y-1 text-xs">
                {percent != undefined && <LegendLine label={T("S449")} width={3} class="text-primary" />}
                <LegendLine label={T(percent != undefined ? "S450" : "S449")} width={1.5} class="opacity-60" />
                {showRapids && <LegendLine label={T("S451")} width={1} dash="4 4" class="opacity-60" />}
            </div>
            <div class="flex shrink-0 flex-wrap gap-x-5 gap-y-1 pt-3 border-t border-base-300">
                <Fact name={T("S266")}>{part}</Fact>
                {toolpath.cuts.z && <Fact name={T("S453")}>{toolpath.cuts.z.min.toFixed(3)} mm</Fact>}
            </div>
            {toolpath.isPartial && <p class="m-0 shrink-0 text-sm">{T("S454")}</p>}
        </div>
    )
}

const ToolpathPanel: FunctionalComponent = () => {
    const { job } = useTargetContext() as unknown as { job?: Job | null }
    const { busy } = useMachineLocks()
    const file = toolpathFile.value
    const isRunning = isJobFile(job, file?.path ?? "")

    // FluidNC would not send the rest
    useEffect(() => {
        if (busy) stopReading()
    }, [busy])

    const content = () => {
        if (job && !isRunning)
            return (
                <Notice icon={<InfoIcon class="text-primary" size={40} />} title={T("S437")}>
                    <p class="m-0 max-w-sm text-sm">{T("S438")}</p>
                </Notice>
            )
        if (!file)
            return (
                <Notice icon={<ToolpathIcon class="text-primary" size={40} />} title={T("S432")}>
                    <p class="m-0 max-w-sm text-sm">{T("S433")}</p>
                    <a href="#/files" class="btn btn-primary gap-2 no-underline max-sm:h-11">
                        <FilesIcon size={iconSize} />
                        {T("S435")}
                    </a>
                </Notice>
            )
        if (file.state == "reading")
            return (
                <div class="flex flex-col justify-center flex-auto gap-2 min-h-72 p-6">
                    <div class="flex items-baseline justify-between gap-3">
                        <span class="wrap-anywhere">{T("S436").replace("$", file.name)}</span>
                        <strong class="tabular-nums">{file.percent}%</strong>
                    </div>
                    <div
                        class="h-2 bg-base-300 rounded-full overflow-hidden"
                        role="progressbar"
                        aria-label={T("S436").replace("$", file.name)}
                        aria-valuenow={file.percent}
                        aria-valuemin={0}
                        aria-valuemax={100}>
                        <div class="h-full bg-primary" style={{ width: `${file.percent}%` }} />
                    </div>
                </div>
            )
        if (file.state == "large" || !file.toolpath)
            return (
                <Notice icon={<AlertIcon class="text-warning" size={40} />} title={file.name}>
                    <p class="m-0 max-w-sm text-sm">
                        {file.state == "large" ? T("S440").replace("$", String(maxMegabytes)) : T("S441")}
                    </p>
                </Notice>
            )
        // no place is ever named in it, such as in a file with only relative moves
        if (!file.toolpath.travel.x || !file.toolpath.travel.y || file.toolpath.count < 2)
            return (
                <Notice icon={<InfoIcon class="text-primary" size={40} />} title={file.name}>
                    <p class="m-0 max-w-sm text-sm">
                        {T("S457")} {file.toolpath.isPartial && T("S454")}
                    </p>
                </Notice>
            )
        // another file starts with a view of its own
        return <PathView key={`${file.fs}${file.path}`} file={file} toolpath={file.toolpath} job={job ?? undefined} />
    }

    return (
        <PanelCard id="toolpathPanel" icon={<ToolpathIcon />} title={T("S431")} fillsFullScreen>
            {content()}
        </PanelCard>
    )
}

const ToolpathPanelElement = {
    id: "toolpathPanel",
    content: <ToolpathPanel />,
    name: "S431",
    icon: <ToolpathIcon />,
    show: "showtoolpathpanel",
    onstart: "opentoolpathonstart",
    settingid: "toolpath",
}

export { ToolpathPanel, ToolpathPanelElement }
