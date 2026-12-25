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
import type { FunctionalComponent, TargetedEvent, TargetedMouseEvent } from "preact"
import { Fragment } from "preact"
import { useEffect, useRef, useState } from "preact/hooks"
import {
    AlertIcon,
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
    ToolpathIcon,
    UpIcon,
    UploadIcon,
} from "../Icons"
import { driveName, fileSizeString, fileTypes, isFolder, joinPath, useFilesManager } from "../../hooks/useFilesManager"
import type { FileEntry, FileSort } from "../../types/files.types"
import { T } from "../Translations"
import { buttonStateClass, sortFiles } from "../Helpers"
import { useTargetContext } from "../../targets"
import { isJobFile } from "../../targets/CNC/FluidNC/jobProgress"
import { menuItemClass } from "../Controls/menu"
import { Loading } from "../Controls"
import { PanelCard } from "./Card"
import { panelListClass, pageCardClass } from "./classes"
import { press } from "./axisCommands"

const iconSize = "1rem" as any
const menuWidth = 176

interface OpenMenu {
    entry: FileEntry
    left: number
    top: number
}

// page: the Files page, with a title, names on the buttons and sorting; otherwise the dashboard's card
const FilesView: FunctionalComponent<{ page?: boolean }> = ({ page = false }) => {
    const manager = useFilesManager()
    const { drives, fs, path, list, isSortedByName, isLoading, runLocked, inJob } = manager
    const { job } = useTargetContext()
    const [chosenSort, setSort] = useState<FileSort | undefined>()
    // until a column is chosen as the "Sort files" setting says; the arrow in the header tells which one it is
    const sort: FileSort = chosenSort ?? { by: isSortedByName ? "name" : undefined, descending: false }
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
        const height = isFolder(entry) ? 100 : 216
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
              ...(manager.canRun(menu.entry) && manager.hasToolpath
                  ? [
                        {
                            label: "S434",
                            icon: <ToolpathIcon size={iconSize} />,
                            action: manager.showToolpath,
                            // FluidNC sends no files while the machine moves
                            disabled: manager.isBusy,
                        },
                    ]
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
                  isDestructive: true,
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
    const cellClass = page ? "" : "p-1"
    const folders = path.split("/").filter(Boolean)
    const noChanges = inJob || Boolean(list?.noCard)

    const actions = [
        {
            label: "S89",
            icon: <UploadIcon size={iconSize} />,
            action: () => input.current?.click(),
            disabled: noChanges,
        },
        { label: "S90", icon: <NewFolderIcon size={iconSize} />, action: manager.askNewFolder, disabled: noChanges },
        { label: "S50", icon: <RefreshIcon size={iconSize} />, action: manager.refresh, disabled: false },
    ]

    if (fs == "") return null

    // The page has them with their names next to its title, and upload last, in the corner; the card as icons
    const pageActions = (
        <div class="flex shrink-0 gap-2">
            {[...actions].reverse().map(({ label, icon, action, disabled }) => (
                <button
                    key={label}
                    type="button"
                    class={`btn gap-2 mobile:h-11 ${label == "S89" ? "btn-primary" : "max-sm:btn-square mobile:w-11"}`}
                    title={T(label)}
                    aria-label={T(label)}
                    disabled={disabled || isLoading}
                    onClick={(e) => press(e, action)}>
                    {icon}
                    <span class={label == "S89" ? "" : "max-sm:hidden"}>{T(label)}</span>
                </button>
            ))}
        </div>
    )
    const cardActions = (
        <div class="flex gap-1">
            {actions.map(({ label, icon, action, disabled }) => (
                <button
                    key={label}
                    type="button"
                    class="btn btn-sm btn-square mobile:size-11"
                    title={T(label)}
                    aria-label={T(label)}
                    disabled={disabled || isLoading}
                    onClick={(e) => press(e, action)}>
                    {icon}
                </button>
            ))}
        </div>
    )

    const driveAndPath = (
        <Fragment>
            {drives.length > 1 && (
                <div class="join">
                    {drives.map(({ value, name }) => (
                        <button
                            key={value}
                            type="button"
                            class={`btn join-item mobile:h-11 ${page ? "" : "btn-sm"} ${fs == value ? "btn-primary" : ""}`}
                            aria-pressed={fs == value}
                            disabled={isLoading}
                            onClick={(e) => press(e, () => manager.selectDrive(value))}>
                            {T(name)}
                        </button>
                    ))}
                </div>
            )}
            <div class="flex flex-1 flex-wrap items-center min-w-0 font-mono">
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
        </Fragment>
    )

    const missingCard = (
        <div class="flex flex-col items-center justify-center flex-1 gap-3 p-8 text-center">
            <AlertIcon class="text-warning" size={40} />
            <strong class="text-lg font-semibold">{T("S110")}</strong>
            <p class="m-0 max-w-sm">{T("S360")}</p>
            <button type="button" class="btn btn-primary gap-2" onClick={(e) => press(e, manager.refresh)}>
                <RefreshIcon size={iconSize} />
                {T("S361")}
            </button>
        </div>
    )

    const table = (
        <table class={page ? "table" : "table table-sm"}>
            {/* the card is a short list; sorting is for the page */}
            {page && (
                <thead>
                    <tr>
                        {columns.map(({ by, label, class: columnClass }) => (
                            <th
                                key={by}
                                class={columnClass}
                                aria-sort={sort.by != by ? "none" : sort.descending ? "descending" : "ascending"}>
                                <button
                                    type="button"
                                    class="btn btn-ghost btn-xs px-1"
                                    onClick={(e) =>
                                        press(e, () => setSort({ by, descending: sort.by == by && !sort.descending }))
                                    }>
                                    {T(label)}
                                    {sort.by == by && (sort.descending ? <DownIcon size={12} /> : <UpIcon size={12} />)}
                                </button>
                            </th>
                        ))}
                        <th />
                    </tr>
                </thead>
            )}
            <tbody>
                {entries.map((entry) => (
                    <tr key={entry.name} class="hover:bg-base-200">
                        {/* max-w-0 + w-full: takes the space that is left and shortens long names */}
                        <td class={`w-full max-w-0 ${cellClass}`}>
                            <button
                                type="button"
                                class="flex items-center gap-3 w-full min-h-10 mobile:min-h-11 text-left cursor-pointer"
                                title={entry.name}
                                onClick={(e) =>
                                    isFolder(entry)
                                        ? press(e, () => manager.openFolder(joinPath(path, entry.name)))
                                        : openMenu(e, entry)
                                }>
                                {isFolder(entry) ? (
                                    <FolderIcon class="shrink-0 text-primary" size={page ? 18 : 16} />
                                ) : (
                                    <FileIcon class="shrink-0" size={page ? 18 : 16} />
                                )}
                                <span class="min-w-0">
                                    <span class={`block truncate ${page ? "font-semibold" : ""}`}>{entry.name}</span>
                                    {!isFolder(entry) && (
                                        <span class="hidden mobile:block text-xs tabular-nums opacity-80">
                                            {fileSizeString(entry.size)}
                                        </span>
                                    )}
                                </span>
                            </button>
                        </td>
                        <td class={`text-right whitespace-nowrap tabular-nums mobile:hidden ${cellClass}`}>
                            {fileSizeString(entry.size)}
                        </td>
                        {hasDates && (
                            <td class={`hidden sm:table-cell whitespace-nowrap ${cellClass}`}>
                                {entry.datetime?.slice(0, 16).replace("T", " ")}
                            </td>
                        )}
                        <td class={cellClass}>
                            <span class="flex justify-end gap-1">
                                {manager.canRun(entry) && (
                                    <button
                                        type="button"
                                        class={`btn btn-sm gap-1.5 mobile:size-11 ${page ? "max-sm:btn-square" : "btn-square"} ${isJobFile(job, joinPath(path, entry.name)) ? buttonStateClass.running : ""}`}
                                        title={T("S74")}
                                        aria-label={`${T("S74")} ${entry.name}`}
                                        disabled={runLocked}
                                        onClick={(e) => press(e, () => manager.askRun(entry))}>
                                        <RunIcon size={iconSize} />
                                        {page && <span class="max-sm:hidden">{T("Run")}</span>}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    class="btn btn-sm btn-ghost btn-square mobile:size-11"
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

    const content = isLoading ? (
        <div class="flex flex-col items-center gap-2 p-4">
            <Loading />
            <button type="button" class="btn btn-sm" onClick={manager.cancel}>
                {T("S28")}
            </button>
        </div>
    ) : (
        list && (list.noCard ? missingCard : table)
    )

    // without a card there is nothing to report, and missingCard says so
    const footer = !list?.noCard && (
        <div
            class={`flex flex-wrap shrink-0 justify-between gap-x-4 text-sm ${page ? "px-4 py-2 border-t border-base-300" : "px-3 pb-3"}`}>
            {list?.occupation && (
                <span>
                    {T("S99")}: {list.used} / {list.total} ({list.occupation}%)
                </span>
            )}
            {page && list?.status && <span class="opacity-80 wrap-anywhere">{T(list.status)}</span>}
        </div>
    )

    const dropEvents = {
        onDragOver: (e: DragEvent) => {
            e.preventDefault()
            setIsDropTarget(true)
        },
        onDragLeave: (e: TargetedEvent<HTMLElement, DragEvent>) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setIsDropTarget(false)
        },
        onDrop: (e: DragEvent) => {
            e.preventDefault()
            setIsDropTarget(false)
            if (!isLoading && !list?.noCard) manager.askUpload(Array.from(e.dataTransfer?.files ?? []))
        },
    }
    const dropClass = isDropTarget ? "bg-primary/10" : ""

    return (
        <Fragment>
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
            {page ? (
                <Fragment>
                    <div class="flex shrink-0 flex-wrap items-center justify-between gap-2">
                        <h1 class="m-0 ps-1 text-xl font-semibold">{T("S65")}</h1>
                        {pageActions}
                    </div>
                    <section
                        aria-label={T("S65")}
                        class={`${pageCardClass} ${isDropTarget ? "border-primary!" : ""}`}
                        {...dropEvents}>
                        <div class="flex flex-wrap shrink-0 items-center gap-3 p-3 bg-base-200">{driveAndPath}</div>
                        <div class={`flex flex-col flex-auto min-h-40 overflow-x-hidden overflow-y-auto ${dropClass}`}>
                            {content}
                        </div>
                        {!noChanges && (
                            <div class="flex max-sm:hidden shrink-0 items-center justify-center gap-2 m-3 p-4 border border-dashed border-base-content/30 rounded-box text-sm">
                                <UploadIcon size={iconSize} />
                                {T("S362").replace("$", driveName(fs))}
                            </div>
                        )}
                        {footer}
                    </section>
                </Fragment>
            ) : (
                <Fragment>
                    <div class="flex flex-wrap shrink-0 items-center gap-2 p-3">
                        {driveAndPath}
                        {cardActions}
                    </div>
                    <div
                        class={`flex flex-col flex-auto min-h-40 px-2 overflow-x-hidden overflow-y-auto ${dropClass}`}
                        {...dropEvents}>
                        {content}
                    </div>
                    {footer}
                </Fragment>
            )}
            {menu && (
                <ul
                    ref={menuRef}
                    popover="auto"
                    class="inset-auto m-0 p-2 list-none bg-base-100 text-base-content border border-base-300 rounded-box shadow-sm"
                    style={{ left: `${menu.left}px`, top: `${menu.top}px`, width: `${menuWidth}px` }}
                    onToggle={(e) => {
                        if (e.newState == "closed") setMenu(undefined)
                    }}>
                    {menuItems.map(({ label, icon, action, disabled, isDestructive }) => (
                        <li key={label}>
                            <button
                                type="button"
                                class={`${menuItemClass} w-full text-left disabled:opacity-50 disabled:cursor-not-allowed ${isDestructive ? "text-error" : ""}`}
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
    <PanelCard id="filesPanel" class={panelListClass} icon={<FilesIcon />} title={T("S65")} fillsFullScreen>
        <FilesView />
    </PanelCard>
)

const FilesPanelElement = {
    id: "filesPanel",
    content: <FilesPanel />,
    name: "S65",
    icon: <FilesIcon />,
    show: "showfilespanel",
    onstart: "openfilesonstart",
    settingid: "files",
}

export { FilesPanel, FilesPanelElement, FilesView }
