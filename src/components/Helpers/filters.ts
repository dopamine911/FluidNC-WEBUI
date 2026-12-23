/*
 filters.ts - ESP3D WebUI Target file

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
import { compareStrings, formatStatus } from "./strings"
import type { FileEntry, FilesList, FileSort } from "../../types/files.types"
//sort files alphabeticaly then folders alphabeticaly
const sortedFilesList = (filesList: FileEntry[] | undefined, alphabeticaly?: boolean): FileEntry[] => {
    //console.log('Sorting files list', alphabeticaly)
    if (typeof filesList == "undefined") return []
    if (typeof alphabeticaly == "undefined") {
        alphabeticaly = true
    }
    if (alphabeticaly) {
        //console.log('Sorting alphabetically')
        filesList.sort((a, b) => {
            return compareStrings(a.name, b.name)
        })
    }
    filesList.sort((a, b) => {
        return a.size == -1 && b.size != -1 ? 1 : a.size != -1 && b.size == -1 ? -1 : 0
    })
    return filesList
}

// The controller's answer to every file request. Sizes come as text ("119872", "-1" for a folder), and "files"
// is missing when there is no SD card. failed: the answer is "200 OK" even if the action did not work.
const parseFilesList = (answer: string, sorted: boolean): FilesList => {
    const list = JSON.parse(answer)
    const entries: FileEntry[] = (list.files ?? []).map((file: any) => ({ ...file, size: Number(file.size) }))
    const status = String(list.status ?? "")
    return {
        ...list,
        files: sorted ? sortedFilesList(entries) : entries,
        status: formatStatus(status),
        failed: /^(cannot |missing |upload failed)/i.test(status),
        noCard: status == "No SD card",
    }
}

// Sorted by a column, folders first; no column = as the controller sent them
const sortFiles = (files: FileEntry[], { by, descending }: FileSort): FileEntry[] => {
    if (!by) return files
    const names = (a: FileEntry, b: FileEntry) => a.name.localeCompare(b.name, undefined, { numeric: true })
    const compare = {
        name: names,
        size: (a: FileEntry, b: FileEntry) => a.size - b.size || names(a, b),
        datetime: (a: FileEntry, b: FileEntry) => (a.datetime ?? "").localeCompare(b.datetime ?? "") || names(a, b),
    }[by]
    return [...files].sort(
        (a, b) => Number(b.size == -1) - Number(a.size == -1) || (descending ? compare(b, a) : compare(a, b))
    )
}

export { sortedFilesList, parseFilesList, sortFiles }
export type { FileEntry }
