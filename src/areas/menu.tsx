/*
 menu.tsx - app shell (#46): daisyUI drawer with the sidebar, and the top bar above the page

 Large screen (>= 961px, Tailwind "lg" here) and "Force mobile view" off: the sidebar is docked; its
 width (labels or icons only) is kept per browser in localStorage ("sidebarWide").
 Otherwise the sidebar opens over the page from the top bar's menu button and closes when a page is
 picked or the backdrop is clicked.

 Ids used elsewhere: "menu" (top bar) and "sidebar" are disabled with #main by disableUI
 (Helpers/components.tsx); #main is the page's scroll container (ExtraContent listens to its scroll).
*/
import type { ComponentChildren, FunctionalComponent } from "preact"
import { useEffect, useState } from "preact/hooks"
import { TopBar, Sidebar } from "../components/Navbar"
import { AlarmBanner, JobStrip, WaitBanner } from "../targets"
import { useUiContext } from "../contexts"
import { useStoredState } from "../components/Helpers"
import { T } from "../components/Translations"

const largeScreen = "(width >= 961px)"

const Menu: FunctionalComponent<{ children: ComponentChildren }> = ({ children }) => {
    const { uisettings } = useUiContext()
    const [isLarge, setIsLarge] = useState(() => window.matchMedia(largeScreen).matches)
    const [wide, setWide] = useStoredState<boolean>("sidebarWide", true)
    const [overlayOpen, setOverlayOpen] = useState(false)
    const docked = isLarge && !uisettings.getValue("mobileview")

    useEffect(() => {
        const query = window.matchMedia(largeScreen)
        const onChange = () => setIsLarge(query.matches)
        query.addEventListener("change", onChange)
        return () => query.removeEventListener("change", onChange)
    }, [])

    // Escape closes the sidebar opened over the page (daisyUI's drawer has no key handling)
    useEffect(() => {
        if (!overlayOpen) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key == "Escape") setOverlayOpen(false)
        }
        document.addEventListener("keydown", onKey)
        return () => document.removeEventListener("keydown", onKey)
    }, [overlayOpen])

    // docked: checked = wide (labels shown); not docked: checked = sidebar open over the page
    const open = docked ? wide : overlayOpen
    const setOpen = (value: boolean) => (docked ? setWide(value) : setOverlayOpen(value))

    return (
        <div class={`drawer flex-1 min-h-0 ${docked ? "drawer-open" : ""}`}>
            <input
                id="app-drawer"
                type="checkbox"
                class="drawer-toggle"
                checked={open}
                onChange={(e) => setOpen(e.currentTarget.checked)}
            />
            <div class="drawer-content flex flex-col min-h-0 h-full">
                <div id="menu" class="sticky top-0 z-[10000] shrink-0">
                    <TopBar onMenu={() => setOpen(!open)} />
                    <JobStrip />
                    <AlarmBanner />
                    <WaitBanner />
                </div>
                {children}
            </div>
            <div class="drawer-side z-[10000] is-drawer-close:overflow-visible">
                <label for="app-drawer" aria-label={T("S232")} class="drawer-overlay" />
                <Sidebar
                    docked={docked}
                    onNavigate={() => !docked && setOverlayOpen(false)}
                    onToggleWidth={() => setWide(!wide)}
                />
            </div>
        </div>
    )
}

export { Menu }
