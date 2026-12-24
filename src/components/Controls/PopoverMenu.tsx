/*
 PopoverMenu.tsx - a "..." button that opens a list of actions

 A popover, so the list is above everything and not cut off by a card or a scrolling list; the browser closes it on
 Escape or a click elsewhere.
*/
import type { ComponentChildren, FunctionalComponent, TargetedMouseEvent } from "preact"
import { useEffect, useRef, useState } from "preact/hooks"
import { MoreVertical } from "preact-feather"
import { useUiContextFn } from "../../contexts"
import { menuDividerClass, menuItemClass } from "./menu"

interface PopoverMenuItem {
    label: string
    icon?: ComponentChildren
    onClick: () => void
    // a switch: the menu stays open
    checked?: boolean
    disabled?: boolean
}

interface PopoverMenuProps {
    // name of the button
    label: string
    // groups are divided by a line
    groups: PopoverMenuItem[][]
    class?: string
}

const menuWidth = 224
const margin = 4

const PopoverMenu: FunctionalComponent<PopoverMenuProps> = ({ label, groups, class: extraClass = "" }) => {
    const [place, setPlace] = useState<{ left: number; top: number } | undefined>()
    const list = useRef<HTMLUListElement>(null)

    useEffect(() => {
        const element = list.current
        if (!place || !element) return
        element.showPopover?.()
        // moved up if it does not fit under the button; its height is known only now
        const { bottom, height } = element.getBoundingClientRect()
        if (bottom > window.innerHeight)
            element.style.top = `${Math.max(margin, window.innerHeight - height - margin)}px`
        element.querySelector<HTMLElement>("button:enabled")?.focus()
    }, [place])

    const open = (e: TargetedMouseEvent<HTMLButtonElement>) => {
        useUiContextFn.haptic()
        const { right, bottom } = e.currentTarget.getBoundingClientRect()
        setPlace({ left: Math.max(margin, right - menuWidth), top: bottom })
    }

    return (
        <>
            <button
                type="button"
                class={`btn btn-sm btn-ghost btn-square ${extraClass}`}
                title={label}
                aria-label={label}
                aria-haspopup="menu"
                onClick={open}>
                <MoreVertical size={"1rem" as any} />
            </button>
            {place && (
                <ul
                    ref={list}
                    popover="auto"
                    class="inset-auto m-0 p-1 list-none max-h-[90dvh] overflow-y-auto bg-base-100 text-base-content border border-base-content/20 rounded-box shadow-xl"
                    style={{ left: `${place.left}px`, top: `${place.top}px`, width: `${menuWidth}px` }}
                    onToggle={(e) => {
                        if (e.newState == "closed") setPlace(undefined)
                    }}>
                    {groups
                        .filter((items) => items.length > 0)
                        .map((items, index) => [
                            index > 0 && <li key={`divider-${index}`} class={menuDividerClass} />,
                            ...items.map(({ label: itemLabel, icon, onClick, checked, disabled }) => (
                                <li key={itemLabel}>
                                    <button
                                        type="button"
                                        class={`${menuItemClass} w-full text-left disabled:opacity-50 disabled:cursor-not-allowed`}
                                        disabled={disabled}
                                        aria-pressed={checked}
                                        onClick={() => {
                                            useUiContextFn.haptic()
                                            if (checked == undefined) list.current?.hidePopover?.()
                                            onClick()
                                        }}>
                                        <span class="truncate">{itemLabel}</span>
                                        {checked == undefined ? (
                                            icon
                                        ) : (
                                            // shows the state; the button around it takes the click
                                            <span
                                                class={`checkbox checkbox-xs pointer-events-none ${checked ? "checkbox-primary bg-primary" : ""}`}
                                            />
                                        )}
                                    </button>
                                </li>
                            )),
                        ])}
                </ul>
            )}
        </>
    )
}

export { PopoverMenu }
export type { PopoverMenuItem }
