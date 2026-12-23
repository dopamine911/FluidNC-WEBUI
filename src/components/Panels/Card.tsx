/*
 Card.tsx - dashboard card (#49)

 One header for every dashboard panel and extension panel: icon, title, the panel's own controls (menu,
 refresh…), collapse chevron, fullscreen and close.

 Collapsed state: per panel id in localStorage (useStoredState, key "panelCollapsed_<id>"), so it is kept
 per browser and no click writes to the controller's flash. While collapsed the body stays mounted but
 hidden (terminal output, inputs and timers keep their state). Fullscreen on a collapsed card expands it
 first, so the body, the panel's controls and an extension's frame all show.
*/
import type { ComponentChildren, FunctionalComponent } from "preact"
import { ChevronDown, ChevronUp } from "preact-feather"
import { useUiContextFn } from "../../contexts"
import { useStoredState } from "../Helpers"
import { T } from "../Translations"
import { FullScreenButton, CloseButton, ContainerHelper } from "../Controls"
import { panelClass, panelHeaderClass, panelTitleClass, panelControlsClass } from "./classes"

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
    // element the fullscreen button enlarges; the card itself unless the content lives elsewhere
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
    fullScreenId = id,
    class: extraClass = "",
    expandedClass = "",
    hideHeader = false,
    containerHelper = true,
    onCollapse,
    children,
}) => {
    const [collapsed, setCollapsed] = useStoredState<boolean>(collapsedKey(id), false)
    const setCollapsedState = (next: boolean) => {
        setCollapsed(next)
        onCollapse?.(next)
    }
    const toggle = () => {
        useUiContextFn.haptic()
        setCollapsedState(!collapsed)
    }
    const showBody = !collapsed || hideHeader
    return (
        // panel-dashboard: ExtraContent observes .panel-dashboard sizes to place extension frames
        // self-start: a collapsed card in the dashboard grid takes its header's height, not the row's
        <div class={`${panelClass} panel-dashboard ${extraClass} ${showBody ? expandedClass : "self-start"}`} id={id}>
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
                            <button
                                type="button"
                                class="btn btn-xs btn-ghost btn-square m-1"
                                aria-label={T(collapsed ? "S234" : "S233")}
                                aria-expanded={!collapsed}
                                onClick={toggle}>
                                {collapsed ? (
                                    <ChevronDown style={{ width: "0.8rem", height: "0.8rem" }} />
                                ) : (
                                    <ChevronUp style={{ width: "0.8rem", height: "0.8rem" }} />
                                )}
                            </button>
                            <FullScreenButton
                                elementId={fullScreenId}
                                onclick={() => {
                                    if (collapsed) setCollapsedState(false)
                                }}
                            />
                            <CloseButton elementId={id} hideOnFullScreen={true} />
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
