/*
 shortcutGroups.ts - the keyboard shortcuts of the settings, grouped for the shortcuts window
*/
interface Shortcut {
    // of the button it clicks; T() gives its name for the ones of the keymap
    id: string
    name: string
    key: string
}

// One line of the window: a shortcut, or a few that belong together, such as the four directions
interface ShortcutRow {
    id: string
    name: string
    keys: string[]
}

interface ShortcutGroup {
    // translation key
    title: string
    rows: ShortcutRow[]
}

// the most important one first
const stopAndResumeIds = ["btnEStop", "btnEStopTyping", "btnHold", "btnResume", "btnStop"]

const groupOf = (id: string): string => {
    if (stopAndResumeIds.includes(id)) return "S355"
    if (id.endsWith("Link") || id == "btnShortcuts") return "S380"
    if (/^btn[HZ]/.test(id)) return "S356"
    if (/^btn([+-]|distSel|axisSel)/.test(id)) return "S66"
    return "S357"
}

const groupOrder = ["S355", "S66", "S356", "S380", "S357"]

// Shown as one line
const relatedShortcuts: { ids: string[]; name: string }[] = [
    { ids: ["btn-X", "btn+X"], name: "S371" },
    { ids: ["btn-Y", "btn+Y"], name: "S372" },
    { ids: ["btn-Z", "btn+Z"], name: "S373" },
    { ids: ["btndistSel-", "btndistSel+"], name: "S374" },
    { ids: ["btnHX", "btnHY", "btnHZ"], name: "S375" },
    { ids: ["btnZX", "btnZY", "btnZZ"], name: "S376" },
]

// "Control+ArrowLeft" as the keys to press
const keyNames: Record<string, string> = {
    CONTROL: "Ctrl",
    ARROWLEFT: "←",
    ARROWRIGHT: "→",
    ARROWUP: "↑",
    ARROWDOWN: "↓",
    PAGEUP: "PgUp",
    PAGEDOWN: "PgDn",
    SPACE: "Space",
    // stored so before it had a name
    " ": "Space",
}
const keysOf = (combination: string): string[] => {
    // the last key can be "+" itself
    const parts = combination.endsWith("+")
        ? [...combination.slice(0, -1).split("+").filter(Boolean), "+"]
        : combination.split("+")
    return parts.map((key) => keyNames[key.toUpperCase()] ?? (key.length == 1 ? key.toUpperCase() : key))
}

// "axis" stands for the rotary axis selected in the Jog card
const isForRotaryAxis = ({ id }: Shortcut): boolean => id.includes("axis")

const toRows = (shortcuts: Shortcut[]): ShortcutRow[] =>
    shortcuts.flatMap((shortcut) => {
        const related = relatedShortcuts.find(({ ids }) => ids.includes(shortcut.id))
        const members = (related?.ids ?? []).flatMap((id) => shortcuts.filter((other) => other.id == id))
        const isComplete = related != undefined && members.length == related.ids.length
        // two combinations in one line would look like one
        const isJoined = isComplete && members.every(({ key }) => keysOf(key).length == 1)
        if (!related || !isJoined) return [{ id: shortcut.id, name: shortcut.name, keys: keysOf(shortcut.key) }]
        const isFirst = shortcuts.find(({ id }) => related.ids.includes(id)) == shortcut
        return isFirst
            ? [{ id: related.ids.join(), name: related.name, keys: members.flatMap(({ key }) => keysOf(key)) }]
            : []
    })

// Without a key there is nothing to press
const groupShortcuts = (shortcuts: Shortcut[], hasRotaryAxis: boolean): ShortcutGroup[] => {
    const usable = shortcuts
        .filter((shortcut) => shortcut.key && (hasRotaryAxis || !isForRotaryAxis(shortcut)))
        // the others are in one group each and keep their order
        .sort((a, b) => stopAndResumeIds.indexOf(a.id) - stopAndResumeIds.indexOf(b.id))
    return groupOrder
        .map((title) => ({ title, rows: toRows(usable.filter(({ id }) => groupOf(id) == title)) }))
        .filter(({ rows }) => rows.length > 0)
}

export { groupShortcuts, keysOf }
export type { Shortcut }
