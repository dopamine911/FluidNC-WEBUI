/*
 layout.ts - which card is in which column of the dashboard (#50)

 There is one layout for each number of columns: 1 (phone), 2 and 3 (wide). They are kept in preferences.json
 ("custom.dashboard"). Without a saved one, the cards are dealt out over the columns in the order of the old
 "panelsorder" setting, which gives about the places they had in the former grid.
*/

interface Layout {
    // card ids, top to bottom
    columns: string[][]
    // cards that are not opened with the dashboard
    hidden: string[]
}
// by number of columns
type SavedLayouts = Partial<Record<string, Layout>>

// Always the first card of the first column: it shows what the machine does
const topCard = "statusPanel"

// On a phone the last cards of its one long column: they show text instead of controls, they are long, and each
// has a page of its own, one touch away
const lastCardsOnPhone = ["terminalPanel", "filesPanel"]

// width: of the dashboard itself, without the sidebar
const columnCount = (width: number): number => (width < 700 ? 1 : width < 1060 ? 2 : 3)

const withTopCard = (columns: string[][]): string[][] =>
    columns.some((column) => column.includes(topCard))
        ? columns.map((column, i) => {
              const others = column.filter((id) => id != topCard)
              return i == 0 ? [topCard, ...others] : others
          })
        : columns

const addToShortest = (columns: string[][], ids: string[]): string[][] => {
    const result = columns.map((column) => [...column])
    for (const id of ids) result.reduce((a, b) => (b.length < a.length ? b : a)).push(id)
    return result
}

// ids: all cards in their order
const defaultLayout = (ids: string[], hidden: string[], count: number): Layout => {
    const shown = ids.filter((id) => !hidden.includes(id))
    const last = count == 1 ? shown.filter((id) => lastCardsOnPhone.includes(id)) : []
    const ordered = [
        ...shown.filter((id) => id == topCard),
        ...shown.filter((id) => id != topCard && !last.includes(id)),
        ...last,
    ]
    return {
        columns: Array.from({ length: count }, (_, i) => ordered.filter((_id, index) => index % count == i)),
        hidden: ids.filter((id) => hidden.includes(id)),
    }
}

const isLayout = (saved: unknown): saved is Layout => {
    const { columns, hidden } = (saved ?? {}) as Partial<Layout>
    const isIdList = (list: unknown) => Array.isArray(list) && list.every((id) => typeof id == "string")
    return Array.isArray(columns) && columns.every(isIdList) && isIdList(hidden)
}

// The saved layout, made to fit the cards there are now: removed ones left out, new ones added, hidden if they
// are in the default's hidden list. An edited settings file can contain anything, so what is not a layout counts
// as none
const resolveLayout = (saved: unknown, ids: string[], hidden: string[], count: number): Layout => {
    if (!isLayout(saved)) return defaultLayout(ids, hidden, count)
    const seen = new Set<string>()
    const take = (list: string[]) => list.filter((id) => ids.includes(id) && !seen.has(id) && seen.add(id))
    const columns = Array.from({ length: count }, (_, i) => take(saved.columns[i] ?? []))
    const allHidden = [...take(saved.hidden), ...take(hidden)]
    return { columns: withTopCard(addToShortest(columns, take(ids))), hidden: allHidden }
}

// The columns with only the open cards. A hidden card that was opened from the list goes to the shortest column
const openColumns = ({ columns }: Layout, open: string[]): string[][] => {
    const placed = columns.map((column) => column.filter((id) => open.includes(id)))
    return withTopCard(
        addToShortest(
            placed,
            open.filter((id) => !placed.some((column) => column.includes(id)))
        )
    )
}

// Puts a card before position index of a column; also shows a hidden one
const moveCard = ({ columns, hidden }: Layout, id: string, column: number, index: number): Layout => {
    if (!columns[column]) return { columns, hidden }
    const from = columns[column].indexOf(id)
    const at = from >= 0 && from < index ? index - 1 : index
    const without = columns.map((ids) => ids.filter((other) => other != id))
    without[column]?.splice(Math.max(at, 0), 0, id)
    return { columns: withTopCard(without), hidden: hidden.filter((other) => other != id) }
}

const hideCard = ({ columns, hidden }: Layout, id: string): Layout => ({
    columns: columns.map((column) => column.filter((other) => other != id)),
    hidden: [...hidden.filter((other) => other != id), id],
})

const showCard = ({ columns, hidden }: Layout, id: string): Layout => ({
    columns: withTopCard(addToShortest(columns, [id])),
    hidden: hidden.filter((other) => other != id),
})

export { columnCount, defaultLayout, hideCard, moveCard, openColumns, resolveLayout, showCard, topCard }
export type { Layout, SavedLayouts }
