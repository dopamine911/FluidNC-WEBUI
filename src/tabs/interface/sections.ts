/*
 sections.ts - the sections of the Interface settings, for the tab itself and for the list of them next to it
 (TabBar)
*/

interface SettingsField {
    id?: string
    type?: string
    hide?: boolean
    label?: string
    hasmodified?: boolean
    value?: any
}
type Sections = Record<string, Record<string, SettingsField>>

// The keyboard shortcuts are kept in two other sections: the switches in General, the keys in Jog
const keyboardSection = "keyboard"
const keyboardFields = ["shortcuts", "keymap"]

// The sections in the order they are shown, with their names. Others follow
const sectionTitles: Record<string, string> = {
    general: "S73",
    [keyboardSection]: "S216",
    polling: "polling",
    status: "CN34",
    terminal: "S75",
    files: "S65",
    jog: "S66",
    probe: "CN37",
    spindle: "CN36",
    laser: "CN35",
    overrides: "CN65",
    toolpath: "S431",
    camera: "S400",
    macros: "macros",
    extracontents: "extracontents",
}
const sectionTitle = (sectionId: string): string => sectionTitles[sectionId] ?? sectionId

// what is looked for most comes first
const firstFields = ["language", "theme", "emergencystop", "confirmquickstop"]

interface ShownSection<Field> {
    id: string
    fields: Field[]
}

// What the Interface tab shows, made from the settings as they are stored; the fields themselves are not copied
const shownSections = <Field extends SettingsField>(
    settings: Record<string, Record<string, Field>>
): ShownSection<Field>[] => {
    const isKeyboard = ({ id = "" }: Field) => keyboardFields.includes(id)
    const visible = (section: Record<string, Field> | undefined) =>
        Object.values(section ?? {}).filter(({ hide }) => !hide)
    const rank = ({ id = "" }: Field) => (firstFields.includes(id) ? firstFields.indexOf(id) : firstFields.length)
    const ids = [...new Set([...Object.keys(sectionTitles), ...Object.keys(settings)])]
    return ids
        .map((id) => ({
            id,
            fields:
                id == keyboardSection
                    ? Object.values(settings).flatMap((section) => visible(section).filter(isKeyboard))
                    : groupsLast(
                          visible(settings[id])
                              .filter((field) => !isKeyboard(field))
                              .sort((a, b) => rank(a) - rank(b))
                      ),
        }))
        .filter(({ fields }) => fields.length > 0)
}

// The section's id on the page
const sectionElementId = (sectionId: string): string => `section-${sectionId}`

// Number of changed settings; a list counts as one, whatever was changed in it
const countChanges = (sections: Sections): number =>
    Object.values(sections)
        .flatMap((section) => Object.values(section))
        .flatMap((field): SettingsField[] => (field.type == "group" ? field.value : [field]))
        .filter(({ hasmodified }) => hasmodified).length

// A group with a heading has no end that can be seen: a single setting after it would look like a part of it
const groupsLast = <Field extends SettingsField>(fields: Field[]): Field[] => {
    const hasHeading = ({ type, label }: Field) => type == "list" || (type == "group" && Boolean(label))
    return [...fields.filter((field) => !hasHeading(field)), ...fields.filter(hasHeading)]
}

export { countChanges, groupsLast, sectionElementId, sectionTitle, shownSections }
