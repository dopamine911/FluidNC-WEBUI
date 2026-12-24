// Vite configuration of an extension (packages/): one packed page, dist/<name>.html.gz, to upload to the controller
import tailwindcss from "@tailwindcss/vite"
import { defineConfig, lazyPlugins } from "vite-plus"
import { viteSingleFile } from "vite-plugin-singlefile"
import { gzipHtml } from "./gzipHtml.mts"

// folder: of the package. name: also the key of the extension's settings in preferences.json
const extensionConfig = (folder: string, name: string) =>
    defineConfig({
        root: folder,
        plugins: lazyPlugins(() => [tailwindcss(), viteSingleFile(), gzipHtml(folder, `${name}.html.gz`)]),
        build: { outDir: "dist", emptyOutDir: true },
    })

export { extensionConfig }
