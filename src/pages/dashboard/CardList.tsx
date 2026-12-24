/*
 CardList.tsx - the button "Panels list" with a switch for each card, and the way to the layout editor and the keyboard
 shortcuts
*/
import type { ComponentChildren, FunctionalComponent, TargetedMouseEvent } from "preact"
import { useRef, useState } from "preact/hooks"
import { KeyboardIcon, LayoutIcon, ListIcon } from "../../components/Icons"
import { useUiContext, useUiContextFn } from "../../contexts"
import { T } from "../../components/Translations"
import { topCard } from "./layout"

interface CardListProps {
    cards: { id: string; name: string; icon: ComponentChildren }[]
    // a card was switched on
    onOpen: () => void
    onEditLayout: () => void
    onShortcuts: () => void
    class?: string
}

const iconSize = "1rem" as any
const listId = "cardList"
const linkClass = "btn btn-ghost btn-block justify-start gap-3 px-2"

const CardList: FunctionalComponent<CardListProps> = ({
    cards,
    onOpen,
    onEditLayout,
    onShortcuts,
    class: extraClass = "",
}) => {
    const { panels } = useUiContext()
    const [top, setTop] = useState(0)
    const list = useRef<HTMLDivElement>(null)
    const isShown = (id: string) => panels.visibles.some((panel) => panel.id == id)

    const leaveTo = (action: () => void) => () => {
        useUiContextFn.haptic()
        list.current?.hidePopover?.()
        action()
    }

    return (
        <>
            <button
                type="button"
                class={`btn gap-2 ${extraClass}`}
                // the browser opens and closes the list, also on Escape or a click elsewhere
                popovertarget={listId}
                onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
                    useUiContextFn.haptic()
                    setTop(e.currentTarget.getBoundingClientRect().bottom + 4)
                }}>
                <ListIcon size={iconSize} />
                {T("S187")}
            </button>
            <div
                ref={list}
                id={listId}
                popover="auto"
                role="region"
                aria-label={T("S351")}
                // on phones above the pages at the bottom, as wide as the screen
                class="hidden open:block m-0 p-0 inset-auto right-3 w-72 max-sm:inset-x-2 max-sm:w-auto max-sm:top-auto! max-sm:bottom-20 max-h-[80dvh] overflow-y-auto bg-base-100 text-base-content border border-base-content/20 rounded-box shadow-xl"
                style={{ top: `${top}px` }}>
                <div class="px-4 py-2 text-sm font-semibold bg-base-200">{T("S351")}</div>
                {cards.map(({ id, name, icon }) => (
                    <label
                        key={id}
                        class="flex items-center gap-3 px-4 min-h-11 cursor-pointer hover:bg-base-200 [&>svg]:shrink-0 [&>svg]:text-primary">
                        {icon}
                        <span class="flex-1 min-w-0 truncate">{name}</span>
                        <input
                            type="checkbox"
                            class="toggle toggle-sm toggle-primary"
                            checked={isShown(id)}
                            // it shows what the machine does; one that was hidden before can still be shown
                            disabled={id == topCard && isShown(id)}
                            onChange={() => {
                                useUiContextFn.haptic()
                                if (isShown(id)) panels.hide(id)
                                else {
                                    panels.show(id)
                                    onOpen()
                                }
                            }}
                        />
                    </label>
                ))}
                <div class="p-2 border-t border-base-300">
                    <button type="button" class={linkClass} onClick={leaveTo(onEditLayout)}>
                        <LayoutIcon size={iconSize} />
                        {T("S289")}
                    </button>
                    <button type="button" class={`${linkClass} max-sm:hidden`} onClick={leaveTo(onShortcuts)}>
                        <KeyboardIcon size={iconSize} />
                        {T("S352")}
                    </button>
                </div>
            </div>
        </>
    )
}

export { CardList }
