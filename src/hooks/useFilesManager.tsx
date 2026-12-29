/*
useFilesManager.tsx - Shared files management hook

Copyright (c) 2021 Luc LEBOSSE. All rights reserved.

This code is free software; you can redistribute it and/or
modify it under the terms of the GNU Lesser General Public
License as published by the Free Software Foundation; either
version 2.1 of the License, or (at your option) any later version.

This code is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU
Lesser General Public License for more details.

You should have received a copy of the GNU Lesser General Public
License along with This code; if not, write to the Free Software
Foundation, Inc., 51 Franklin St, Fifth Floor, Boston, MA  02110-1301  USA
*/

/*
 useFileActions: upload, run, and both in one step; for any drive and folder, without a file list on the page.
 useFilesManager: the drive, folder and list that the Files card and page show, and the actions on its entries.
*/
import { Fragment } from "preact"
import { useEffect, useRef, useState } from "preact/hooks"
import { signal } from "@preact/signals"
import { T } from "../components/Translations"
import { useHttpFn } from "./useHttpQueue"
import { getStopCount, useTargetCommands } from "./useTargetCommands"
import { eventBus } from "./eventBus"
import { espHttpURL, getBrowserTime } from "../components/Helpers"
import { useUiContext, useUiContextFn, useModalsContext, useToastsContext } from "../contexts"
import { showModal, showConfirmationModal, showProgressModal } from "../components/Modal"
import Progress from "../components/Controls/Progress"
import { AlertIcon } from "../components/Icons"
import { UploadProgress, UploadTitle } from "../components/Modal/UploadProgress"
import type { UploadState } from "../components/Modal/UploadProgress"
import { RunFileButtons, RunFileDetails } from "../components/Panels/RunFileWindow"
import { useMachineLocks } from "../components/Panels/axisCommands"
import { openCardAtStart, useDashboardActions } from "../components/Panels/dashboardActions"
import { files } from "../targets"
import { LimitNote } from "../components/Toolpath/LimitNote"
import { forgetToolpath, readToolpath, showLocalFile, stopReading } from "../components/Toolpath/toolpathStore"
import type { FileEntry, FilesList } from "../types/files.types"

// Kept while the card and the page come and go
let currentFS = ""
const currentPath: Record<string, string> = {}
const listCache: Record<string, FilesList> = {}

const nameFieldId = "newName"
const toolpathPanelId = "toolpathPanel"
const errorIconSize = "1rem" as any

// "SD Card" instead of "SD", for sentences
const driveName = (fs: string): string => {
    const drive = files.supported.find(({ value }) => value == fs)
    return T(drive?.longName ?? drive?.name ?? "")
}

const isFolder = (entry: FileEntry): boolean => entry.size == -1

const joinPath = (path: string, name: string): string => `${path}${path.endsWith("/") ? "" : "/"}${name}`

const fileSizeString = (size: number): string => {
    if (size == -1) return ""
    const units = ["B", "KB", "MB", "GB"]
    let i = 0
    while (size >= 1024 && i < units.length - 1) {
        size /= 1024
        ++i
    }
    return `${size.toFixed(i == 0 ? 0 : 2)} ${units[i]}`
}

// The file input's "accept" for a drive
const fileTypes = (fs: string): string => {
    if (!files.capability(fs, "UseFilters")) return "*"
    const filter = String(useUiContextFn.getValue("filesfilter") ?? "").trim()
    return filter == "" || filter == "*" ? "*" : `.${filter.replace(/;/g, ",.")}`
}

const NameList = ({ names }: { names: string[] }) => (
    <ul class="my-2 break-all">
        {names.map((name) => (
            <li key={name}>{name}</li>
        ))}
    </ul>
)

const useFileActions = () => {
    const { createNewRequest, removeAllRequests } = useHttpFn
    const { targetCommands } = useTargetCommands()
    const { modals } = useModalsContext()
    const { toasts } = useToastsContext()
    const { locked, inJob, busy } = useMachineLocks()
    // Questions stay open and uploads take a while, and a job may start meanwhile: these are asked at the moment
    // something is about to happen. modals: its list of open dialogs is the one from its own render
    const now = useRef({ locked, inJob, modals })
    now.current = { locked, inJob, modals }

    const showError = (content: string) => toasts.addToast({ content, type: "error" })

    // The file being read must stay as it is, and writing to the SD card or flash may stall the motion: FluidNC
    // holds back pages and files while moving ($HTTP/BlockDuringMotion), but not uploads
    const isBlockedByJob = (): boolean => {
        if (now.current.inJob) showError(T("S264"))
        return now.current.inJob
    }
    const isNotReady = (): boolean => {
        if (now.current.locked) showError(T("S271"))
        return now.current.locked
    }

    const closeProgress = () => {
        const index = now.current.modals.getModalIndex("progression")
        if (index != -1) now.current.modals.removeModal(index)
    }

    // During a job FluidNC would keep the command and start the file by itself when the job ends (or refuse it,
    // if the job was started from another page)
    const runFile = (fs: string, path: string, name: string): void => {
        if (isNotReady()) return
        // the start does not wait for the drawing
        stopReading()
        targetCommands(files.command(fs, "play", path, name).cmd)
    }

    // onDone gets the folder's list after the last file, or nothing if the upload failed or was cancelled
    const upload = (fs: string, path: string, chosen: File[], onDone: (list?: FilesList) => void): void => {
        const [first] = chosen
        if (!first) return
        const cmd = files.command(fs, "upload", path)
        const state = signal<UploadState>({ index: 0, percent: 0 })
        let ended = false
        const end = (list?: FilesList) => {
            if (ended) return
            ended = true
            closeProgress()
            onDone(list)
        }

        showProgressModal({
            modals,
            title: <UploadTitle count={chosen.length} drive={driveName(fs)} state={state} />,
            button1: {
                cb: () => {
                    removeAllRequests()
                    end()
                },
                text: T("S365"),
            },
            content: <UploadProgress names={chosen.map(({ name }) => name)} state={state} />,
        })

        chosen.forEach(({ name }) => forgetToolpath(fs, joinPath(path, name)))
        // one request per file; the queue sends them one after the other
        chosen.forEach((file, index) => {
            const target = joinPath(cmd.args.path, file.name)
            const formData = new FormData()
            formData.append("path", path)
            // size first: the controller checks the free space and that the file is complete
            formData.append(`${target}S`, String(file.size))
            formData.append(`${target}T`, getBrowserTime(file.lastModified))
            formData.append("myfiles", file, target)
            createNewRequest(
                espHttpURL(cmd.url),
                { method: "POST", id: `upload-${index}`, body: formData },
                {
                    onSuccess: (answer: string) => {
                        if (ended) return
                        const list: FilesList = files.command(fs, "formatResult", answer)
                        if (list.failed || list.noCard) {
                            removeAllRequests()
                            showError(`${file.name}: ${T(list.status)}`)
                            end()
                        } else if (index == chosen.length - 1) end(list)
                        else state.value = { index: index + 1, percent: 0 }
                    },
                    onFail: (error: string) => {
                        if (ended) return
                        removeAllRequests()
                        showError(error)
                        end()
                    },
                    onProgress: (percent: number) => {
                        state.value = { index, percent }
                    },
                }
            )
        })
    }

    const askUploadAndRun = (fs: string, path: string, file: File): void => {
        const hasToolpath = Boolean(useUiContextFn.getValue("showtoolpathpanel"))
        // it is on this computer: no need to read it from the controller
        if (hasToolpath) showLocalFile(fs, joinPath(path, file.name), file)
        showConfirmationModal({
            modals,
            title: T("S260"),
            content: (
                <Fragment>
                    <div>{T("S270")}</div>
                    <NameList names={[file.name]} />
                    <div class="mb-3">{T("S261")}</div>
                    {hasToolpath && <LimitNote path={joinPath(path, file.name)} />}
                </Fragment>
            ),
            button1: {
                cb: () => {
                    if (isNotReady()) return
                    const stopsBefore = getStopCount()
                    upload(fs, path, [file], (list) => {
                        // the upload has replaced what was known about a file of this name
                        if (list && hasToolpath) showLocalFile(fs, joinPath(path, file.name), file)
                        eventBus.emit("filesChanged", { fs, path, list })
                        if (!list) return
                        const arrived = list.files.find(({ name }) => name == file.name)
                        if (arrived?.size != file.size) showError(T("S263"))
                        else if (now.current.locked || getStopCount() != stopsBefore) showError(T("S262"))
                        else runFile(fs, path, file.name)
                    })
                },
                text: T("S27"),
            },
            // the file never came to the controller
            button2: { text: T("S28"), cb: () => forgetToolpath(fs, joinPath(path, file.name)) },
        })
    }

    return {
        runFile,
        upload,
        askUploadAndRun,
        runLocked: locked,
        isBusy: busy,
        inJob,
        isBlockedByJob,
        showError,
        closeProgress,
    }
}

const useFilesManager = () => {
    const drives = files.supported.filter(({ depend }) => depend())
    if (!drives.some(({ value }) => value == currentFS)) {
        const preferred = useUiContextFn.getValue("default_filesystem")
        currentFS = drives.find(({ value }) => value == preferred)?.value ?? drives[0]?.value ?? ""
    }
    const { createNewRequest, abortRequest } = useHttpFn
    const { panels } = useUiContext()
    const dashboard = useDashboardActions()
    const { modals } = useModalsContext()
    const { runFile, upload, runLocked, isBusy, inJob, isBlockedByJob, showError, closeProgress } = useFileActions()
    const [isLoading, setIsLoading] = useState(false)
    const [, setChanges] = useState(0)
    const redraw = () => setChanges((changes) => changes + 1)

    const fs = currentFS
    const path = currentPath[fs] ?? "/"
    const list: FilesList | undefined = listCache[fs]
    // FAT ignores case
    const nameExists = (name: string): boolean =>
        Boolean(list?.files.some((entry) => entry.name.toLowerCase() == name.toLowerCase()))

    const setList = (drive: string, folder: string, newList: FilesList): void => {
        currentPath[drive] = folder
        listCache[drive] = newList
        redraw()
    }

    // Every file request answers with the folder's list
    const request = (command: string, folder: string, ...args: string[]): void => {
        const { url, args: query } = files.command(fs, command, folder, ...args)
        setIsLoading(true)
        createNewRequest(
            espHttpURL(url, query),
            { method: "GET", id: "filesList" },
            {
                onSuccess: (answer: string) => {
                    setIsLoading(false)
                    const newList: FilesList = files.command(fs, "formatResult", answer)
                    if (newList.failed || (newList.noCard && command != "list")) showError(T(newList.status))
                    setList(fs, folder, newList)
                },
                onFail: (error: string) => {
                    setIsLoading(false)
                    showError(error)
                },
            }
        )
    }

    const refresh = () => request("list", path)
    const openFolder = (folder: string) => request("list", folder)
    const cancel = () => abortRequest("filesList")

    const selectDrive = (drive: string) => {
        currentFS = drive
        redraw()
    }

    useEffect(() => {
        if (fs != "" && !listCache[fs] && useUiContextFn.getValue("autoload")) refresh()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fs])

    // "Upload and run" in the top bar changed a folder
    useEffect(() => {
        const listener = eventBus.on("filesChanged", (changed: { fs: string; path: string; list?: FilesList }) => {
            if (changed.list && changed.path == (currentPath[changed.fs] ?? "/"))
                setList(changed.fs, changed.path, changed.list)
        })
        return () => eventBus.off("filesChanged", listener)
    }, [])

    const askUpload = (chosen: File[]): void => {
        if (chosen.length == 0 || fs == "" || isBlockedByJob()) return
        const names = chosen.map(({ name }) => name)
        showConfirmationModal({
            modals,
            title: T("S31"),
            content: (
                <Fragment>
                    <NameList names={names} />
                    {names.some(nameExists) && <div>{T("S261")}</div>}
                </Fragment>
            ),
            button1: {
                cb: () => {
                    if (isBlockedByJob()) return
                    upload(fs, path, chosen, (newList) => {
                        if (newList) setList(fs, path, newList)
                        else refresh()
                    })
                },
                text: T("S27"),
            },
            button2: { text: T("S28") },
        })
    }

    const loadToolpath = ({ name, size }: FileEntry): void =>
        readToolpath({ fs, path: joinPath(path, name), name }, files.command(fs, "download", path, name).url, size)

    // Opens the card on the dashboard
    const showToolpath = (entry: FileEntry): void => {
        loadToolpath(entry)
        if (panels.initDone) panels.show(toolpathPanelId)
        else openCardAtStart(toolpathPanelId)
        // the file list itself may be the only card
        dashboard?.showOnly(undefined)
        window.location.hash = "#/dashboard"
        // the card is there after the next picture
        setTimeout(() => document.getElementById(toolpathPanelId)?.scrollIntoView({ block: "nearest" }), 100)
    }

    const askRun = (entry: FileEntry): void => {
        const id = "runFile"
        if (modals.getModalIndex(id) != -1) return
        // for the warning when it leaves the machine's travel
        if (useUiContextFn.getValue("showtoolpathpanel")) loadToolpath(entry)
        const close = () => modals.removeModal(modals.getModalIndex(id))
        modals.addModal({
            id,
            title: T("S259"),
            content: (
                <RunFileDetails
                    name={entry.name}
                    size={fileSizeString(entry.size)}
                    drive={driveName(fs)}
                    path={joinPath(path, entry.name)}
                />
            ),
            footer: (
                <RunFileButtons
                    onCancel={close}
                    onRun={() => {
                        close()
                        runFile(fs, path, entry.name)
                    }}
                />
            ),
        })
    }

    const askDelete = (entry: FileEntry): void =>
        showModal({
            modals,
            title: `${T("S37")} ${entry.name}?`,
            id: "deleteFile",
            // FluidNC deletes a folder with all that is in it
            content: isFolder(entry) ? `${T("S385")} ${T("S382")}` : T("S382"),
            button1: {
                cb: () => {
                    if (isBlockedByJob()) return
                    forgetToolpath(fs, joinPath(path, entry.name))
                    request(isFolder(entry) ? "deletedir" : "delete", path, entry.name)
                },
                text: T("S37"),
                isDestructive: true,
            },
            button2: { text: T("S28") },
        })

    // Asks for a file or folder name that is not used in this folder yet
    const askName = (title: string, label: string, button: string, start: string, onName: (name: string) => void) => {
        let name = start
        const isValid = () => name != "" && name != start && !name.includes("/")
        // the same name in other capitals is the entry itself
        const isUsed = () => nameExists(name) && name.toLowerCase() != start.toLowerCase()
        showModal({
            modals,
            title,
            id: "inputName",
            button2: { text: T("S28") },
            button1: {
                cb: () => {
                    if (isValid() && !isUsed()) onName(name)
                },
                text: button,
                id: "applyNameBtn",
            },
            content: (
                <Fragment>
                    <label for={nameFieldId} class="block mb-1 text-sm">
                        {label}
                    </label>
                    <input
                        id={nameFieldId}
                        type="text"
                        class="input w-full font-mono"
                        value={start}
                        onInput={(e) => {
                            name = e.currentTarget.value.trim()
                            const apply = document.getElementById("applyNameBtn") as HTMLButtonElement
                            if (apply) apply.disabled = !isValid() || isUsed()
                            const used = document.getElementById("nameUsed")
                            if (used) used.hidden = !isUsed()
                            // only while it shows: a screen reader reads a description even if it is hidden
                            if (isUsed()) e.currentTarget.setAttribute("aria-describedby", "nameUsed")
                            else e.currentTarget.removeAttribute("aria-describedby")
                        }}
                    />
                    {/* not flex itself: that would show it in spite of "hidden" */}
                    <div id="nameUsed" class="mt-1 text-sm text-error" hidden>
                        <span class="flex items-center gap-1.5">
                            <AlertIcon class="shrink-0" size={errorIconSize} />
                            {T("S258")}
                        </span>
                    </div>
                </Fragment>
            ),
        })
    }

    const askRename = (entry: FileEntry): void =>
        askName(T("S256"), T("S257"), T("S256"), entry.name, (name) => {
            if (isBlockedByJob()) return
            forgetToolpath(fs, joinPath(path, entry.name))
            request("rename", path, entry.name, name)
        })
    const askNewFolder = (): void =>
        askName(T("S104"), T("S105"), T("S106"), "", (name) => {
            if (!isBlockedByJob()) request("createdir", path, name)
        })

    const download = (entry: FileEntry): void => {
        const cmd = files.command(fs, "download", path, entry.name)
        const progressBar: { update?: (percent: number) => void } = {}
        showProgressModal({
            modals,
            title: T("S108"),
            button1: { cb: () => abortRequest("download"), text: T("S28") },
            content: <Progress progressBar={progressBar} max={100} />,
        })
        createNewRequest(
            espHttpURL(cmd.url, cmd.args),
            { method: "GET", id: "download" },
            {
                onSuccess: (content: BlobPart) => {
                    closeProgress()
                    const url = URL.createObjectURL(new Blob([content], { type: "application/octet-stream" }))
                    const link = document.createElement("a")
                    link.href = url
                    link.download = entry.name
                    document.body.appendChild(link)
                    link.click()
                    setTimeout(() => {
                        link.remove()
                        URL.revokeObjectURL(url)
                    }, 0)
                },
                onFail: (error: string) => {
                    closeProgress()
                    showError(error)
                },
                onProgress: (percent: number) => progressBar.update?.(percent),
            }
        )
    }

    return {
        drives,
        fs,
        path,
        list,
        // the list comes in the order of the names, not as the controller sent it
        isSortedByName: Boolean(useUiContextFn.getValue(drives.find(({ value }) => value == fs)?.sortSetting ?? "")),
        isLoading,
        runLocked,
        isBusy,
        inJob,
        canRun: (entry: FileEntry): boolean =>
            !isFolder(entry) && Boolean(files.capability(fs, "Process", path, entry.name)),
        selectDrive,
        openFolder,
        refresh,
        cancel,
        askUpload,
        askRun,
        showToolpath,
        hasToolpath: Boolean(useUiContextFn.getValue("showtoolpathpanel")),
        askRename,
        askDelete,
        askNewFolder,
        download,
    }
}

export { driveName, fileSizeString, fileTypes, isFolder, joinPath, useFileActions, useFilesManager }
