/*
 buildtemplate.mts - ESP3D WebUI package file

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

// npm run template
// Merges the English translation files into languages/<pack>/en.json (the template a translator
// starts from) and every key into languages/master_translations.json.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { styleText } from "node:util"

type Translations = Record<string, string>

const root = join(import.meta.dirname, "..")
const targetPath = join(root, "languages")
const readable = true

const cncFluidNCpack = [
    { id: "globals", path: "src/targets/translations/en.json" },
    {
        id: "CNC",
        path: "src/targets/CNC/translations/en.json",
    },
    {
        id: "FluidNC",
        path: "src/targets/CNC/FluidNC/translations/en.json",
    },
]

const processList = [{ targetPath: "cncFluidNCpack", files: cncFluidNCpack }]

// Object to store all unique translations
const masterTranslations: Translations = {}

if (readable) console.log(styleText("green", "Processing in readable mode"))
else console.log(styleText("green", "Processing in production mode"))

for (const element of processList) {
    const resultfile: Translations = {}

    const finalFilePath = join(targetPath, element.targetPath)
    console.log(styleText("green", `Starting to merge: ${element.targetPath}`))
    for (const item of element.files) {
        console.log(styleText("green", `Processing: ${item.id}`))
        const sourcepath = join(root, item.path)
        const currentFile: Translations = JSON.parse(readFileSync(sourcepath, "utf8"))
        for (const [key, value] of Object.entries(currentFile)) {
            if (!resultfile[key] && typeof value != "undefined") {
                resultfile[key] = value
                // Add to master translations if not already present
                if (!masterTranslations[key]) {
                    masterTranslations[key] = value
                }
            } else if (resultfile[key] != value) {
                console.log(styleText("red", `In ${sourcepath}`))
                console.log(styleText("red", `${key} :${value} vs ${resultfile[key]}`))
            } else {
                console.log(styleText("yellow", `Ignoring duplicate: ${key} =${value}`))
            }
        }
    }
    mkdirSync(finalFilePath, { recursive: true })
    console.log(styleText("green", `Saving result to :${join(finalFilePath, "en.json")}`))
    writeFileSync(join(finalFilePath, "en.json"), JSON.stringify(resultfile, null, readable ? " " : ""), "utf8")
}

// Save master translations file
console.log(styleText("green", "Saving master translations file"))
writeFileSync(
    join(targetPath, "master_translations.json"),
    JSON.stringify(masterTranslations, null, readable ? " " : ""),
    "utf8"
)

console.log(styleText("green", "Processing done"))
