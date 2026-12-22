/*
 FilesTab.tsx - ESP3D WebUI Tablet Files Tab

 Copyright (c) 2020 Luc Lebosse. All rights reserved.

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

import type { FunctionalComponent } from "preact"
import { Fragment } from "preact"
import { useState, useEffect, useRef } from "preact/hooks"
import { T } from "../../components/Translations"
import { useFilesManager, fileSizeString, getCurrentPath, setFileRef } from "../../hooks/useFilesManager"
import type { FileEntry, FilesList, SortField, SortOrder } from "../../types/files.types"
import { Loading } from "../../components/Controls"
import { useUiContextFn, useModalsContext } from "../../contexts"
import { showConfirmationModal } from "../../components/Modal"
import {
    Upload,
    RefreshCcw,
    FolderPlus,
    CornerRightUp,
    XCircle,
    ArrowUp,
    ArrowDown,
    Minimize,
    Folder,
    File,
    Trash2,
    Play,
} from "preact-feather"
import { files } from "../../targets"

const FilesTab: FunctionalComponent = () => {
    const [state, actions] = useFilesManager()
    const [sortBy, setSortBy] = useState<SortField>("name")
    const [sortOrder, setSortOrder] = useState<SortOrder>("asc")
    const [isFullScreen, setIsFullScreen] = useState(false)
    const fileref = useRef<HTMLInputElement | null>(null)
    const { modals } = useModalsContext()

    // Register the file input ref with the hook and update multiple attribute when filesystem changes
    useEffect(() => {
        setFileRef(fileref.current)
        if (fileref.current && state.fileSystem) {
            fileref.current.multiple = files.capability(state.fileSystem, "UploadMultiple")
        }
    }, [state.fileSystem])

    // Listen for fullscreen changes
    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullScreen(!!document.fullscreenElement)
        }

        document.addEventListener("fullscreenchange", handleFullscreenChange)
        return () => {
            document.removeEventListener("fullscreenchange", handleFullscreenChange)
        }
    }, [])

    // Sort files
    const sortFiles = (filesList: FilesList) => {
        if (!filesList || !filesList.files) return filesList

        const sorted = { ...filesList }
        sorted.files = [...filesList.files].sort((a, b) => {
            // Always keep directories first
            if (a.size === -1 && b.size !== -1) return -1
            if (a.size !== -1 && b.size === -1) return 1

            let comparison = 0
            switch (sortBy) {
                case "name":
                    comparison = a.name.localeCompare(b.name)
                    break
                case "size":
                    // For directories (size -1), compare by name
                    if (a.size === -1 && b.size === -1) {
                        comparison = a.name.localeCompare(b.name)
                    } else {
                        comparison = (a.size || 0) - (b.size || 0)
                    }
                    break
                case "date":
                    // Compare by date if available, otherwise by name
                    if (a.datetime && b.datetime) {
                        comparison = a.datetime.localeCompare(b.datetime)
                    } else {
                        comparison = a.name.localeCompare(b.name)
                    }
                    break
            }

            return sortOrder === "asc" ? comparison : -comparison
        })

        return sorted
    }

    const toggleSort = (field: SortField) => {
        useUiContextFn.haptic()
        if (sortBy === field) {
            setSortOrder(sortOrder === "asc" ? "desc" : "asc")
        } else {
            setSortBy(field)
            setSortOrder("asc")
        }
    }

    const currentPath = getCurrentPath()
    const isError = state.filesList?.status === T("S22") || state.filesList?.status === T("S110")
    return (
        <div class="tablet-files-container tw:flex tw:flex-col tw:gap-2.5 tw:h-full tw:w-full tw:bg-base-100 tw:text-base-content">
            <input ref={fileref} type="file" class="tw:hidden" onChange={(e) => actions.filesSelected(e)} />

            {/* Toolbar */}
            <div class="tw:flex tw:flex-wrap tw:items-center tw:gap-2.5 tw:p-2.5 tw:shrink-0 tw:bg-base-200 tw:border-b tw:border-base-300">
                {/* File System Selection */}
                <div class="tw:flex tw:items-center tw:gap-2.5 tw:first:flex-1">
                    <div class="tw:join">
                        {files.supported.map((fs: any) => {
                            if (fs.depend && !fs.depend()) return null
                            return (
                                <button
                                    key={fs.value}
                                    class={`tw:btn tw:btn-sm tw:join-item ${state.fileSystem === fs.value ? "tw:btn-primary" : ""}`}
                                    onClick={() => {
                                        const mockEvent = {
                                            currentTarget: { value: fs.value },
                                            target: { value: fs.value },
                                        } as any
                                        actions.onSelectFS(mockEvent)
                                    }}>
                                    {T(fs.name)}
                                </button>
                            )
                        })}
                    </div>
                </div>

                {/* Sort Buttons */}
                {state.fileSystem != "" && !state.isLoading && (
                    <div class="tw:flex tw:flex-wrap tw:items-center tw:gap-2.5">
                        <span class="tw:text-[17px] tw:font-medium tw:text-base-content/50">Sort:</span>
                        <div class="tw:join">
                            <button
                                class={`tw:btn tw:btn-sm tw:join-item ${sortBy === "name" ? "tw:btn-primary" : ""}`}
                                onClick={() => toggleSort("name")}
                                title="Sort by name">
                                Name{" "}
                                {sortBy === "name" &&
                                    (sortOrder === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                            </button>
                            <button
                                class={`tw:btn tw:btn-sm tw:join-item ${sortBy === "size" ? "tw:btn-primary" : ""}`}
                                onClick={() => toggleSort("size")}
                                title="Sort by size">
                                Size{" "}
                                {sortBy === "size" &&
                                    (sortOrder === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                            </button>
                            <button
                                class={`tw:btn tw:btn-sm tw:join-item ${sortBy === "date" ? "tw:btn-primary" : ""}`}
                                onClick={() => toggleSort("date")}
                                title="Sort by date">
                                Date{" "}
                                {sortBy === "date" &&
                                    (sortOrder === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                            </button>
                        </div>
                    </div>
                )}

                {/* Action Buttons */}
                {state.fileSystem != "" && !state.isLoading && (
                    <div class="tw:flex tw:items-center tw:gap-2.5 tw:grow-0 tw:shrink-0 tw:basis-0">
                        <button
                            class="tw:btn tw:btn-sm tw:btn-square"
                            onClick={(e) => actions.onRefresh(e as unknown as Event)}
                            title={T("S50")}>
                            <RefreshCcw size={16} />
                        </button>
                        {files.capability(state.fileSystem, "Upload") && (
                            <button
                                class="tw:btn tw:btn-sm tw:btn-square"
                                onClick={actions.openFileUploadBrowser}
                                title={T("S89")}
                                disabled={isError}>
                                <Upload size={16} />
                            </button>
                        )}
                        {files.capability(state.fileSystem, "CreateDir") && (
                            <button
                                class="tw:btn tw:btn-sm tw:btn-square"
                                onClick={actions.showCreateDirModal}
                                title={T("S90")}
                                disabled={isError}>
                                <FolderPlus size={16} />
                            </button>
                        )}
                    </div>
                )}

                {/* Minimize/Exit Button - only show when in fullscreen context */}
                {isFullScreen && (
                    <button
                        class="tw:btn tw:btn-sm"
                        onClick={() => {
                            if (document.fullscreenElement) {
                                document.exitFullscreen()
                            }
                        }}
                        title="Exit fullscreen"
                        style={{
                            marginLeft: "auto",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            minHeight: "1.2rem",
                            minWidth: "2.2rem",
                        }}>
                        <Minimize size={16} />
                    </button>
                )}
            </div>

            {/* Current Path */}
            <div class="tw:shrink-0 tw:py-[2px] tw:px-5 tw:mx-2.5 tw:bg-base-100 tw:border tw:border-base-300 tw:rounded-[4px] tw:font-[Consolas,Monaco,'Courier_New',monospace] tw:text-[18px]">
                {state.filePath ? state.filePath : "/"}
            </div>

            {/* Files List */}
            <div
                class="tw:flex tw:flex-col tw:flex-1 tw:min-h-0 tw:gap-[5px] tw:p-2.5 tw:overflow-x-hidden tw:overflow-y-auto tw:bg-base-100 tw:text-base-content"
                onDragOver={(e) => {
                    e.preventDefault()
                }}
                onDragLeave={(e) => {
                    e.preventDefault()
                }}
                onDragEnd={(e) => {
                    e.preventDefault()
                }}
                onDrop={(e) => {
                    e.preventDefault()
                }}>
                {state.isLoading && state.fileSystem != "" && (
                    <div class="tw:flex tw:flex-col tw:items-center tw:justify-center tw:gap-5 tw:p-10">
                        <Loading class="tw:m-2" />
                        <button class="tw:btn" onClick={actions.onCancel}>
                            <XCircle size={16} />
                            <span class="tw:ml-1">{T("S28")}</span>
                        </button>
                    </div>
                )}

                {!state.isLoading && state.fileSystem != "" && state.filesList && (
                    <Fragment>
                        {currentPath[state.fileSystem] != "/" && (
                            <div
                                class="tw:flex tw:items-center tw:justify-between tw:p-[13px] tw:min-h-[50px] tw:bg-base-100 tw:border tw:border-base-300 tw:rounded-[4px] tw:[transition:all_0.2s_ease] tw:active:scale-[0.98] tw:hover:bg-base-200 tw:hover:border-primary"
                                onClick={(e) => {
                                    useUiContextFn.haptic()
                                    const path = currentPath[state.fileSystem] ?? "/"
                                    const newpath = path.substring(0, path.lastIndexOf("/"))

                                    currentPath[state.fileSystem] = newpath.length == 0 ? "/" : newpath
                                    actions.onRefresh(e, false)
                                }}>
                                <div class="tw:flex tw:flex-1 tw:items-center tw:gap-2.5 tw:min-w-0 tw:cursor-pointer tw:[&_span]:truncate tw:[&_svg]:shrink-0">
                                    <CornerRightUp size={20} />
                                    <span>...</span>
                                </div>
                            </div>
                        )}
                        {sortFiles(state.filesList).files.map((line: FileEntry) => {
                            return (
                                <div
                                    class="tw:flex tw:items-center tw:justify-between tw:p-[13px] tw:min-h-[50px] tw:bg-base-100 tw:border tw:border-base-300 tw:rounded-[4px] tw:[transition:all_0.2s_ease] tw:active:scale-[0.98] tw:hover:bg-base-200 tw:hover:border-primary"
                                    key={line.name}>
                                    <div
                                        class="tw:flex tw:flex-1 tw:items-center tw:gap-2.5 tw:min-w-0 tw:cursor-pointer tw:[&_span]:truncate tw:[&_svg]:shrink-0"
                                        onClick={(e) => {
                                            useUiContextFn.haptic()
                                            actions.ElementClicked(e as unknown as Event, line)
                                        }}>
                                        {line.size == -1 ? <Folder size={20} /> : <File size={20} />}
                                        <span>{line.name}</span>
                                    </div>
                                    <div class="tw:flex tw:shrink-0 tw:items-center tw:gap-2.5">
                                        {line.datetime && (
                                            <span class="tw:text-[15px] tw:text-base-content/50 tw:whitespace-nowrap tw:font-[Consolas,Monaco,'Courier_New',monospace]">
                                                {line.datetime}
                                            </span>
                                        )}
                                        {line.size != -1 && (
                                            <Fragment>
                                                <span class="tw:text-[17px] tw:text-base-content/50 tw:min-w-20 tw:text-right">
                                                    {fileSizeString(line.size)}
                                                </span>
                                                {files.capability(
                                                    state.fileSystem,
                                                    "Process",
                                                    currentPath[state.fileSystem],
                                                    line.name
                                                ) && (
                                                    <button
                                                        class="tw:btn tw:btn-sm tw:btn-square"
                                                        title={T("S74")}
                                                        onClick={(e) => {
                                                            const el = e.target as HTMLElement
                                                            el.blur()
                                                            useUiContextFn.haptic()
                                                            const cmd = files.command(
                                                                state.fileSystem,
                                                                "play",
                                                                currentPath[state.fileSystem],
                                                                line.name
                                                            )
                                                            actions.sendSerialCmd(cmd.cmd)
                                                        }}>
                                                        <Play size={16} />
                                                    </button>
                                                )}
                                            </Fragment>
                                        )}
                                        {files.capability(
                                            state.fileSystem,
                                            line.size == -1 ? "DeleteDir" : "DeleteFile",
                                            currentPath[state.fileSystem],
                                            line.name
                                        ) && (
                                            <button
                                                class="tw:btn tw:btn-sm tw:btn-square"
                                                title={line.size == -1 ? T("S101") : T("S100")}
                                                onClick={(e) => {
                                                    useUiContextFn.haptic()
                                                    const el = e.target as HTMLElement
                                                    el.blur()
                                                    const content = (
                                                        <Fragment>
                                                            <div>{line.size == -1 ? T("S101") : T("S100")}:</div>
                                                            <div style="text-align:center">
                                                                <li>{line.name}</li>
                                                            </div>
                                                        </Fragment>
                                                    )
                                                    showConfirmationModal({
                                                        modals,
                                                        title: T("S26"),
                                                        content,
                                                        button1: {
                                                            cb: () => {
                                                                actions.deleteCommand(line)
                                                            },
                                                            text: T("S27"),
                                                        },
                                                        button2: {
                                                            text: T("S28"),
                                                        },
                                                    })
                                                }}>
                                                <Trash2 size={16} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )
                        })}
                    </Fragment>
                )}
            </div>

            {/* Footer */}
            {!state.isLoading && state.filesList && (state.filesList.occupation || state.filesList.status) && (
                <div
                    class="tw:shrink-0 tw:flex tw:items-center tw:gap-2.5 tw:py-[5px] tw:px-5 tw:bg-base-100 tw:border-t tw:border-base-300 tw:text-[15px] tw:text-base-content/50"
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                        {state.filesList.occupation && (
                            <Fragment>
                                <span>
                                    {T("S98")}: {state.filesList.total}
                                </span>
                                <span>-</span>
                                <span>
                                    {T("S99")}: {state.filesList.used}
                                </span>
                                <span>({state.filesList.occupation}%)</span>
                            </Fragment>
                        )}
                    </div>
                    <div style={{ marginLeft: "auto" }}>{state.filesList.status && T(state.filesList.status)}</div>
                </div>
            )}
        </div>
    )
}

export { FilesTab }
