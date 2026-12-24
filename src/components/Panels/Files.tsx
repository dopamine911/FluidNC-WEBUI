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

/*
 The dashboard card and the Files page (src/pages/files) show the same view (#55): drives, folder path, a table
 that sorts by its headers, and a menu per file. Files can be dropped on it to upload them.
*/
import type { ComponentChildren, FunctionalComponent, TargetedMouseEvent } from "preact"
import { Fragment } from "preact"
import { useEffect, useRef, useState } from "preact/hooks"
import {
    DeleteIcon,
    DownIcon,
    DownloadIcon,
    EditIcon,
    FileIcon,
    FilesIcon,
    FolderIcon,
    MoreIcon,
    NewFolderIcon,
    RefreshIcon,
    RunIcon,
    UpIcon,
    UploadIcon,
} from "../Icons"
import { fileSizeString, fileTypes, isFolder, joinPath, useFilesManager } from "../../hooks/useFilesManager"
import type { FileEntry, FileSort } from "../../types/files.types"
import { T } from "../Translations"
import { buttonStateClass, sortFiles } from "../Helpers"
import { useTargetContext } from "../../targets"
import { isJobFile } from "../../targets/CNC/FluidNC/jobProgress"
import { menuItemClass } from "../Controls/menu"
import { Loading } from "../Controls"
import { PanelCard } from "./Card"
import { panelListClass } from "./classes"
import { press } from "./axisCommands"

const iconSize = "1rem" as any
const menuWidth = 176

interface OpenMenu {
    entry: FileEntry
    left: number
    top: number
}

const FilesView: FunctionalComponent = () => {
    const manager = useFilesManager()
    const { drives, fs, path, list, isLoading, runLocked, inJob } = manager
    const { job } = useTargetContext()
    const [sort, setSort] = useState<FileSort>({ descending: false })
    const [isDropTarget, setIsDropTarget] = useState(false)
    const [menu, setMenu] = useState<OpenMenu | undefined>()
    const menuRef = useRef<HTMLUListElement | null>(null)
    const input = useRef<HTMLInputElement | null>(null)

    // popover: above everything and not cut off by the scrolling list; the browser closes it on Escape or a
    // click elsewhere
    useEffect(() => {
        if (!menu) return
        menuRef.current?.showPopover?.()
        menuRef.current?.querySelector<HTMLElement>("button:enabled")?.focus()
    }, [menu])

    const openMenu = (e: TargetedMouseEvent<HTMLElement>, entry: FileEntry) => {
        const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect()
        const height = isFolder(entry) ? 100 : 180
        press(e, () =>
            setMenu({
                entry,
                left: Math.max(4, Math.min(left, right - menuWidth, window.innerWidth - menuWidth - 4)),
                top: bottom + height > window.innerHeight ? Math.max(4, top - height) : bottom,
            })
        )
    }

    const menuItems = menu
        ? [
              ...(manager.canRun(menu.entry)
                  ? [{ label: "S74", icon: <RunIcon size={iconSize} />, action: manager.askRun, disabled: runLocked }]
                  : []),
              ...(isFolder(menu.entry)
                  ? []
                  : [
                        {
                            label: "S268",
                            icon: <DownloadIcon size={iconSize} />,
                            action: manager.download,
                            disabled: false,
                        },
                    ]),
              { label: "S256", icon: <EditIcon size={iconSize} />, action: manager.askRename, disabled: inJob },
              {
                  label: isFolder(menu.entry) ? "S101" : "S100",
                  icon: <DeleteIcon size={iconSize} />,
                  action: manager.askDelete,
                  disabled: inJob,
              },
          ]
        : []

    const entries = sortFiles(list?.files ?? [], sort)
    // FluidNC sends no dates
    const hasDates = entries.some(({ datetime }) => datetime)
    const columns: { by: NonNullable<FileSort["by"]>; label: string; class: string }[] = [
        { by: "name", label: "S265", class: "w-full" },
        // on phones under the name, which needs the width
        { by: "size", label: "S266", class: "text-right mobile:hidden" },
        ...(hasDates ? [{ by: "datetime" as const, label: "S267", class: "hidden sm:table-cell" }] : []),
    ]
    const folders = path.split("/").filter(Boolean)
    const noChanges = inJob || Boolean(list?.noCard)

    const toolButton = (label: string, icon: ComponentChildren, action: () => void, disabled = false) => (
        <button
            type="button"
            class="btn btn-sm btn-square mobile:size-11"
            title={T(label)}
            aria-label={T(label)}
            disabled={disabled || isLoading}
            onClick={(e) => press(e, action)}>
            {icon}
        </button>
    )

    if (fs == "") return null
    return (
        <Fragment>
            <div class="flex flex-wrap shrink-0 items-center gap-2 m-2">
                {drives.length > 1 && (
                    <div class="join">
                        {drives.map(({ value, name }) => (
                            <button
                                key={value}
                                type="button"
                                class={`btn btn-sm join-item mobile:h-11 ${fs == value ? "btn-primary" : ""}`}
                                aria-pressed={fs == value}
                                disabled={isLoading}
                                onClick={(e) => press(e, () => manager.selectDrive(value))}>
                                {T(name)}
                            </button>
                        ))}
                    </div>
                )}
                <div class="flex flex-1 flex-wrap items-center min-w-0">
                    {["/", ...folders].map((name, depth) => (
                        <Fragment key={depth}>
                            {depth > 1 && <span class="opacity-60">/</span>}
                            <button
                                type="button"
                                class="btn btn-ghost btn-sm px-1 max-w-full mobile:h-11 mobile:min-w-8"
                                disabled={isLoading}
                                onClick={(e) =>
                                    press(e, () => manager.openFolder(`/${folders.slice(0, depth).join("/")}`))
                                }>
                                <span class="truncate">{name}</span>
                            </button>
                        </Fragment>
                    ))}
                </div>
                <div class="flex gap-1">
                    {toolButton("S89", <UploadIcon size={iconSize} />, () => input.current?.click(), noChanges)}
                    {toolButton("S90", <NewFolderIcon size={iconSize} />, manager.askNewFolder, noChanges)}
                    {toolButton("S50", <RefreshIcon size={iconSize} />, manager.refresh)}
                </div>
                <input
                    ref={input}
                    type="file"
                    multiple
                    class="hidden"
                    accept={fileTypes(fs)}
                    onChange={(e) => {
                        manager.askUpload(Array.from(e.currentTarget.files ?? []))
                        // so that the same file can be picked again
                        e.currentTarget.value = ""
                    }}
                />
            </div>
            <div
                class={`flex-auto min-h-40 mx-2 overflow-x-hidden overflow-y-auto border rounded-sm ${
                    isDropTarget ? "border-primary bg-primary/10" : "border-base-300"
                }`}
                onDragOver={(e) => {
                    e.preventDefault()
                    setIsDropTarget(true)
                }}
                onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDropTarget(false)
                }}
                onDrop={(e) => {
                    e.preventDefault()
                    setIsDropTarget(false)
                    if (!isLoading && !list?.noCard) manager.askUpload(Array.from(e.dataTransfer?.files ?? []))
                }}>
                {isLoading ? (
                    <div class="flex flex-col items-center gap-2 p-4">
                        <Loading />
                        <button type="button" class="btn btn-sm" onClick={manager.cancel}>
                            {T("S28")}
                        </button>
                    </div>
                ) : (
                    list && (
                        <table class="table table-sm">
                            <thead>
                                <tr>
                                    {columns.map(({ by, label, class: columnClass }) => (
                                        <th
                                            key={by}
                                            class={`p-1 ${columnClass}`}
                                            aria-sort={
                                                sort.by != by ? "none" : sort.descending ? "descending" : "ascending"
                                            }>
                                            <button
                                                type="button"
                                                class="btn btn-ghost btn-xs px-1"
                                                onClick={(e) =>
                                                    press(e, () =>
                                                        setSort({ by, descending: sort.by == by && !sort.descending })
                                                    )
                                                }>
                                                {T(label)}
                                                {sort.by == by &&
                                                    (sort.descending ? <DownIcon size={12} /> : <UpIcon size={12} />)}
                                            </button>
                                        </th>
                                    ))}
                                    <th class="p-1" />
                                </tr>
                            </thead>
                            <tbody>
                                {entries.map((entry) => (
                                    <tr key={entry.name} class="hover:bg-base-200">
                                        {/* max-w-0 + w-full: takes the space that is left and shortens long names */}
                                        <td class="p-1 w-full max-w-0">
                                            <button
                                                type="button"
                                                class="flex items-center gap-2 w-full min-h-8 mobile:min-h-11 text-left cursor-pointer"
                                                title={entry.name}
                                                onClick={(e) =>
                                                    isFolder(entry)
                                                        ? press(e, () => manager.openFolder(joinPath(path, entry.name)))
                                                        : openMenu(e, entry)
                                                }>
                                                <span class="shrink-0">
                                                    {isFolder(entry) ? (
                                                        <FolderIcon size={iconSize} />
                                                    ) : (
                                                        <FileIcon size={iconSize} />
                                                    )}
                                                </span>
                                                <span class="min-w-0">
                                                    <span class="block truncate">{entry.name}</span>
                                                    {!isFolder(entry) && (
                                                        <span class="hidden mobile:block text-xs tabular-nums opacity-80">
                                                            {fileSizeString(entry.size)}
                                                        </span>
                                                    )}
                                                </span>
                                            </button>
                                        </td>
                                        <td class="p-1 text-right whitespace-nowrap tabular-nums mobile:hidden">
                                            {fileSizeString(entry.size)}
                                        </td>
                                        {hasDates && (
                                            <td class="p-1 hidden sm:table-cell whitespace-nowrap">
                                                {entry.datetime?.slice(0, 16).replace("T", " ")}
                                            </td>
                                        )}
                                        <td class="p-1">
                                            <span class="flex justify-end gap-1">
                                                {manager.canRun(entry) && (
                                                    <button
                                                        type="button"
                                                        class={`btn btn-sm btn-square mobile:size-11 ${isJobFile(job, joinPath(path, entry.name)) ? buttonStateClass.running : ""}`}
                                                        title={T("S74")}
                                                        aria-label={`${T("S74")} ${entry.name}`}
                                                        disabled={runLocked}
                                                        onClick={(e) => press(e, () => manager.askRun(entry))}>
                                                        <RunIcon size={iconSize} />
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    class="btn btn-sm btn-square mobile:size-11"
                                                    title={T("S269")}
                                                    aria-label={`${T("S269")} ${entry.name}`}
                                                    onClick={(e) => openMenu(e, entry)}>
                                                    <MoreIcon size={iconSize} />
                                                </button>
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )
                )}
            </div>
            <div class="flex flex-wrap shrink-0 justify-between gap-x-4 mx-3 my-1 text-sm opacity-70">
                {list?.occupation && (
                    <span>
                        {T("S99")}: {list.used} / {list.total} ({list.occupation}%)
                    </span>
                )}
                {list?.status && <span class="break-all">{T(list.status)}</span>}
            </div>
            {menu && (
                <ul
                    ref={menuRef}
                    popover="auto"
                    class="inset-auto m-0 p-2 list-none bg-base-100 text-base-content border border-base-300 rounded-box shadow-sm"
                    style={{ left: `${menu.left}px`, top: `${menu.top}px`, width: `${menuWidth}px` }}
                    onToggle={(e) => {
                        if (e.newState == "closed") setMenu(undefined)
                    }}>
                    {menuItems.map(({ label, icon, action, disabled }) => (
                        <li key={label}>
                            <button
                                type="button"
                                class={`${menuItemClass} w-full text-left disabled:opacity-50 disabled:cursor-not-allowed`}
                                disabled={disabled}
                                onClick={(e) =>
                                    press(e, () => {
                                        setMenu(undefined)
                                        action(menu.entry)
                                    })
                                }>
                                {T(label)}
                                {icon}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </Fragment>
    )
}

const FilesPanel: FunctionalComponent = () => (
    <PanelCard id="filesPanel" class={panelListClass} icon={<FilesIcon />} title={T("S65")}>
        <FilesView />
    </PanelCard>
)

const FilesPanelElement = {
    id: "filesPanel",
    content: <FilesPanel />,
    name: "S65",
    icon: "HardDrive",
    show: "showfilespanel",
    onstart: "openfilesonstart",
    settingid: "files",
}

export { FilesPanel, FilesPanelElement, FilesView }
