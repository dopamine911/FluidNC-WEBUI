// npm run check:indexed
// Guard for issue #16 while noUncheckedIndexedAccess is being fixed folder by folder:
// runs the app type check with the flag on and fails if any error is in a folder already fixed.
// When the last folder is clean: turn the flag on in tsconfig.app.json and delete this script.
import { spawnSync } from "node:child_process"
import { join } from "node:path"
import { styleText } from "node:util"

// Folders with no errors under the flag; each slice adds its own
const fixed = [
    "src/targets/CNC/FluidNC/",
    "src/Services/",
    "src/contexts/",
    "src/components/Helpers/",
    "src/tabs/features/",
    "src/components/Panels/",
    "src/hooks/",
]

const root = join(import.meta.dirname, "..")
const tsc = spawnSync(
    join(root, "node_modules/.bin/tsc"),
    ["-p", "tsconfig.app.json", "--noEmit", "--noUncheckedIndexedAccess"],
    { cwd: root, encoding: "utf8" }
)
if (tsc.error) throw tsc.error
const errors = tsc.stdout.split("\n").filter((line) => / error TS\d+:/.test(line))
const regressions = errors.filter((line) => fixed.some((folder) => line.startsWith(folder)))

for (const line of regressions) console.log(styleText("red", line))
console.log(
    `noUncheckedIndexedAccess: ${errors.length} errors left, ${regressions.length} in fixed folders (${fixed.join(", ")})`
)
process.exit(regressions.length ? 1 : 0)
