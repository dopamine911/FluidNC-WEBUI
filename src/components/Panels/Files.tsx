/*
Files.js - ESP3D WebUI component file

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

import { Fragment } from "preact"
import type { FunctionalComponent, TargetedMouseEvent } from "preact"
import { useEffect, useRef, useState } from "preact/hooks"
import { T } from "../Translations"
import { panelClass, panelHeaderClass, panelTitleClass, panelControlsClass } from "./classes"
import { useFilesManager, fileSizeString, getCurrentPath, setFileRef } from "../../hooks/useFilesManager"
import type { FileEntry, PanelMenuItem } from "../../types/files.types"
import { FilesTab } from "../../pages/tablet/FilesTab"
import { Loading, ButtonImg, FullScreenButton, CloseButton, ContainerHelper } from "../Controls"
import { useUiContextFn, useModalsContext } from "../../contexts"
import { showConfirmationModal } from "../Modal"
import { HardDrive, Upload, RefreshCcw, FolderPlus, CornerRightUp, XCircle } from "preact-feather"
import { files } from "../../targets"
import { Folder, File, Trash2, Play } from "preact-feather"
import { Menu as PanelMenu } from "./"
import { eventBus } from "../../hooks/eventBus"

const FilesPanel: FunctionalComponent = () => {
    const id = "filesPanel"
    const [state, actions] = useFilesManager()
    const [menu, setMenu] = useState<PanelMenuItem[] | null>(null)
    const fileref = useRef<HTMLInputElement | null>(null)
    const dropRef = useRef<HTMLDivElement | null>(null)
    const { modals } = useModalsContext()
    const [isFullScreen, setIsFullScreen] = useState<boolean>(false)

    // Register the file input ref with the hook and update multiple attribute when filesystem changes
    useEffect(() => {
        setFileRef(fileref.current)
        if (fileref.current && state.fileSystem) {
            fileref.current.multiple = files.capability(state.fileSystem, "UploadMultiple")
        }
    }, [state.fileSystem])

    useEffect(() => {
        const listenerId = eventBus.on(
            "updateState",
            (data: any) => {
                if (data.id === "filesPanel") {
                    setIsFullScreen(data.isFullScreen)
                }
            },
            "filesPanel-fullscreen"
        )

        return () => {
            eventBus.off("updateState", listenerId)
        }
    }, [])

    useEffect(() => {
        const newMenu = () => {
            const isError = state.filesList?.status === T("S22") || state.filesList?.status === T("S110")
            const rawMenuItems = [
                {
                    capability: "CreateDir",
                    label: T("S90"),
                    icon: (
                        <span>
                            <FolderPlus style={{ width: "0.8rem", height: "0.8rem" }} />
                        </span>
                    ),
                    onClick: actions.showCreateDirModal,
                    disabled: isError,
                },
                {
                    capability: "Upload",
                    label: T("S89"),
                    displayToggle: () => (
                        <span>
                            <Upload style={{ width: "0.8rem", height: "0.8rem" }} />
                        </span>
                    ),
                    onClick: actions.openFileUploadBrowser,
                    disabled: isError,
                },
                { divider: true },
                {
                    label: T("S50"),
                    onClick: actions.onRefresh,
                    icon: (
                        <span>
                            <RefreshCcw style={{ width: "0.8rem", height: "0.8rem" }} />
                        </span>
                    ),
                },
            ]
            const capabilities = ["CreateDir", "Upload"].filter((cap) => files.capability(state.fileSystem, cap))

            return rawMenuItems.filter((item) => {
                if (item.capability) return capabilities.includes(item.capability)
                if (item.divider && capabilities.length <= 0) return false
                return true
            })
        }
        setMenu(newMenu())
    }, [state.fileSystem, state.filesList?.status])

    // Render compact panel view
    const renderCompactView = () => {
        const currentPath = getCurrentPath()

        return (
            <div
                class={`${panelClass} panel-dashboard has-[.tablet-files-container]:border-0! has-[.tablet-files-container]:m-0! has-[.tablet-files-container]:p-0! has-[.tablet-files-container]:bg-base-100! has-[.tablet-files-container]:shadow-none!`}
                id={id}>
                <ContainerHelper id={id} />
                {!isFullScreen && (
                    <Fragment>
                        <input type="file" ref={fileref} class="hidden" onChange={(e) => actions.filesSelected(e)} />
                        <div class={panelHeaderClass}>
                            <span class={panelTitleClass}>
                                <HardDrive />
                                <strong class="truncate">{T("S65")}</strong>
                            </span>

                            <span class={panelControlsClass}>
                                <span class="h-full">
                                    {state.fileSystem != "" && !state.isLoading && <PanelMenu items={menu || []} />}
                                    <FullScreenButton elementId={id} />
                                    <CloseButton elementId={id} hideOnFullScreen={true} />
                                </span>
                            </span>
                        </div>
                        <div class="flex items-center m-2">
                            <div>
                                <select
                                    class="select w-auto"
                                    onChange={(e) => actions.onSelectFS(e)}
                                    value={state.fileSystem}>
                                    {files.supported.map((element: any) => {
                                        if (element.depend)
                                            if (element.depend())
                                                return (
                                                    <option key={element.value} value={element.value}>
                                                        {T(element.name)}
                                                    </option>
                                                )
                                        return null
                                    })}
                                </select>
                            </div>
                            <div class="m-1">{state.filePath ? state.filePath : ""}</div>
                        </div>

                        <div
                            ref={dropRef}
                            class="m-1 h-full p-[5px] border border-base-300 rounded-[4px] overflow-x-hidden overflow-y-scroll [&.drop-zone--over]:rounded-[10px] [&.drop-zone--over]:overflow-hidden! [&.drop-zone--over]:[background-image:linear-gradient(90deg,blue_50%,transparent_50%),linear-gradient(90deg,blue_50%,transparent_50%),linear-gradient(0deg,blue_50%,transparent_50%),linear-gradient(0deg,blue_50%,transparent_50%)] [&.drop-zone--over]:[background-position:0_0] [&.drop-zone--over]:[background-size:15px_4px,15px_4px,4px_15px,4px_15px] [&.drop-zone--over]:[background-repeat:repeat-x,repeat-x,repeat-y,repeat-y] [&.drop-zone--over]:[animation:border-dance_4s_infinite_linear]"
                            onDragOver={(e) => {
                                dropRef.current?.classList.add("drop-zone--over")
                                e.preventDefault()
                            }}
                            onDragLeave={(e) => {
                                dropRef.current?.classList.remove("drop-zone--over")
                                e.preventDefault()
                            }}
                            onDragEnd={(e) => {
                                dropRef.current?.classList.remove("drop-zone--over")
                                e.preventDefault()
                            }}
                            onDrop={(e) => {
                                dropRef.current?.classList.remove("drop-zone--over")
                                const dt = e.dataTransfer as DataTransfer
                                if (dt && dt.files.length) {
                                    const length = dt.items.length
                                    if (!fileref.current || (!fileref.current.multiple && length > 1)) {
                                        e.preventDefault()
                                        return
                                    }
                                }

                                if (fileref.current)
                                    (fileref.current as unknown as { files: FileList }).files = dt.files

                                actions.filesSelected(e as unknown as Event)
                                e.preventDefault()
                            }}>
                            {state.isLoading && state.fileSystem != "" && (
                                <Fragment>
                                    <div style="text-align:center">
                                        <Loading class="m-2" />

                                        <ButtonImg
                                            donotdisable
                                            icon={<XCircle />}
                                            label={T("S28")}
                                            btooltip
                                            data-tip={T("S28")}
                                            onClick={actions.onCancel}
                                        />
                                    </div>
                                </Fragment>
                            )}

                            {!state.isLoading && state.fileSystem != "" && state.filesList && (
                                <Fragment>
                                    {currentPath[state.fileSystem] != "/" && (
                                        <div
                                            class="flex flex-wrap justify-between items-center leading-[44px] hover:rounded-[4px] hover:bg-base-200 hover:text-primary"
                                            onClick={(e: TargetedMouseEvent<HTMLDivElement>) => {
                                                useUiContextFn.haptic()
                                                const path = currentPath[state.fileSystem] ?? "/"
                                                const newpath = path.substring(0, path.lastIndexOf("/"))

                                                currentPath[state.fileSystem] = newpath.length == 0 ? "/" : newpath
                                                actions.onRefresh(e, false)
                                            }}>
                                            <div class="flex flex-nowrap justify-start items-center h-10 cursor-pointer [&_label]:cursor-pointer active:text-primary active:font-bold">
                                                <CornerRightUp />
                                                <label class="text-[28px]">...</label>
                                            </div>
                                        </div>
                                    )}
                                    {state.filesList.files.map((line: FileEntry) => {
                                        return (
                                            <div
                                                class="flex flex-wrap justify-between items-center leading-[44px] hover:rounded-[4px] hover:bg-base-200 hover:text-primary"
                                                key={line.name}>
                                                <div
                                                    class={`flex flex-nowrap justify-start items-center [&_label]:align-top [&_label]:ml-[5px] ${
                                                        files.capability(state.fileSystem, "Download") ||
                                                        line.size == -1
                                                            ? "cursor-pointer [&_label]:cursor-pointer active:text-primary active:font-bold"
                                                            : ""
                                                    }`}
                                                    onClick={(e: TargetedMouseEvent<HTMLDivElement>) => {
                                                        useUiContextFn.haptic()
                                                        actions.ElementClicked(e as unknown as Event, line)
                                                    }}>
                                                    {line.size == -1 ? <Folder /> : <File />}
                                                    <label>{line.name}</label>
                                                </div>
                                                <div class="flex grow flex-nowrap justify-end items-center">
                                                    {line.size != -1 && (
                                                        <Fragment>
                                                            <div>{fileSizeString(line.size)}</div>
                                                            {files.capability(
                                                                state.fileSystem,
                                                                "Process",
                                                                currentPath[state.fileSystem],
                                                                line.name
                                                            ) && (
                                                                <ButtonImg
                                                                    m1
                                                                    ltooltip
                                                                    data-tip={T("S74")}
                                                                    icon={<Play />}
                                                                    onClick={(
                                                                        e: TargetedMouseEvent<HTMLButtonElement>
                                                                    ) => {
                                                                        e.currentTarget.blur()
                                                                        useUiContextFn.haptic()
                                                                        const cmd = files.command(
                                                                            state.fileSystem,
                                                                            "play",
                                                                            currentPath[state.fileSystem],
                                                                            line.name
                                                                        )
                                                                        actions.sendSerialCmd(cmd.cmd)
                                                                    }}
                                                                />
                                                            )}
                                                            {!files.capability(
                                                                state.fileSystem,
                                                                "Process",
                                                                currentPath[state.fileSystem],
                                                                line.name
                                                            ) && <div style="width:2rem" />}
                                                        </Fragment>
                                                    )}
                                                    {files.capability(
                                                        state.fileSystem,
                                                        line.size == -1 ? "DeleteDir" : "DeleteFile",
                                                        currentPath[state.fileSystem],
                                                        line.name
                                                    ) && (
                                                        <ButtonImg
                                                            m1
                                                            ltooltip
                                                            data-tip={line.size == -1 ? T("S101") : T("S100")}
                                                            icon={<Trash2 />}
                                                            onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                                                                useUiContextFn.haptic()
                                                                e.currentTarget.blur()
                                                                const content = (
                                                                    <Fragment>
                                                                        <div>
                                                                            {line.size == -1 ? T("S101") : T("S100")}:
                                                                        </div>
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
                                                            }}
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </Fragment>
                            )}
                        </div>
                        <div class="text-primary py-1 px-4">
                            {!state.isLoading && state.filesList && state.filesList.occupation && (
                                <div class="flex flex-wrap justify-between items-center">
                                    <div class="flex flex-nowrap justify-start items-center">
                                        {T("S98")}:{state.filesList.total}
                                    </div>
                                    <div class="m-1">-</div>
                                    <div class="flex flex-nowrap justify-start items-center m-2">
                                        {T("S99")}:{state.filesList.used}
                                    </div>
                                    <div class="flex flex-nowrap justify-start items-center mobile:hidden m-1">
                                        <div
                                            class="flex flex-nowrap w-full h-1 rounded-[4px] bg-base-200"
                                            style="width:4rem">
                                            <div
                                                class="block relative shrink-0 w-0 h-full bg-primary text-primary-content text-center text-sm leading-4 first:rounded-l-[4px] last:rounded-r-[4px] last:shrink"
                                                role="progressbar"
                                                style={`width:${state.filesList.occupation}%`}
                                                aria-valuenow={Number(state.filesList.occupation)}
                                                aria-valuemin={0}
                                                aria-valuemax={100}></div>
                                        </div>

                                        <span class="m-1">{state.filesList.occupation}%</span>
                                    </div>
                                </div>
                            )}
                            {!state.isLoading && state.filesList && state.filesList.status && (
                                <div>{T(state.filesList.status)}</div>
                            )}
                        </div>
                    </Fragment>
                )}

                {isFullScreen && <FilesTab></FilesTab>}
            </div>
        )
    }

    return renderCompactView()
}

const FilesPanelElement = {
    id: "filesPanel",
    content: <FilesPanel />,
    name: "S65",
    icon: "HardDrive",
    show: "showfilespanel",
    onstart: "openfilesonstart",
    settingid: "files",
}

export { FilesPanel, FilesPanelElement }
