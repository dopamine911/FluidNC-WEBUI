/*
 index.tsx - the config.yaml editor in the settings (#58): a plain text field with line numbers, FluidNC's own
 syntax rules, a backup of the last file, and "restart to apply"
*/
import type { TargetedKeyboardEvent, TargetedMouseEvent } from "preact"
import { Fragment } from "preact"
import { useEffect, useMemo, useRef, useState } from "preact/hooks"
import { AlertIcon, BackupIcon, ConfigFileIcon, ExportIcon, ImportIcon, RefreshIcon } from "../../components/Icons"
import { Loading } from "../../components/Controls"
import { showConfirmationModal } from "../../components/Modal"
import { useMachineLocks } from "../../components/Panels/axisCommands"
import { SettingsBar, SettingsButton, SettingsCard, SettingsLayout, iconSize } from "../../components/Settings"
import { useAskFirst } from "../../components/Settings/useAskFirst"
import { T } from "../../components/Translations"
import { useModalsContext, useToastsContext, useUiContextFn } from "../../contexts"
import { useRestartBoard } from "../../hooks"
import { checkConfig } from "./checkConfig"
import { backupName, decodeText, useConfigFile } from "./useConfigFile"
import type { ConfigFile } from "./useConfigFile"

// px; leading-5, so that the line numbers and the text keep step
const lineHeight = 20

// Kept while other pages are shown, until the browser page reloads
const editor: { file: ConfigFile | null; text: string; task: Promise<void> | null } = {
    file: null,
    text: "",
    task: null,
}

// A text field gives back every line end as "\n"
const withLineFeeds = (content: string): string => content.replace(/\r\n?/g, "\n")

// Through the browser's own insert command, so that Ctrl+Z works
const insert = (field: HTMLTextAreaElement, text: string): void => {
    if (!document.execCommand("insertText", false, text)) {
        field.setRangeText(text, field.selectionStart, field.selectionEnd, "end")
        field.dispatchEvent(new Event("input", { bubbles: true }))
    }
}

const onKeyDown = (e: TargetedKeyboardEvent<HTMLTextAreaElement>): void => {
    const field = e.currentTarget
    if (field.readOnly || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    if (e.key == "Tab") {
        // Shift+Tab still leaves the field
        e.preventDefault()
        insert(field, "  ")
    } else if (e.key == "Enter") {
        const before = field.value.slice(0, field.selectionStart)
        const indent = /^ */.exec(before.slice(before.lastIndexOf("\n") + 1))?.[0]
        if (indent) {
            e.preventDefault()
            insert(field, `\n${indent}`)
        }
    }
}

const ConfigTab = () => {
    const { modals } = useModalsContext()
    const { toasts } = useToastsContext()
    const { busy } = useMachineLocks()
    const { load, loadBackup, save } = useConfigFile()
    const restartBoard = useRestartBoard()
    const [, setChanges] = useState(0)
    const redraw = () => setChanges((changes) => changes + 1)
    const field = useRef<HTMLTextAreaElement>(null)
    const numbers = useRef<HTMLDivElement>(null)
    const inputFile = useRef<HTMLInputElement>(null)

    const { file, text } = editor
    const working = editor.task !== null
    const isChanged = file !== null && text != withLineFeeds(file.content ?? "")
    const problems = useMemo(() => checkConfig(text), [text])
    const isRefused = problems.some(({ fatal }) => fatal)
    const markedLines = new Set(problems.map(({ line }) => line))

    const setText = (content: string) => {
        editor.text = withLineFeeds(content)
        redraw()
    }

    // One at a time; it goes on when another page is opened meanwhile
    const start = (task: () => Promise<void>, failed?: string): void => {
        if (editor.task) return
        editor.task = task()
            .catch((error: Error) => {
                const reason = T(error.message)
                toasts.addToast({ content: failed ? `${T(failed)}: ${reason}` : reason, type: "error" })
            })
            .finally(() => {
                editor.task = null
                redraw()
            })
        redraw()
    }

    const refresh = () =>
        start(async () => {
            editor.file = await load()
            editor.text = withLineFeeds(editor.file.content ?? "")
        })

    const saveFile = () =>
        start(async () => {
            if (!file) return
            editor.file = await save(file, text)
            toasts.addToast({ content: T("S309"), type: "success" })
        }, "S310")

    useEffect(() => {
        if (editor.task) void editor.task.finally(redraw)
        // FluidNC does not answer while the machine moves
        else if (!editor.file && !busy && useUiContextFn.getValue("autoload")) refresh()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [busy])

    const press = (action: () => void) => (e: TargetedMouseEvent<HTMLButtonElement>) => {
        useUiContextFn.haptic()
        e.currentTarget.blur()
        action()
    }

    // for the actions that replace the text in the editor
    const askFirst = useAskFirst(isChanged)

    const askRestart = () =>
        showConfirmationModal({
            modals,
            title: T("S58"),
            content: (
                <div class="max-w-prose text-start">
                    {isChanged && <p class="font-bold">{T("S316")}</p>}
                    {T("S317")}
                </div>
            ),
            button1: { cb: restartBoard, text: T("S27") },
            button2: { text: T("S28") },
        })

    const importFile = () => {
        const chosen = inputFile.current?.files?.[0]
        if (chosen) start(async () => setText(await decodeText(chosen)))
    }

    const goToLine = (line: number) => {
        const area = field.current
        if (!area) return
        const before = text.split("\n").slice(0, line - 1)
        const position = before.reduce((total, { length }) => total + length + 1, 0)
        area.focus()
        area.setSelectionRange(position, position)
        area.scrollTop = (line - 1) * lineHeight - area.clientHeight / 2
    }

    // the text in the editor, saved or not
    const downloadFile = () => {
        if (!file) return
        const link = document.createElement("a")
        link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }))
        link.download = file.name
        link.click()
        // after the browser has started the download
        setTimeout(() => URL.revokeObjectURL(link.href), 0)
    }

    return (
        <SettingsLayout
            id="config"
            fixed
            title="config.yaml"
            actions={
                <Fragment>
                    <SettingsButton
                        label={T("S50")}
                        tip={T("S23")}
                        icon={<RefreshIcon size={iconSize} />}
                        disabled={busy || working}
                        onClick={askFirst("S50", refresh)}
                    />
                    {file && (
                        <SettingsButton
                            label={T("S54")}
                            tip={T("S320")}
                            icon={<ExportIcon size={iconSize} />}
                            disabled={working}
                            onClick={askFirst("S54", () => {
                                if (!inputFile.current) return
                                inputFile.current.value = ""
                                inputFile.current.click()
                            })}
                        />
                    )}
                    {file?.hasBackup && (
                        <SettingsButton
                            label={T("S307")}
                            tip={`${T("S308")} (${backupName(file.name)})`}
                            icon={<BackupIcon size={iconSize} />}
                            disabled={busy || working}
                            onClick={askFirst("S307", () => start(async () => setText(await loadBackup(file.name))))}
                        />
                    )}
                </Fragment>
            }
            bar={
                isChanged && (
                    <SettingsBar
                        // one file, whatever was changed in it
                        count={1}
                        disabled={busy || working || isRefused}
                        canUndo={!working}
                        saveTip={T(isRefused ? "S319" : "S62")}
                        onUndo={() => setText(file?.content ?? "")}
                        onSave={saveFile}
                    />
                )
            }>
            <input ref={inputFile} type="file" class="hidden" accept=".yaml,.yml,.bak" onChange={importFile} />
            {busy && <div class="text-sm text-error">{T("S297")}</div>}
            {!file && working && <Loading large />}
            {file && (
                <Fragment>
                    <div class="alert alert-warning alert-soft flex flex-wrap shrink-0 gap-x-3 gap-y-2 py-2">
                        <AlertIcon class="shrink-0" size={iconSize} />
                        <span class="flex-1 basis-52">{T("S345")}</span>
                        <button
                            type="button"
                            class="btn btn-sm gap-2 mobile:h-11"
                            title={T("S59")}
                            disabled={busy || working}
                            onClick={press(askRestart)}>
                            <RefreshIcon size={iconSize} />
                            {T("S58")}
                        </button>
                    </div>
                    <SettingsCard
                        class="flex flex-col flex-1 min-h-40 shrink!"
                        icon={<ConfigFileIcon size={iconSize} />}
                        title={
                            <Fragment>
                                {file.name}
                                <span class="badge badge-sm ms-2 font-normal mobile:hidden">{T("S137")}</span>
                            </Fragment>
                        }
                        controls={
                            <span class="flex items-center gap-2 text-sm">
                                {file.content === null && <span class="text-error">{T("S315")}</span>}
                                <button
                                    type="button"
                                    class="btn btn-sm btn-ghost gap-2 mobile:h-11"
                                    onClick={press(downloadFile)}>
                                    <ImportIcon size={iconSize} />
                                    {T("S268")}
                                </button>
                            </span>
                        }>
                        <div class="flex flex-1 min-h-0 border-t border-base-300 font-mono text-sm/5">
                            <div
                                ref={numbers}
                                aria-hidden="true"
                                class="shrink-0 overflow-hidden p-2 border-r border-base-300 bg-base-200 text-end">
                                {text.split("\n").map((_, index) => (
                                    <div
                                        key={index}
                                        class={markedLines.has(index + 1) ? "text-error font-bold" : "opacity-60"}>
                                        {index + 1}
                                    </div>
                                ))}
                                {/* room for the text field's horizontal scroll bar */}
                                <div class="h-5" />
                            </div>
                            <textarea
                                ref={field}
                                id="configEditor"
                                class="flex-1 min-w-0 resize-none overflow-auto p-2 outline-none focus:ring-2 focus:ring-primary"
                                aria-label={file.name}
                                wrap="off"
                                spellcheck={false}
                                autocapitalize="off"
                                autocomplete="off"
                                readOnly={working}
                                value={text}
                                onKeyDown={onKeyDown}
                                onInput={(e) => setText(e.currentTarget.value)}
                                onScroll={(e) => {
                                    if (numbers.current) numbers.current.scrollTop = e.currentTarget.scrollTop
                                }}
                            />
                        </div>
                    </SettingsCard>
                    {problems.length > 0 && (
                        <div id="configProblems" class="shrink-0 max-h-24 overflow-y-auto pt-1 text-sm">
                            {problems.map(({ line, message, fatal }) => (
                                <button
                                    key={line}
                                    type="button"
                                    class={`block w-full px-2 text-start cursor-pointer hover:bg-base-200 ${fatal ? "text-error" : ""}`}
                                    onClick={() => goToLine(line)}>
                                    {T("S306")} {line}: {T(message)}
                                </button>
                            ))}
                        </div>
                    )}
                </Fragment>
            )}
        </SettingsLayout>
    )
}

export { ConfigTab }
