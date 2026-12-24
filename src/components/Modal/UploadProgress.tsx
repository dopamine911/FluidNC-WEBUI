/*
 UploadProgress.tsx - content of the upload dialog: the file being sent with its progress, and all files with their
 state when there is more than one
*/
import type { FunctionalComponent } from "preact"
import { useEffect, useState } from "preact/hooks"
import { DoneIcon, UploadIcon, WaitingIcon } from "../Icons"
import { T } from "../Translations"

interface UploadState {
    // of the file being sent
    index: number
    percent: number
}

interface UploadProgressProps {
    names: string[]
    // gets the function that shows a new state: the dialog keeps the content it was opened with
    connect: (show: (state: UploadState) => void) => void
}

const iconSize = 18

const UploadProgress: FunctionalComponent<UploadProgressProps> = ({ names, connect }) => {
    const [{ index: current, percent }, setState] = useState<UploadState>({ index: 0, percent: 0 })
    useEffect(() => connect(setState), [connect])
    const name = names[current] ?? ""
    const shownPercent = `${Math.floor(percent)}%`
    return (
        <>
            <div class="flex items-baseline justify-between gap-3 mb-2">
                <span class="font-semibold text-lg wrap-anywhere">{name}</span>
                <strong class="text-lg tabular-nums">{shownPercent}</strong>
            </div>
            <div
                class="h-3 bg-base-300 rounded-full overflow-hidden"
                role="progressbar"
                aria-label={name}
                aria-valuenow={Math.floor(percent)}
                aria-valuemin={0}
                aria-valuemax={100}>
                <div class="h-full bg-primary" style={{ width: `${percent}%` }} />
            </div>
            {names.length > 1 && (
                <ul class="list-none m-0 mt-4 p-0">
                    {names.map((file, index) => (
                        <li key={file} class="flex items-center gap-3 py-2 border-t border-base-300">
                            {index < current ? (
                                <DoneIcon class="shrink-0 text-success" size={iconSize} />
                            ) : index == current ? (
                                <UploadIcon class="shrink-0 text-primary" size={iconSize} />
                            ) : (
                                <WaitingIcon class="shrink-0" size={iconSize} />
                            )}
                            <span class="flex-1 min-w-0 wrap-anywhere">{file}</span>
                            <span class="text-sm tabular-nums">
                                {index < current ? T("S363") : index == current ? shownPercent : T("S364")}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </>
    )
}

export { UploadProgress }
export type { UploadState }
