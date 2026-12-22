/*
 pack.mts - ESP3D WebUI package file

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

// npm run package target=<file relative to the repo root>
// Minifies an HTML page (extension, sample) and writes <file>.gz next to it.
// Minifying first makes the gzip about 32 % smaller (14 extension and sample pages: 34,180 B → 23,240 B).
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { styleText } from "node:util"
import { gzipSync } from "node:zlib"
import { minify } from "html-minifier-terser"

console.log(styleText("cyan", "Running Package 1.0"))
const arg = process.argv[2]
if (!arg?.startsWith("target=")) {
    console.log(styleText("red", "Error!\nSyntax: npm run package target=<relative path to file>"))
    process.exit(1)
}
const sourcepath = join(import.meta.dirname, "..", arg.slice("target=".length))
console.log("Checking ", sourcepath)
if (!existsSync(sourcepath)) {
    console.log(styleText("red", "Error!\nCannot find file"))
    process.exit(1)
}
console.log(styleText("green", "Processing"))
const source = readFileSync(sourcepath, "utf8")
const result = await minify(source, {
    removeComments: true,
    collapseWhitespace: true,
    minifyJS: true,
    minifyCSS: true,
})
console.log(styleText("blue", `Minify: ${source.length} Bytes => ${result.length} Bytes`))
const compressed = gzipSync(result, { level: 9 })
writeFileSync(`${sourcepath}.gz`, compressed)
const finalSize = compressed.length
console.log(
    styleText(
        "green",
        `\n\nMinify + Compression: ${source.length} Bytes => ${finalSize} Bytes = compression ${(100 - 100 * (finalSize / source.length)).toFixed(2)} %\n`
    )
)
