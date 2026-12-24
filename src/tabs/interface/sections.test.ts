import { expect, test } from "vite-plus/test"
import { countChanges, groupsLast, shownSections } from "./sections"

test("a group counts its settings, a list counts as one", () => {
    const sections = {
        general: { 0: { type: "boolean", hasmodified: true }, 1: { type: "text", hasmodified: false } },
        jog: {
            0: { type: "group", value: [{ hasmodified: true }, { hasmodified: true }, {}] },
            1: { type: "list", hasmodified: true, value: [{ value: [{ hasmodified: true }, { hasmodified: true }] }] },
        },
    }
    expect(countChanges(sections)).toBe(4)
    expect(countChanges({ general: {} })).toBe(0)
})

test("groups with a heading and lists come after the single settings, otherwise the order stays", () => {
    const fields = [
        { id: "show", type: "boolean" },
        { id: "keys", type: "group", label: "S216" },
        { id: "plain", type: "group" },
        { id: "macros", type: "list" },
        { id: "quickStop", type: "text" },
    ]
    expect(groupsLast(fields).map(({ id }) => id)).toEqual(["show", "plain", "quickStop", "keys", "macros"])
})

test("no setting gets lost on the way to the page, and hidden ones stay hidden", () => {
    const sections = shownSections<{ id: string; type?: string; label?: string; hide?: boolean }>({
        own: { 0: { id: "ownField" } },
        panels: { 0: { id: "panelsorder", hide: true } },
        jog: { 0: { id: "showjogpanel" }, 1: { id: "keymap", type: "list" } },
        general: {
            0: { id: "autoload" },
            1: { id: "shortcuts", type: "group", label: "S216" },
            2: { id: "emergencystop" },
            3: { id: "language" },
        },
    })
    expect(sections.map(({ id, fields }) => [id, fields.map((field) => field.id)])).toEqual([
        ["general", ["language", "emergencystop", "autoload"]],
        ["keyboard", ["keymap", "shortcuts"]],
        ["jog", ["showjogpanel"]],
        ["own", ["ownField"]],
    ])
})
