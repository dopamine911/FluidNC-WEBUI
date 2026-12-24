import { expect, test } from "vite-plus/test"
import { groupShortcuts, keysOf } from "./shortcutGroups"

test("a combination is split into its keys, also when the last one is a plus", () => {
    expect(keysOf("ArrowLeft")).toEqual(["←"])
    expect(keysOf("Control+s")).toEqual(["Ctrl", "S"])
    expect(keysOf("+")).toEqual(["+"])
    expect(keysOf("CONTROL++")).toEqual(["Ctrl", "+"])
    expect(keysOf("Delete")).toEqual(["Delete"])
})

const shortcut = (id: string, key = "x") => ({ id, name: id, key })

test("stopping comes first, macros and the rest last, and what has no key is left out", () => {
    const groups = groupShortcuts(
        [shortcut("macro1"), shortcut("btnHX"), shortcut("btn+X"), shortcut("btnEStop"), shortcut("macro2", "")],
        false
    )
    expect(groups.map(({ rows }) => rows.map(({ id }) => id))).toEqual([["btnEStop"], ["btn+X"], ["btnHX"], ["macro1"]])
})

test("the two directions of an axis share a line, unless one has no key or is a combination", () => {
    const rowsOf = (left: string, right: string) =>
        groupShortcuts([shortcut("btn+X", right), shortcut("btn-X", left)], false).flatMap(({ rows }) => rows)
    expect(rowsOf("ArrowLeft", "ArrowRight")).toEqual([{ id: "btn-X,btn+X", name: "S371", keys: ["←", "→"] }])
    expect(rowsOf("", "ArrowRight")).toEqual([{ id: "btn+X", name: "btn+X", keys: ["→"] }])
    expect(rowsOf("Control+a", "Control+b").map(({ keys }) => keys)).toEqual([
        ["Ctrl", "B"],
        ["Ctrl", "A"],
    ])
})

test("shortcuts for the rotary axis are listed only for a machine that has one", () => {
    const shortcuts = [shortcut("btn+axis"), shortcut("btnHaxis"), shortcut("btnaxisSel+")]
    expect(groupShortcuts(shortcuts, false)).toEqual([])
    expect(groupShortcuts(shortcuts, true).map(({ rows }) => rows.length)).toEqual([2, 1])
})

test("stopping, holding and resuming are together, Quick Stop first; the pages have a group of their own", () => {
    const shortcuts = ["btnStop", "btnEStop", "btnResume", "filesLink", "btnShortcuts", "btnHold", "btnEStopTyping"]
    const groups = groupShortcuts(
        shortcuts.map((id) => shortcut(id)),
        false
    )
    expect(groups.map(({ title, rows }) => [title, rows.map(({ id }) => id)])).toEqual([
        ["S355", ["btnEStop", "btnEStopTyping", "btnHold", "btnResume", "btnStop"]],
        ["S380", ["filesLink", "btnShortcuts"]],
    ])
})
