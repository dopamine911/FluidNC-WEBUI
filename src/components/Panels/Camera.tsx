/*
 Camera.tsx - dashboard card with the picture of a camera (#60)

 An old picture must not look like a live one, since somebody may be watching the machine with it: when no new one comes
 the last one is dimmed, with its time. See Camera/watchCamera.ts for how that is known, and when it cannot be.
*/
import type { FunctionalComponent } from "preact"
import { useEffect, useRef, useState } from "preact/hooks"
import { AlertIcon, CameraIcon, DownloadIcon, PauseIcon, PlayIcon, RefreshIcon, SettingsIcon } from "../Icons"
import { useModalsContext, useSettingsContext, useToastsContext, useUiContext } from "../../contexts"
import { useSavePreferences } from "../../hooks"
import { useTargetContextFn } from "../../targets"
import { exportPreferencesSection } from "../../tabs/interface/exportHelper"
import { CameraSettingsForm, defaultCamera, isValidCamera } from "../Camera/CameraSettingsForm"
import { watchCamera } from "../Camera/watchCamera"
import type { CameraSettings, CameraState } from "../Camera/watchCamera"
import { getBrowserTime } from "../Helpers"
import { showModal } from "../Modal"
import { T } from "../Translations"
import { PanelCard } from "./Card"
import { press } from "./axisCommands"

const iconSize = "1rem" as any
const saveButtonId = "saveCameraBtn"

// Turned and mirrored on the canvas itself, so a saved picture looks the same
const draw = (
    canvas: HTMLCanvasElement,
    picture: CanvasImageSource & { width: number; height: number },
    { turn, mirrorX, mirrorY }: CameraSettings
): void => {
    const { width, height } =
        picture instanceof HTMLImageElement
            ? { width: picture.naturalWidth, height: picture.naturalHeight }
            : { width: picture.width, height: picture.height }
    const isUpright = turn % 180 == 0
    const shownWidth = isUpright ? width : height
    const shownHeight = isUpright ? height : width
    // setting the size also clears the canvas: only when it changes
    if (canvas.width != shownWidth) canvas.width = shownWidth
    if (canvas.height != shownHeight) canvas.height = shownHeight
    const context = canvas.getContext("2d")
    if (!context) return
    context.setTransform(1, 0, 0, 1, shownWidth / 2, shownHeight / 2)
    context.scale(mirrorX ? -1 : 1, mirrorY ? -1 : 1)
    context.rotate((turn * Math.PI) / 180)
    context.drawImage(picture, -width / 2, -height / 2)
}

const clock = (time: number): string => new Date(time).toLocaleTimeString()

const saveCanvas = (canvas: HTMLCanvasElement): void =>
    canvas.toBlob((jpeg) => {
        if (!jpeg) return
        const link = document.createElement("a")
        link.href = URL.createObjectURL(jpeg)
        link.download = `camera-${getBrowserTime(Date.now()).replace(/[:T ]/g, "-")}.jpg`
        link.click()
        URL.revokeObjectURL(link.href)
    }, "image/jpeg")

const CameraView: FunctionalComponent<{ camera: CameraSettings; onSettings: () => void }> = ({
    camera,
    onSettings,
}) => {
    const { address, kind, seconds } = camera
    const [state, setState] = useState<CameraState>("waiting")
    // of the last picture; 0: none yet
    const [seenAt, setSeenAt] = useState(0)
    const [canSave, setCanSave] = useState(false)
    const [isPaused, setIsPaused] = useState(false)
    // the card is open, not behind another one in full screen, and the browser tab is in front
    const [isInView, setIsInView] = useState(true)
    const [attempt, setAttempt] = useState(0)
    const box = useRef<HTMLDivElement>(null)
    const canvas = useRef<HTMLCanvasElement>(null)
    const lastAt = useRef(0)
    const look = useRef(camera)
    look.current = camera

    useEffect(() => {
        const check = () => setIsInView(!document.hidden && Boolean(box.current?.offsetWidth))
        const observer = new ResizeObserver(check)
        if (box.current) observer.observe(box.current)
        document.addEventListener("visibilitychange", check)
        return () => {
            observer.disconnect()
            document.removeEventListener("visibilitychange", check)
        }
    }, [])

    // Not watched while nobody sees it: many cameras serve one viewer only, and it takes the WiFi's time
    useEffect(() => {
        if (isPaused || !isInView) return
        return watchCamera(
            { address, kind, seconds },
            {
                onPicture: (picture, isReadable) => {
                    if (canvas.current) draw(canvas.current, picture, look.current)
                    lastAt.current = Date.now()
                    setCanSave(isReadable)
                },
                onState: (next) => {
                    setState(next)
                    setSeenAt(lastAt.current)
                },
            }
        )
    }, [address, kind, seconds, isPaused, isInView, attempt])

    const tryNow = () => setAttempt((count) => count + 1)
    const isOld = seenAt > 0 && !isPaused && (state == "lost" || state == "waiting")

    if (state == "failed" && !isPaused) {
        const [before, after] = T("S406").split("$")
        return (
            <div ref={box} class="flex flex-col items-center justify-center flex-auto gap-3 min-h-72 p-6 text-center">
                <AlertIcon class="text-warning" size={40} />
                <strong class="text-lg font-semibold">{T("S405")}</strong>
                <p class="m-0 max-w-sm text-sm">
                    {before}
                    <span class="font-mono wrap-anywhere">{address}</span>
                    {after}
                </p>
                <div class="flex flex-wrap justify-center gap-2 max-sm:[&>button]:h-11">
                    <button type="button" class="btn gap-2" onClick={(e) => press(e, onSettings)}>
                        <SettingsIcon size={iconSize} />
                        {T("S404")}
                    </button>
                    <button type="button" class="btn btn-primary gap-2" onClick={(e) => press(e, tryNow)}>
                        <RefreshIcon size={iconSize} />
                        {T("S337")}
                    </button>
                </div>
            </div>
        )
    }

    const status = () => {
        if (isPaused) return <span class="truncate">{T("S410")}</span>
        if (state == "live")
            return (
                <>
                    <span class="size-2 shrink-0 rounded-full bg-success" />
                    <span class="truncate">{T("S407")}</span>
                </>
            )
        if (state == "video")
            return (
                <span class="truncate" title={T("S409")}>
                    {T("S408")}
                </span>
            )
        return (
            <>
                <span class="loading loading-spinner loading-sm shrink-0" />
                <span class="truncate">{T(state == "lost" ? "S415" : "S429")}</span>
            </>
        )
    }

    return (
        <div ref={box} class="flex flex-col flex-auto gap-3 min-h-0 p-3">
            <div class="relative flex flex-auto items-center justify-center min-h-0 bg-base-200 overflow-hidden">
                <canvas
                    ref={canvas}
                    role="img"
                    aria-label={T("S400")}
                    // before the first picture as high as most of them will be
                    class={`block w-full max-h-full object-contain ${seenAt || state == "video" ? "" : "aspect-4/3"} ${isOld ? "opacity-35" : ""}`}
                />
                {isPaused && (
                    <span class="badge badge-warning gap-1.5 absolute top-2 left-2 font-semibold">
                        <PauseIcon size={14} />
                        {T("S411")} {clock(seenAt)}
                    </span>
                )}
                {isOld && state == "lost" && (
                    <div role="alert" class="alert alert-warning absolute inset-x-3">
                        <AlertIcon class="shrink-0" />
                        <span>
                            <strong>{T("S413").replace("$", clock(seenAt))}</strong> {T("S414")}
                        </span>
                    </div>
                )}
            </div>
            <div class="flex shrink-0 items-center gap-2 max-sm:[&>button]:h-11">
                <span class="flex flex-1 items-center gap-2 min-w-0 text-sm" role="status">
                    {status()}
                </span>
                {canSave && (
                    <button
                        type="button"
                        class="btn btn-sm gap-2"
                        onClick={(e) => press(e, () => canvas.current && saveCanvas(canvas.current))}>
                        <DownloadIcon size={iconSize} />
                        {T("S416")}
                    </button>
                )}
                {state == "lost" && !isPaused ? (
                    <button type="button" class="btn btn-sm btn-primary gap-2" onClick={(e) => press(e, tryNow)}>
                        <RefreshIcon size={iconSize} />
                        {T("S337")}
                    </button>
                ) : (
                    <button
                        type="button"
                        class={`btn btn-sm gap-2 ${isPaused ? "btn-primary" : ""}`}
                        // nothing to hold before the first picture
                        disabled={!isPaused && lastAt.current == 0}
                        onClick={(e) =>
                            press(e, () => {
                                setSeenAt(lastAt.current)
                                setIsPaused(!isPaused)
                            })
                        }>
                        {isPaused ? <PlayIcon size={iconSize} /> : <PauseIcon size={iconSize} />}
                        {T(isPaused ? "S412" : "S430")}
                    </button>
                )}
            </div>
        </div>
    )
}

const CameraPanel: FunctionalComponent = () => {
    const { interfaceSettings } = useSettingsContext()
    const { uisettings } = useUiContext()
    const { modals } = useModalsContext()
    const { toasts } = useToastsContext()
    const savePreferences = useSavePreferences()
    const [, redraw] = useState(0)
    const saved: Partial<CameraSettings> | undefined = interfaceSettings.current.custom?.camera
    const camera: CameraSettings = { ...defaultCamera, ...saved }

    const save = (next: CameraSettings): void => {
        const custom = { ...interfaceSettings.current.custom, camera: next }
        const { extensions } = interfaceSettings.current
        savePreferences(
            // the settings as they were loaded: unsaved changes on the Settings page stay unsaved
            { settings: exportPreferencesSection(uisettings.current, false), custom, extensions },
            {
                onSuccess: () => {
                    interfaceSettings.current.custom = custom
                    redraw((count) => count + 1)
                },
                onFail: () => toasts.addToast({ content: T("S428"), type: "error" }),
            }
        )
    }

    const openSettings = (): void => {
        let edited = camera
        // writing to the flash may stall the motion
        const canSave = () => isValidCamera(edited) && !useTargetContextFn.isBusy()
        showModal({
            modals,
            id: "cameraSettings",
            title: T("S404"),
            content: (
                <CameraSettingsForm
                    start={camera}
                    onChange={(next) => {
                        edited = next
                        const button = document.getElementById(saveButtonId) as HTMLButtonElement | null
                        if (button) button.disabled = !canSave()
                    }}
                />
            ),
            button2: { text: T("S28") },
            button1: {
                id: saveButtonId,
                text: T("S61"),
                cb: () => {
                    if (canSave()) save(edited)
                    else if (useTargetContextFn.isBusy()) toasts.addToast({ content: T("S297"), type: "error" })
                },
            },
        })
    }

    return (
        <PanelCard
            id="cameraPanel"
            icon={<CameraIcon />}
            title={T("S400")}
            fillsFullScreen
            menu={[{ label: T("S404"), icon: <SettingsIcon size={iconSize} />, onClick: openSettings }]}>
            {camera.address ? (
                // another camera is another picture: nothing of the old one stays
                <CameraView key={camera.address} camera={camera} onSettings={openSettings} />
            ) : (
                <div class="flex flex-col items-center justify-center flex-auto gap-3 min-h-72 p-6 text-center">
                    <CameraIcon class="text-primary" size={40} />
                    <strong class="text-lg font-semibold">{T("S401")}</strong>
                    <p class="m-0 max-w-sm text-sm">{T("S402")}</p>
                    <button
                        type="button"
                        class="btn btn-primary gap-2 max-sm:h-11"
                        onClick={(e) => press(e, openSettings)}>
                        <SettingsIcon size={iconSize} />
                        {T("S403")}
                    </button>
                </div>
            )}
        </PanelCard>
    )
}

const CameraPanelElement = {
    id: "cameraPanel",
    content: <CameraPanel />,
    name: "S400",
    icon: <CameraIcon />,
    show: "showcamerapanel",
    onstart: "opencameraonstart",
    settingid: "camera",
}

export { CameraPanel, CameraPanelElement }
