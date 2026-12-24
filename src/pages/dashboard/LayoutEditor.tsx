/*
 LayoutEditor.tsx - "Edit layout" on the dashboard (#50): every card as a small tile that can be dragged, moved
 with the arrows (touch screens have no drag and drop) and shown or hidden. The cards themselves are not on the
 page meanwhile, so nothing can be sent to the machine by accident; the top bar stays.
*/
import type { ComponentChildren, FunctionalComponent } from "preact"
import { useState } from "preact/hooks"
import {
    DefaultsIcon,
    DragIcon,
    MoveCardDownIcon,
    MoveCardLeftIcon,
    MoveCardRightIcon,
    MoveCardUpIcon,
    SaveIcon,
} from "../../components/Icons"
import { useUiContextFn } from "../../contexts"
import { T } from "../../components/Translations"
import { useMachineLocks } from "../../components/Panels/axisCommands"
import { hideCard, moveCard, showCard, topCard } from "./layout"
import type { Layout } from "./layout"

interface CardName {
    name: string
    icon: ComponentChildren
}

interface LayoutEditorProps {
    layout: Layout
    cards: Record<string, CardName>
    isSaving: boolean
    onChange: (layout: Layout) => void
    onReset: () => void
    onSave: () => void
    onCancel: () => void
}

const iconSize = "1rem" as any

const LayoutEditor: FunctionalComponent<LayoutEditorProps> = ({
    layout,
    cards,
    isSaving,
    onChange,
    onReset,
    onSave,
    onCancel,
}) => {
    const [dragged, setDragged] = useState<string | undefined>()
    // the controller takes no files while it moves
    const { busy } = useMachineLocks()
    const { columns, hidden } = layout

    const click = (action: () => void) => () => {
        useUiContextFn.haptic()
        action()
    }
    const drop = (e: DragEvent, column: number, index: number): void => {
        e.preventDefault()
        // the column under the tile must not take it as well
        e.stopPropagation()
        if (dragged) onChange(moveCard(layout, dragged, column, index))
        setDragged(undefined)
    }
    const allowDrop = (e: DragEvent): void => {
        if (dragged) e.preventDefault()
    }

    const title = (id: string, isShown: boolean) => (
        <label class="flex flex-1 min-w-0 items-center gap-2 min-h-8 cursor-pointer [&>svg]:shrink-0 [&>svg]:text-primary">
            <input
                type="checkbox"
                class="checkbox checkbox-sm"
                aria-label={`${T("S63")}: ${cards[id]?.name}`}
                checked={isShown}
                // it shows what the machine does; one that was hidden before can still be shown
                disabled={id == topCard && isShown}
                onChange={click(() => onChange(isShown ? hideCard(layout, id) : showCard(layout, id)))}
            />
            {cards[id]?.icon}
            <span class="truncate font-semibold">{cards[id]?.name}</span>
        </label>
    )

    const tile = (id: string, column: number, index: number) => {
        const isFixed = id == topCard
        const first = columns[column]?.[0] == topCard ? 1 : 0
        const last = (columns[column]?.length ?? 0) - 1
        const moves = [
            { label: "S292", icon: <MoveCardUpIcon size={iconSize} />, to: [column, index - 1], off: index <= first },
            { label: "S293", icon: <MoveCardDownIcon size={iconSize} />, to: [column, index + 2], off: index == last },
            { label: "S294", icon: <MoveCardLeftIcon size={iconSize} />, to: [column - 1, index], off: column == 0 },
            {
                label: "S295",
                icon: <MoveCardRightIcon size={iconSize} />,
                to: [column + 1, index],
                off: column == columns.length - 1,
            },
        ].slice(0, columns.length > 1 ? 4 : 2)
        return (
            <li
                key={id}
                data-card={id}
                draggable={!isFixed}
                class={`flex flex-wrap items-center gap-2 p-2 bg-base-100 border border-base-content/15 rounded-box ${isFixed ? "" : "cursor-grab"} ${dragged == id ? "opacity-40" : ""}`}
                onDragStart={(e) => {
                    // Firefox starts no drag without data
                    e.dataTransfer?.setData("text/plain", id)
                    setDragged(id)
                }}
                onDragEnd={() => setDragged(undefined)}
                onDragOver={allowDrop}
                onDrop={(e) => drop(e, column, index)}>
                {!isFixed && <DragIcon class="shrink-0 opacity-50" size={iconSize} aria-hidden="true" />}
                {title(id, true)}
                {isFixed ? (
                    <span class="text-sm opacity-70">{T("S296")}</span>
                ) : (
                    <span class="flex gap-1">
                        {moves.map(({ label, icon, to: [toColumn = 0, toIndex = 0], off }) => (
                            <button
                                key={label}
                                type="button"
                                class="btn btn-sm btn-square"
                                title={T(label)}
                                aria-label={`${T(label)}: ${cards[id]?.name}`}
                                disabled={off}
                                onClick={click(() => onChange(moveCard(layout, id, toColumn, toIndex)))}>
                                {icon}
                            </button>
                        ))}
                    </span>
                )}
            </li>
        )
    }

    return (
        <div id="layoutEditor" class="p-2 sm:p-3">
            <div class="flex flex-wrap items-center gap-3 p-3 mb-3 bg-base-100 border border-primary rounded-box">
                <div class="flex-1 min-w-52">
                    <h1 class="m-0 text-xl font-semibold">{T("S289")}</h1>
                    <div class="text-sm">
                        {T("S290")} {columns.length}
                    </div>
                    {busy && <div class="text-sm text-error">{T("S297")}</div>}
                </div>
                <button type="button" class="btn" onClick={click(onReset)}>
                    <DefaultsIcon size={iconSize} />
                    {T("S291")}
                </button>
                <button type="button" class="btn" onClick={click(onCancel)}>
                    {T("S28")}
                </button>
                <button type="button" class="btn btn-primary" disabled={busy || isSaving} onClick={click(onSave)}>
                    <SaveIcon size={iconSize} />
                    {T("S61")}
                </button>
            </div>
            <div class="flex gap-3">
                {columns.map((column, i) => (
                    <section
                        key={i}
                        class="flex flex-col flex-1 min-w-0 min-h-40 gap-2 p-2 bg-base-200 border border-dashed border-base-content/30 rounded-box"
                        onDragOver={allowDrop}
                        onDrop={(e) => drop(e, i, column.length)}>
                        <h2 class="m-0 px-1 text-sm font-semibold">
                            {T("S377")} {i + 1}
                        </h2>
                        <ul class="flex flex-col gap-2 list-none m-0 p-0">
                            {column.map((id, index) => tile(id, i, index))}
                        </ul>
                    </section>
                ))}
            </div>
            <section class="p-3 mt-3 bg-base-200 rounded-box">
                <h2 class="m-0 text-sm font-semibold">{T("S298")}</h2>
                {hidden.length == 0 && <p class="m-0 mt-2 text-sm">{T("S378")}</p>}
                <ul class="flex flex-wrap gap-2 list-none mx-0 mt-2 mb-0 p-0">
                    {hidden.map((id) => (
                        <li
                            key={id}
                            data-card={id}
                            class="flex p-2 pe-4 bg-base-100 border border-base-content/15 rounded-box">
                            {title(id, false)}
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    )
}

export { LayoutEditor }
export type { CardName }
