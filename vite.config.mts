import { gzipSync } from "node:zlib"
import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { defineConfig, type Plugin } from "vite"
import preact from "@preact/preset-vite"
import { viteSingleFile } from "vite-plugin-singlefile"
import { visualizer } from "rollup-plugin-visualizer"

// The controller serves one file, dist/index.html.gz, from its small flash
// filesystem, so the build inlines all JS and CSS into index.html and gzips it.
const gzipIndexHtml = (): Plugin => ({
    name: "gzip-index-html",
    apply: "build",
    closeBundle() {
        const html = resolve(import.meta.dirname, "dist/index.html")
        writeFileSync(`${html}.gz`, gzipSync(readFileSync(html), { level: 9 }))
    },
})

export default defineConfig(({ mode }) => ({
    plugins: [
        preact(),
        viteSingleFile(),
        gzipIndexHtml(),
        // `npm run analyze` writes a treemap of what is in the bundle
        mode === "analyze" &&
            visualizer({ filename: "bundle-report-CNC-FluidNC.html", gzipSize: true, template: "treemap" }),
    ],
    css: {
        preprocessorOptions: {
            scss: {
                // The styles import "node_modules/spectre.css/..." relative to the repo root
                loadPaths: [import.meta.dirname],
                // Spectre and the WebUI styles still use @import and the old color functions
                silenceDeprecations: ["import", "global-builtin", "color-functions", "slash-div", "mixed-decls"],
            },
        },
    },
    build: {
        outDir: "dist",
        emptyOutDir: true,
        rolldownOptions: {
            output: {
                // Same intent as the old Terser settings: no console calls, no debugger, no comments
                minify: {
                    compress: { dropConsole: true, dropDebugger: true },
                    mangle: true,
                    codegen: { removeWhitespace: true, legalComments: "none" },
                },
            },
        },
    },
    server: {
        port: 8088,
        // Everything that is not a Vite or source path goes to the machine:
        // `npm run server` (fake machine on 8080), or the simulator / a board forwarded there.
        // The WebUI opens its WebSocket on the page port + 2 (8090) by itself, not through this proxy.
        proxy: {
            "^/(?!$|index\\.html|src/|node_modules/|@)": "http://localhost:8080",
        },
    },
}))
