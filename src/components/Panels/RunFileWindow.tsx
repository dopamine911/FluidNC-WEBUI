/*
 RunFileWindow.tsx - content and buttons of the question before a file is run: what the machine is set to, and a warning
 when the overrides are not at 100%, which is easily left over from the last job
*/
import type { ComponentChildren, FunctionalComponent } from "preact"
import { AlertIcon, DefaultsIcon, FileIcon, RunIcon } from "../Icons"
import { useTargetCommands } from "../../hooks/useTargetCommands"
import { useTargetContext } from "../../targets"
import { liveCodes, type Accessories } from "../../targets/CNC/FluidNC/liveState"
import { toolpathFile } from "../Toolpath/toolpathStore"
import { excessText, useExcess } from "../Toolpath/useExcess"
import { T } from "../Translations"
import { press, shownAxes, useMachineLocks } from "./axisCommands"

const iconSize = "1rem" as any
const normalPercent = 100
const overrideNames = { feed: "CN9", spindle: "CN64", rapid: "CN63" } as const
const resetCommands = { feed: "#FO100#", spindle: "#SSO100#", rapid: "#RO100#" } as const
type OverrideId = keyof typeof overrideNames

// undefined values: FluidNC has not reported them yet, and nothing is said about them
const useChangedOverrides = () => {
    const { overrides } = useTargetContext() as unknown as { overrides: Partial<Record<OverrideId, string>> }
    return (Object.keys(overrideNames) as OverrideId[])
        .filter((id) => overrides[id] != undefined && Number(overrides[id]) != normalPercent)
        .map((id) => ({ id, percent: Number(overrides[id]) }))
}

const Fact: FunctionalComponent<{ label: string; children: ComponentChildren }> = ({ label, children }) => (
    <div class="flex items-baseline justify-between gap-4 py-2 border-t border-base-300">
        <span class="text-sm">{label}</span>
        <span class="font-mono font-semibold tabular-nums text-right">{children}</span>
    </div>
)

// What the path of the file says about it. It is read while the question is open, which stops nobody from starting
const ToolpathNote: FunctionalComponent<{ path: string }> = ({ path }) => {
    const file = toolpathFile.value?.path == path ? toolpathFile.value : undefined
    const { excess } = useExcess(file?.toolpath)
    if (file?.state == "reading")
        return (
            <p class="flex items-center gap-2 m-0 mb-3 text-sm">
                <span class="loading loading-spinner loading-sm shrink-0" />
                {T("S456")} {file.percent}%
            </p>
        )
    if (excess.length == 0) return null
    return (
        <div role="alert" class="alert alert-warning mb-3">
            <AlertIcon class="shrink-0" />
            <div>
                <strong>{excessText(excess)}</strong> {T("S443")}
            </div>
        </div>
    )
}

interface RunFileDetailsProps {
    name: string
    // as text
    size: string
    drive: string
    // on its drive, with its folder
    path: string
}

const RunFileDetails: FunctionalComponent<RunFileDetailsProps> = ({ name, size, drive, path }) => {
    const { positions, states, accessories } = useTargetContext() as unknown as {
        positions: Record<string, string>
        states?: Record<string, { value: string | number } | undefined>
        accessories?: Accessories
    }
    const changed = useChangedOverrides()
    const axes = shownAxes(positions)
    const system = states?.coordinate_system_select?.value
    const tool = states?.active_tool?.value
    // "M5" alone says little
    const codeText = (codes: string[]) =>
        codes.map((code) => (code == "M5" || code == "M9" ? `${T("S369")} (${code})` : code)).join(" ")
    const codes = accessories && liveCodes(accessories)
    return (
        <>
            <div class="flex items-center gap-3 mb-4">
                <FileIcon class="shrink-0 text-primary" />
                <div class="min-w-0">
                    <div class="font-semibold text-lg wrap-anywhere">{name}</div>
                    <div class="text-sm">{[size, drive].filter(Boolean).join(", ")}</div>
                </div>
            </div>
            {changed.length > 0 && (
                <div role="alert" class="alert alert-warning mb-3">
                    <AlertIcon class="shrink-0" />
                    <div>
                        <strong>{T("S366")}</strong>{" "}
                        {changed.map(({ id, percent }) => `${T(overrideNames[id])} ${percent}%`).join(", ")}
                    </div>
                </div>
            )}
            <ToolpathNote path={path} />
            {axes.length > 0 && (
                <Fact label={system ? `WPos, ${T("CN46")} ${system}` : "WPos"}>
                    {axes.map((letter) => (
                        <div key={letter}>
                            {letter.toUpperCase()} {positions[`w${letter}`] ?? "–"}
                        </div>
                    ))}
                </Fact>
            )}
            {tool != undefined && <Fact label={T("CN39")}>T{tool}</Fact>}
            {codes && <Fact label={T("CN36")}>{codeText(codes.spindle_mode)}</Fact>}
            {codes && <Fact label={T("CN38")}>{codeText(codes.coolant_mode)}</Fact>}
        </>
    )
}

const RunFileButtons: FunctionalComponent<{ onCancel: () => void; onRun: () => void }> = ({ onCancel, onRun }) => {
    const { targetCommands } = useTargetCommands()
    // a job may start, or an alarm come, while the question is open
    const { locked } = useMachineLocks()
    const changed = useChangedOverrides()
    return (
        <div class="flex flex-wrap justify-end gap-2 w-full">
            {changed.length > 0 && (
                <button
                    type="button"
                    class="btn gap-2 sm:me-auto max-sm:h-11 max-sm:flex-1"
                    onClick={(e) =>
                        press(e, () => targetCommands(changed.map(({ id }) => resetCommands[id]).join(";"), ";"))
                    }>
                    <DefaultsIcon size={iconSize} />
                    {T("S367")}
                </button>
            )}
            <button type="button" class="btn max-sm:h-11 max-sm:flex-1" onClick={(e) => press(e, onCancel)}>
                {T("S28")}
            </button>
            <button
                type="button"
                id="btnRunFile"
                class={`btn btn-success gap-2 max-sm:h-11 ${changed.length > 0 ? "max-sm:w-full" : "max-sm:flex-1"}`}
                disabled={locked}
                onClick={(e) => press(e, onRun)}>
                <RunIcon size={iconSize} />
                {T("S368")}
            </button>
        </div>
    )
}

export { RunFileButtons, RunFileDetails }
