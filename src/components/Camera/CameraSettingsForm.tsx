/*
 CameraSettingsForm.tsx - content of the window "Camera settings"
*/
import type { ComponentChildren, FunctionalComponent } from "preact"
import { useState } from "preact/hooks"
import { T } from "../Translations"
import { useMachineLocks } from "../Panels/axisCommands"
import type { CameraSettings } from "./watchCamera"

const defaultCamera: CameraSettings = {
    address: "",
    kind: "video",
    seconds: 2,
    turn: 0,
    mirrorX: false,
    mirrorY: false,
}
const turns = [0, 90, 180, 270] as const
const shortestInterval = 0.5

// An empty address takes the camera away again
const isValidCamera = ({ address, kind, seconds }: CameraSettings): boolean =>
    (address == "" || /^https?:\/\/[^\s/]/i.test(address)) && (kind == "video" || seconds >= shortestInterval)

interface RowProps {
    // id of the control; a group of buttons has none
    controlId?: string
    label: string
    help?: string
    children: ComponentChildren
}

const Row: FunctionalComponent<RowProps> = ({ controlId, label, help, children }) => (
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 border-t border-base-300">
        <div class="flex-1 min-w-40">
            {controlId ? <label for={controlId}>{label}</label> : <span>{label}</span>}
            {help && <div class="text-sm opacity-80">{help}</div>}
        </div>
        {children}
    </div>
)

interface FormProps {
    start: CameraSettings
    onChange: (camera: CameraSettings) => void
}

const CameraSettingsForm: FunctionalComponent<FormProps> = ({ start, onChange }) => {
    const { busy } = useMachineLocks()
    const [camera, setCamera] = useState(start)
    const change = (changed: Partial<CameraSettings>): void => {
        const next = { ...camera, ...changed }
        setCamera(next)
        onChange(next)
    }
    const isAddressWrong = !isValidCamera({ ...camera, kind: "video" })
    const toggle = (id: string, label: string, key: "mirrorX" | "mirrorY") => (
        <Row controlId={id} label={label}>
            <input
                id={id}
                type="checkbox"
                class="toggle toggle-primary"
                checked={camera[key]}
                onChange={(e) => change({ [key]: e.currentTarget.checked })}
            />
        </Row>
    )
    return (
        <>
            <div class="flex flex-col gap-1 mb-3">
                <label for="cameraAddress" class="text-sm">
                    {T("S417")}
                </label>
                <input
                    id="cameraAddress"
                    type="url"
                    class={`input w-full font-mono ${isAddressWrong ? "input-error" : ""}`}
                    placeholder="http://192.168.1.50:81/stream"
                    value={camera.address}
                    aria-invalid={isAddressWrong}
                    onInput={(e) => change({ address: e.currentTarget.value.trim() })}
                />
                {isAddressWrong && <p class="m-0 text-sm text-error">{T("S427")}</p>}
                <p class="m-0 text-sm opacity-80">{T("S418")}</p>
            </div>
            <Row controlId="cameraKind" label={T("S419")}>
                <select
                    id="cameraKind"
                    class="select w-44"
                    value={camera.kind}
                    onChange={(e) => change({ kind: e.currentTarget.value == "pictures" ? "pictures" : "video" })}>
                    <option value="video">{T("S420")}</option>
                    <option value="pictures">{T("S421")}</option>
                </select>
            </Row>
            <Row controlId="cameraSeconds" label={T("S422")} help={T("S423")}>
                <div class="input w-44">
                    <input
                        id="cameraSeconds"
                        type="number"
                        class="grow min-w-0 tabular-nums"
                        min={shortestInterval}
                        step={shortestInterval}
                        value={camera.seconds}
                        disabled={camera.kind == "video"}
                        onInput={(e) => change({ seconds: Number(e.currentTarget.value) })}
                    />
                    <span class="text-sm opacity-80">s</span>
                </div>
            </Row>
            <Row label={T("S424")}>
                <div class="join" role="radiogroup" aria-label={T("S424")}>
                    {turns.map((turn) => (
                        <button
                            key={turn}
                            type="button"
                            role="radio"
                            aria-checked={camera.turn == turn}
                            class={`btn btn-sm join-item max-sm:h-11 ${camera.turn == turn ? "btn-primary" : ""}`}
                            onClick={() => change({ turn })}>
                            {turn}°
                        </button>
                    ))}
                </div>
            </Row>
            {toggle("cameraMirrorX", T("S425"), "mirrorX")}
            {toggle("cameraMirrorY", T("S426"), "mirrorY")}
            {busy && <p class="m-0 mt-2 text-sm text-error">{T("S297")}</p>}
        </>
    )
}

export { CameraSettingsForm, defaultCamera, isValidCamera }
