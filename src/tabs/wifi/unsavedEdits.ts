/*
 unsavedEdits.ts - what was typed into the WiFi form and is not saved yet

 Only the edited fields, not the whole form: the settings are read again each time the tab opens, and FluidNC may have
 other values by then.
*/
import type { Settings } from "../../Services/Commands/GetSettingsCommand"

// Kept while other pages are shown, until the browser page reloads, as it does after a log-out: one key is enough to
// open another page. saving: the tab can be left and opened again while its settings are still being sent
const form: { edits: Settings; saving: Promise<void> | null } = { edits: {}, saving: null }

// A field that has FluidNC's value again is no longer edited
const withEdit = (edits: Settings, original: Settings, name: keyof Settings, value: string): Settings => {
    const { [name]: _previous, ...others } = edits
    return value === (original[name] ?? "") ? others : { ...others, [name]: value }
}

// Without the ones that were saved or given up. A field that was changed again in the meantime stays
const withoutEdits = (edits: Settings, done: Settings): Settings =>
    Object.fromEntries(Object.entries(edits).filter(([name, value]) => done[name as keyof Settings] !== value))

export { form, withEdit, withoutEdits }
