/*
 readShortcuts.ts - the shortcuts of the settings
*/
import { useUiContextFn } from "../../contexts"
import type { Shortcut } from "./shortcutGroups"

interface SettingsItem {
    id: string
    value: { name: string; value: string }[]
}

// lists of settings, each with a name and a key
const lists = ["keymap", "macros"]

const readShortcuts = (): Shortcut[] =>
    lists.flatMap((list) =>
        ((useUiContextFn.getValue(list) || []) as SettingsItem[]).map(({ id, value }) => {
            const valueOf = (name: string) => value.find((entry) => entry.name == name)?.value ?? ""
            return { id, name: valueOf("name"), key: valueOf("key") }
        })
    )

export { readShortcuts }
