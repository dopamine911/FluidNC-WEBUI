/*
 Top bar button (#55): picks one file, uploads it to the SD card's top folder and runs it.
*/
import type { FunctionalComponent } from "preact"
import { Fragment } from "preact"
import { useRef } from "preact/hooks"
import { UploadAndRunIcon } from "../Icons"
import { useUiContextFn } from "../../contexts"
import { files } from "../../targets"
import { fileTypes, useFileActions } from "../../hooks/useFilesManager"
import { T } from "../Translations"

const SD = "DIRECTSD"

const UploadAndRun: FunctionalComponent<{ class: string }> = ({ class: className }) => {
    const input = useRef<HTMLInputElement | null>(null)
    const { askUploadAndRun, runLocked } = useFileActions()
    if (!files.supported.find(({ value }) => value == SD)?.depend()) return null
    return (
        <Fragment>
            <button
                type="button"
                id="btnUploadAndRun"
                class={className}
                title={T("S260")}
                aria-label={T("S260")}
                disabled={runLocked}
                onClick={(e) => {
                    useUiContextFn.haptic()
                    e.currentTarget.blur()
                    input.current?.click()
                }}>
                <UploadAndRunIcon />
                <span class="hidden xl:inline">{T("S260")}</span>
            </button>
            <input
                ref={input}
                type="file"
                class="hidden"
                accept={fileTypes(SD)}
                onChange={(e) => {
                    const [file] = e.currentTarget.files ?? []
                    if (file) askUploadAndRun(SD, "/", file)
                    // so that the same file can be picked again
                    e.currentTarget.value = ""
                }}
            />
        </Fragment>
    )
}

export { UploadAndRun }
