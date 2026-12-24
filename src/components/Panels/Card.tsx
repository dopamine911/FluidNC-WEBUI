/*
 Card.tsx - dashboard card (#49)

 One header for every dashboard panel and extension panel: icon, title, the panel's own controls (refresh…), a menu
 with the panel's own actions, full screen, hide and the layout editor, and the collapse chevron.

 Collapsed state: per panel id in localStorage (useStoredState, key "panelCollapsed_<id>"), so it is kept
 per browser and no click writes to the controller's flash. While collapsed the body stays mounted but
 hidden (terminal output, inputs and timers keep their state). Full screen on a collapsed card expands it
 first, so the body, the panel's controls and an extension's frame all show.
*/
import type { ComponentChildren, FunctionalComponent } from "preact"
import { CollapseIcon, ExitFullScreenIcon, ExpandIcon, FullScreenIcon, HideIcon, LayoutIcon } from "../Icons"
import { elementsCache } from "../../areas/elementsCache"
import { useUiContext, useUiContextFn } from "../../contexts"
import { eventBus } from "../../hooks/eventBus"
import { useStoredState } from "../Helpers"
import { T } from "../Translations"
import { PopoverMenu } from "../Controls/PopoverMenu"
import type { PopoverMenuItem } from "../Controls/PopoverMenu"
import { panelClass, panelHeaderClass, panelTitleClass, panelControlsClass } from "./classes"
import { useDashboardActions } from "./dashboardActions"

const headerIconSize = "1rem" as any

const collapsedKey = (id: string) => `panelCollapsed_${id}`

// For code outside the card that must know the state (ExtraContent positions extension frames over the body)
const isPanelCollapsed = (id: string): boolean => {
    try {
        return JSON.parse(localStorage.getItem(collapsedKey(id)) ?? "false") === true
    } catch {
        return false
    }
}

interface PanelCardProps {
    id: string
    icon: ComponentChildren
    title: ComponentChildren
    // the panel's own header buttons, left of the collapse chevron; hidden while collapsed
    controls?: ComponentChildren
    // the panel's own actions, in the header's menu
    menu?: PopoverMenuItem[]
    // closed until it is opened for the first time
    startsCollapsed?: boolean
    // the card cannot be hidden
    isFixed?: boolean
    // in full screen the card takes the height that is left: its content scrolls or fits any size
    fillsFullScreen?: boolean
    // extra classes for the card
    class?: string
    // classes for the card that apply only while expanded (e.g. a minimum height)
    expandedClass?: string
    // no header; the body is then always shown
    hideHeader?: boolean
    onCollapse?: (collapsed: boolean) => void
    children: ComponentChildren
}

const PanelCard: FunctionalComponent<PanelCardProps> = ({
    id,
    icon,
    title,
    controls,
    menu = [],
    startsCollapsed = false,
    isFixed = false,
    fillsFullScreen = false,
    class: extraClass = "",
    expandedClass = "",
    hideHeader = false,
    onCollapse,
    children,
}) => {
    const [collapsed, setCollapsed] = useStoredState<boolean>(collapsedKey(id), startsCollapsed)
    const setCollapsedState = (next: boolean) => {
        setCollapsed(next)
        onCollapse?.(next)
    }
    const toggle = () => {
        useUiContextFn.haptic()
        setCollapsedState(!collapsed)
    }
    const showBody = !collapsed || hideHeader
    const dashboard = useDashboardActions()
    const isFullScreen = dashboard?.fullCard == id
    const { panels } = useUiContext()
    const hide = () => {
        panels.hide(id)
        // an extension's frame is not inside the card (ExtraContent)
        eventBus.emit("updateState", {
            id: elementsCache.isExtraContent(id) ? elementsCache.getIdFromRoot(id) : id,
            isVisible: false,
            from: "cardMenu",
        })
    }
    // every card has these buttons: a screen reader has to say whose they are
    const labelOf = (key: string) => (typeof title == "string" ? `${title}: ${T(key)}` : T(key))
    const cardMenu: PopoverMenuItem[] = []
    if (dashboard)
        cardMenu.push(
            isFullScreen
                ? {
                      label: T("S349"),
                      icon: <ExitFullScreenIcon size={headerIconSize} />,
                      onClick: () => dashboard.showOnly(undefined),
                  }
                : {
                      label: T("S348"),
                      icon: <FullScreenIcon size={headerIconSize} />,
                      onClick: () => {
                          if (collapsed) setCollapsedState(false)
                          dashboard.showOnly(id)
                      },
                  }
        )
    if (!isFixed && !isFullScreen)
        cardMenu.push({ label: T("S350"), icon: <HideIcon size={headerIconSize} />, onClick: hide })
    if (dashboard && !isFullScreen)
        cardMenu.push({
            label: T("S289"),
            icon: <LayoutIcon size={headerIconSize} />,
            onClick: dashboard.editLayout,
        })
    // shrink-0: a card that keeps its height is scrolled with the page, not inside
    const fullScreenClass = !isFullScreen
        ? ""
        : fillsFullScreen
          ? "fills-full-screen flex-1 max-h-none! min-h-60!"
          : "shrink-0 max-h-none!"
    return (
        // panel-dashboard: ExtraContent observes .panel-dashboard sizes to place extension frames
        <div
            class={`${panelClass} panel-dashboard ${extraClass} ${showBody ? expandedClass : ""} ${fullScreenClass}`}
            id={id}>
            {!hideHeader && (
                <div class={panelHeaderClass}>
                    <span class={panelTitleClass}>
                        {icon}
                        <strong class="truncate">{title}</strong>
                    </span>
                    <span class={panelControlsClass}>
                        <span class="h-full flex items-center">
                            {!collapsed && controls}
                            <PopoverMenu label={labelOf("S347")} groups={[collapsed ? [] : menu, cardMenu]} />
                            <button
                                type="button"
                                class="btn btn-sm btn-ghost btn-square"
                                aria-label={labelOf(collapsed ? "S234" : "S233")}
                                aria-expanded={!collapsed}
                                onClick={toggle}>
                                {collapsed ? (
                                    <ExpandIcon size={headerIconSize} />
                                ) : (
                                    <CollapseIcon size={headerIconSize} />
                                )}
                            </button>
                        </span>
                    </span>
                </div>
            )}
            {/* display:contents: the body's children lay out in the card exactly as before. (The "contents"
                utility is excluded in tailwind.css, so it is written out.) */}
            <div class={showBody ? "[display:contents]" : "hidden"}>{children}</div>
        </div>
    )
}

export { PanelCard, isPanelCollapsed }
