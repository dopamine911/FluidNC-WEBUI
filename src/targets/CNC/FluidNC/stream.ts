/*
 stream.ts - ESP3D WebUI Target file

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

const isVerboseOnly = (type: string, data: string): boolean => {
    const line = data.trim()
    if (
        line.trim().length == 0 ||
        line.startsWith("[") ||
        line.startsWith("ok") ||
        line.startsWith("<") ||
        (line.startsWith("{") && line.endsWith("}"))
    )
        return true
    else return false
}

// Lines the terminal can hide on their own (#54): "ok" answers, and status reports with the "?" that asks for one
const lineKind = (data: string): "ok" | "status" | undefined => {
    const line = data.trim()
    if (line == "ok") return "ok"
    if (line == "?" || line.startsWith("<")) return "status"
    return undefined
}

export { isVerboseOnly, lineKind }
