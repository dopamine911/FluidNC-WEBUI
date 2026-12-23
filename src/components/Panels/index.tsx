import type { ComponentChildren, TargetedMouseEvent } from "preact"
import { MoreVertical } from "preact-feather"
import { useUiContextFn } from "../../contexts"
import { T } from "../Translations"
import { menuListClass, menuItemClass, menuDividerClass } from "../Controls/menu"

interface MenuItem {
    divider?: boolean
    label?: ComponentChildren
    icon?: ComponentChildren
    onClick?: (e: TargetedMouseEvent<HTMLElement>) => void
    displayToggle?: () => ComponentChildren
    disabled?: boolean
}

const Menu = ({ items }: { items: MenuItem[] }) => {
    return (
        <div
            class="dropdown dropdown-end"
            onClick={(_e) => {
                useUiContextFn.haptic()
            }}>
            <span class="btn btn-sm btn-ghost btn-square" tabIndex={0} aria-label={T("S226")}>
                <MoreVertical style={{ width: "1rem", height: "1rem" }} />
            </span>
            {/* tabIndex: clicking an item keeps focus in the dropdown, so it stays open (as spectre's did on hover) */}
            <ul tabIndex={0} class={menuListClass}>
                {items &&
                    items.map((item, i) => {
                        if (item.divider) {
                            return <li class={menuDividerClass} key={i}></li>
                        }
                        return (
                            <li key={i}>
                                <div
                                    class={menuItemClass}
                                    onClick={item.disabled ? undefined : item.onClick}
                                    style={item.disabled ? { opacity: 0.5, cursor: "not-allowed" } : undefined}>
                                    <span class="truncate">{item.label}</span>
                                    {item.displayToggle ? item.displayToggle() : item.icon}
                                </div>
                            </li>
                        )
                    })}
            </ul>
        </div>
    )
}

export default { Menu }
export { Menu }
