import { describe, expect, test } from "vite-plus/test"
import { defaultLayout, hideCard, moveCard, openColumns, resolveLayout, showCard } from "./layout"

const ids = ["terminal", "statusPanel", "jog", "probe", "files"]

test("the default deals the cards out in their order, Status first", () => {
    expect(defaultLayout(ids, ["probe"], 3)).toEqual({
        columns: [["statusPanel", "files"], ["terminal"], ["jog"]],
        hidden: ["probe"],
    })
    expect(defaultLayout(ids, [], 1).columns).toEqual([["statusPanel", "terminal", "jog", "probe", "files"]])
})

describe("the places without a saved layout", () => {
    const delivered = [
        "statusPanel",
        "terminalPanel",
        "jogPanel",
        "ProbePanel",
        "filesPanel",
        "laserPanel",
        "SpindlePanel",
        "OverridesPanel",
        "macrosPanel",
    ]

    test("on a phone the controls come before the terminal and the files, which have pages of their own", () => {
        const [column = []] = defaultLayout(delivered, [], 1).columns
        expect(column.slice(0, 3)).toEqual(["statusPanel", "jogPanel", "macrosPanel"])
        expect(column.slice(-2)).toEqual(["terminalPanel", "filesPanel"])
    })

    test("every card is somewhere once, whatever the number of columns, and those of extensions too", () => {
        for (const count of [1, 2, 3]) {
            const { columns, hidden } = defaultLayout([...delivered, "camera"], ["macrosPanel"], count)
            expect(columns).toHaveLength(count)
            expect([...columns.flat(), ...hidden].sort()).toEqual([...delivered, "camera"].sort())
            expect(columns[0]?.[0]).toBe("statusPanel")
        }
    })

    test("an order the user chose is kept", () => {
        const own = ["filesPanel", "statusPanel", "jogPanel"]
        expect(defaultLayout(own, [], 1).columns).toEqual([["statusPanel", "filesPanel", "jogPanel"]])
    })
})

describe("a saved layout", () => {
    const saved = { columns: [["jog"], ["terminal", "statusPanel"]], hidden: ["files"] }

    test("gets cards that are new since it was saved, and loses the ones that are gone", () => {
        expect(resolveLayout(saved, ["terminal", "statusPanel", "files", "camera"], [], 2)).toEqual({
            columns: [["statusPanel", "camera"], ["terminal"]],
            hidden: ["files"],
        })
    })

    test("opens a new card only if its setting says so, and keeps what was chosen for the others", () => {
        const { columns, hidden } = resolveLayout(saved, [...ids, "camera"], ["camera", "jog"], 2)
        expect(columns).toEqual([["statusPanel", "jog", "probe"], ["terminal"]])
        expect(hidden).toEqual(["files", "camera"])
    })

    test("never shows a card twice or loses one, whatever the file contains", () => {
        const odd = { columns: [["jog", "jog"], ["jog", "files"], ["probe"]], hidden: ["files", "terminal"] }
        const { columns, hidden } = resolveLayout(odd, ids, [], 2)
        expect([...columns.flat(), ...hidden].sort()).toEqual([...ids].sort())
        for (const broken of [undefined, null, 5, {}, { columns: "x", hidden: [] }, { columns: [[1]], hidden: [] }])
            expect(resolveLayout(broken, ids, [], 2)).toEqual(defaultLayout(ids, [], 2))
    })
})

test("closing a card leaves the others where they are, and a hidden card can be opened", () => {
    const layout = {
        columns: [
            ["statusPanel", "jog"],
            ["terminal", "files"],
        ],
        hidden: ["probe"],
    }
    expect(openColumns(layout, ["statusPanel", "terminal", "files"])).toEqual([["statusPanel"], ["terminal", "files"]])
    expect(openColumns(layout, ["probe", "statusPanel", "terminal", "files"])).toEqual([
        ["statusPanel", "probe"],
        ["terminal", "files"],
    ])
})

describe("moving a card", () => {
    const layout = { columns: [["statusPanel", "a", "b", "c"], ["d"]], hidden: ["e"] }

    test("within a column, up and down", () => {
        expect(moveCard(layout, "c", 0, 1).columns[0]).toEqual(["statusPanel", "c", "a", "b"])
        expect(moveCard(layout, "a", 0, 3).columns[0]).toEqual(["statusPanel", "b", "a", "c"])
        expect(moveCard(layout, "a", 0, 4).columns[0]).toEqual(["statusPanel", "b", "c", "a"])
    })

    test("to another column, and never above Status", () => {
        expect(moveCard(layout, "b", 1, 0).columns).toEqual([
            ["statusPanel", "a", "c"],
            ["b", "d"],
        ])
        expect(moveCard(layout, "d", 0, 0).columns).toEqual([["statusPanel", "d", "a", "b", "c"], []])
        expect(moveCard(layout, "statusPanel", 1, 0).columns).toEqual(layout.columns)
    })

    test("a column that does not exist changes nothing", () => {
        expect(moveCard(layout, "a", 2, 0)).toEqual(layout)
        expect(moveCard(layout, "a", -1, 0)).toEqual(layout)
    })

    test("hiding and showing", () => {
        const hidden = hideCard(layout, "a")
        expect(hidden).toEqual({ columns: [["statusPanel", "b", "c"], ["d"]], hidden: ["e", "a"] })
        expect(showCard(hidden, "a")).toEqual({
            columns: [
                ["statusPanel", "b", "c"],
                ["d", "a"],
            ],
            hidden: ["e"],
        })
    })
})
