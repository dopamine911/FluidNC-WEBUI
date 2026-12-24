/*
 Card.tsx - dashboard card (#49)

 One header for every dashboard panel and extension panel: icon, title, the panel's own controls (refresh…), a menu
 with the panel's own actions, full screen and hide, and the collapse chevron.

 Collapsed state: per panel id in localStorage (useStoredState, key "panelCollapsed_<id>"), so it is kept
 per browser and no click writes to the controller's flash. While collapsed the body stays mounted but
 hidden (terminal output, inputs and timers keep their state). Fullscreen on a collapsed card expands it
 first, so the body, the panel's controls and an extension's frame all show.
*/
import type { ComponentChildren, FunctionalComponent } from "preact"
import { CollapseIcon, ExitFullScreenIcon, ExpandIcon, FullScreenIcon, HideIcon } from "../Icons"
import { elementsCache } from "../../areas/elementsCache"
import { useUiContext, useUiContextFn } from "../../contexts"
import { eventBus } from "../../hooks/eventBus"
import { useStoredState } from "../Helpers"
import { T } from "../Translations"
import { ContainerHelper } from "../Controls"
import { PopoverMenu } from "../Controls/PopoverMenu"
import type { PopoverMenuItem } from "../Controls/PopoverMenu"
import { useFullScreen } from "../Controls/useFullScreen"
import { panelClass, panelHeaderClass, panelTitleClass, panelControlsClass } from "./classes"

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
    // element that full screen enlarges; the card itself unless the content lives elsewhere
    fullScreenId?: string
    // extra classes for the card
    class?: string
    // classes for the card that apply only while expanded (e.g. a minimum height)
    expandedClass?: string
    // no header (the Files panel in fullscreen shows its own toolbar); the body is then always shown
    hideHeader?: boolean
    // modals and toasts of the card when it is fullscreen; extension panels have none
    containerHelper?: boolean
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
    fullScreenId = id,
    class: extraClass = "",
    expandedClass = "",
    hideHeader = false,
    containerHelper = true,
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
    const { isFullScreen, toggle: toggleFullScreen } = useFullScreen(fullScreenId)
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
    const cardMenu: PopoverMenuItem[] = [
        {
            label: T(isFullScreen ? "S349" : "S348"),
            icon: isFullScreen ? (
                <ExitFullScreenIcon size={headerIconSize} />
            ) : (
                <FullScreenIcon size={headerIconSize} />
            ),
            onClick: () => {
                if (collapsed) setCollapsedState(false)
                toggleFullScreen()
            },
        },
        ...(isFixed || isFullScreen
            ? []
            : [{ label: T("S350"), icon: <HideIcon size={headerIconSize} />, onClick: hide }]),
    ]
    return (
        // panel-dashboard: ExtraContent observes .panel-dashboard sizes to place extension frames
        <div class={`${panelClass} panel-dashboard ${extraClass} ${showBody ? expandedClass : ""}`} id={id}>
            {containerHelper && <ContainerHelper id={id} />}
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
