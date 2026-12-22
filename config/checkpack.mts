/*
 checkpack.mts - ESP3D WebUI package file

 Copyright (c) 2021 Luc Lebosse. All rights reserved.
 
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

// npm run check reference=<template file> target=<uncompressed language pack>
// Lists the keys a language pack has that the template does not (extra) and the other way round (missing).
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { styleText } from "node:util"

function raiseError(): never {
    console.log(styleText("red", "Invalid parameters, please use:"))
    console.log(
        styleText("yellow", "npm run check reference=<template path file> target=<not compressed language pack>")
    )
    process.exit(1)
}

const args = process.argv.slice(2)
if (args.length !== 2) raiseError()
const argValue = (name: string) => args.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1) ?? ""
const referencePath = argValue("reference")
const targetPath = argValue("target")
if (!referencePath || !targetPath) raiseError()

const root = join(import.meta.dirname, "..")
const referenceFile = join(root, referencePath)
const targetFile = join(root, targetPath)

for (const file of [referenceFile, targetFile]) {
    if (!existsSync(file)) {
        console.log(styleText("red", "Cannot open:"))
        console.log(styleText("yellow", file))
        process.exit(1)
    }
}
console.log(styleText("cyan", "Comparing files"))
const fileTarget: Record<string, string> = JSON.parse(readFileSync(targetFile, "utf8"))
const fileReference: Record<string, string> = JSON.parse(readFileSync(referenceFile, "utf8"))

let count = 0
console.log("")
console.log(styleText("green", "Checking extra entries..."))
for (const key of Object.keys(fileTarget)) {
    if (typeof fileReference[key] == "undefined") {
        console.log(styleText("yellow", `${key} : ${fileTarget[key]}`))
        count++
    }
}
console.log(styleText("green", "...done, found "), count ? styleText("yellow", `${count} extra entries`) : "")
count = 0
console.log("")
console.log(styleText("green", "Checking missing entries..."))
for (const key of Object.keys(fileReference)) {
    if (typeof fileTarget[key] == "undefined") {
        count++
        console.log(styleText("red", `${key} : ${fileReference[key]}`))
    }
}
console.log(styleText("green", "...done, found "), count ? styleText("red", `${count} missing entries`) : "")
console.log("")
console.log(styleText("cyan", "Comparison done"))
