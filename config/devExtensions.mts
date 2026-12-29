// npm run dev:extensions [-- <folder>]
// After building the extensions (packages/), copies them to the flash of the fake machine that `npm run dev` runs, and
// adds the missing ones to the menu of the WebUI ("Extra content" in its settings). Can be run while the dev server runs.
// folder: another flash, such as native_localfs of the FluidNC simulator, relative to the main folder.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { styleText } from "node:util"

interface ExtraContent {
    id: string
    source: string
}

const root = join(import.meta.dirname, "..")
const fakeFlash = join(root, "server/CNC/FluidNC/Flash")
mkdirSync(fakeFlash, { recursive: true })
const flash = process.argv[2] ? resolve(root, process.argv[2]) : fakeFlash
const preferencesFile = join(flash, "preferences.json")

const preferences = existsSync(preferencesFile) ? JSON.parse(readFileSync(preferencesFile, "utf8")) : {}
preferences.settings ??= {}
const contents: ExtraContent[] = (preferences.settings.extracontents ??= [])

const packages = join(root, "packages")
const files = readdirSync(packages)
    .map((folder) => join(packages, folder, "dist"))
    .filter((dist) => existsSync(dist))
    .flatMap((dist) => readdirSync(dist).map((file) => ({ file, path: join(dist, file) })))
    .filter(({ file }) => file.endsWith(".html.gz"))

for (const { file, path } of files) {
    copyFileSync(path, join(flash, file))
    const name = file.slice(0, -".html.gz".length)
    // the WebUI finds a page only by an id in lower case
    const id = name.toLowerCase()
    const source = `/${file}`
    // an entry that is there stays as it is: it may have been changed in the settings
    const isKnown = contents.some((content) => content.id == id || content.source == source)
    if (!isKnown) {
        const entry = { id, name, icon: "Box", target: "page", source, type: "extension", refreshtime: "0" }
        contents.push(entry)
    }
    console.log(styleText("green", `${file}: copied${isKnown ? "" : ", added to the menu"}`))
}
preferences.settings.showextracontents = true
writeFileSync(preferencesFile, JSON.stringify(preferences, null, " "))
console.log(`In ${flash}. Reload the page to see them.`)
