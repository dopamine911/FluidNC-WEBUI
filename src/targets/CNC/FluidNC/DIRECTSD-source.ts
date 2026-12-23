/*
 DIRECTSD-source.js - ESP3D WebUI Target file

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
import { parseFilesList } from "../../../components/Helpers"
import { canProcessFile } from "../../helpers"
import { useUiContextFn } from "../../../contexts"
import type { CmdCommand, FilesList, UrlCommand } from "../../../types/files.types"

const capabilities = {
    Process: (path: string, filename: string): boolean => {
        return canProcessFile(filename)
    },
    UseFilters: (): boolean => true,
}

const commands = {
    // list: (path, filename) => {
    //     return {
    //       type: "url",
    //       url: sdMountedPath(path, filename),
    //       args: { action: "list" },
    //     };
    //   },
    list: (path: string): UrlCommand => {
        return {
            type: "url",
            url: "upload",
            args: { path, action: "list" },
        }
    },
    upload: (path: string): UrlCommand => {
        return {
            type: "url",
            url: "upload",
            args: { path },
        }
    },
    formatResult: (answer: string): FilesList => parseFilesList(answer, useUiContextFn.getValue("sort_sd_files")),
    rename: (path: string, filename: string, newname: string): UrlCommand => {
        return {
            type: "url",
            url: "upload",
            args: { path, action: "rename", filename, newname },
        }
    },
    deletedir: (path: string, filename: string): UrlCommand => {
        return {
            type: "url",
            //      url: "upload",
            //      args: { path, action: "deletedir", filename },
            url: "upload",
            args: { path, action: "deletedir", filename },
        }
    },
    delete: (path: string, filename: string): UrlCommand => {
        return {
            type: "url",
            url: "upload",
            args: { path, action: "delete", filename },
        }
    },
    createdir: (path: string, filename: string): UrlCommand => {
        return {
            type: "url",
            url: "upload",
            args: { path, action: "createdir", filename },
        }
    },
    download: (path: string, filename: string): UrlCommand => {
        return {
            type: "url",
            url: `/sd${path}${path.endsWith("/") ? "" : "/"}${filename}`,
            args: {},
        }
    },
    play: (path: string, filename: string): CmdCommand => {
        return {
            type: "cmd",
            cmd: `$SD/Run=${path}${path == "/" ? "" : "/"}${filename}\n`,
        }
    },
}

const DIRECTSD = { capabilities, commands }

export { DIRECTSD }
