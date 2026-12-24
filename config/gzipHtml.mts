// Vite plugin: packs the built index.html. The controller serves single files from its small flash filesystem, so all
// JS and CSS is inside the page (vite-plugin-singlefile) and the page is stored packed
import { gzipSync } from "node:zlib"
import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import type { Plugin } from "vite-plus"

// folder: of the project; outputName: the packed file in its dist folder
const gzipHtml = (folder: string, outputName: string): Plugin => ({
    name: "gzip-html",
    apply: "build",
    closeBundle() {
        const html = readFileSync(resolve(folder, "dist/index.html"))
        writeFileSync(resolve(folder, "dist", outputName), gzipSync(html, { level: 9 }))
    },
})

export { gzipHtml }
