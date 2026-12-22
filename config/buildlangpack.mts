/*
 buildlangpack.mts - ESP3D WebUI language file builder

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

// npm run buildlangpack <translation-file.json>
// Builds languages/<pack>/<translation-file.json> (and .gz) from languages/<translation-file.json>,
// keeping only the keys of the pack's en.json template (npm run template).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { basename, dirname, join } from "node:path"
import { styleText } from "node:util"
import { gzipSync } from "node:zlib"

type Translations = Record<string, string | null>

if (process.argv.length !== 3) {
    console.log(styleText("red", "Usage: npm run buildlangpack <translation-file.json>"))
    process.exit(1)
}

const languageFile = process.argv[2]!
const languagesPath = join(import.meta.dirname, "..", "languages")

// Packs to build
const targetPacks = ["cncFluidNCpack"]

let translations: Translations
try {
    translations = JSON.parse(readFileSync(join(languagesPath, languageFile), "utf8"))
    console.log(styleText("green", `Loaded translations from ${languageFile}`))
} catch (error) {
    console.log(styleText("red", `Error loading translation file: ${(error as Error).message}`))
    process.exit(1)
}

function compressFile(filePath: string) {
    const source = readFileSync(filePath)
    const compressed = gzipSync(source, { level: 9 })
    writeFileSync(`${filePath}.gz`, compressed)
    console.log(styleText("green", `Generated ${basename(filePath)}.gz for ${basename(dirname(filePath))}`))
    console.log(styleText("blue", `Compression for ${basename(filePath)}:`))
    console.log(
        styleText(
            "blue",
            `- Original: ${source.length} Bytes => Compressed: ${compressed.length} Bytes (${(100 - 100 * (compressed.length / source.length)).toFixed(2)}% reduction)`
        )
    )
}

for (const packName of targetPacks) {
    try {
        // The pack's English template decides which keys the pack has
        const reference: Translations = JSON.parse(readFileSync(join(languagesPath, packName, "en.json"), "utf8"))

        const newTranslations: Translations = { target_lang: packName }
        for (const key of Object.keys(reference)) {
            if (reference[key] === null) {
                console.log(styleText("yellow", `Skipping key "${key}" in ${packName} - null value in reference`))
                continue
            }
            const translationValue = translations[key]
            if (!translationValue) {
                console.log(styleText("yellow", `Skipping key "${key}" in ${packName} - translation empty or missing`))
                continue
            }
            newTranslations[key] = translationValue
        }

        const outputDir = join(languagesPath, packName)
        mkdirSync(outputDir, { recursive: true })
        const outputFile = join(outputDir, languageFile)
        writeFileSync(outputFile, JSON.stringify(newTranslations, null, 1), "utf8")
        console.log(styleText("green", `Generated ${languageFile} for ${packName}`))

        compressFile(outputFile)

        const totalKeys = Object.keys(reference).length
        const translatedKeys = Object.keys(newTranslations).length - 1 // minus target_lang
        console.log(styleText("blue", `Statistics for ${packName}:`))
        console.log(styleText("blue", `- Total keys: ${totalKeys}`))
        console.log(styleText("blue", `- Translated keys: ${translatedKeys}`))
        console.log(styleText("blue", `- Translation completion: ${((translatedKeys / totalKeys) * 100).toFixed(2)}%`))
    } catch (error) {
        console.log(styleText("red", `Error processing ${packName}: ${(error as Error).message}`))
    }
}
console.log(styleText("green", "Translation processing and compression completed"))
