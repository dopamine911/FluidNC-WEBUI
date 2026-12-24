/*
 menu.tsx - app shell (#46): daisyUI drawer with the sidebar, and the top bar above the page

 Large screen (>= 961px, Tailwind "lg" here): the sidebar is docked; its width (labels or icons only) is kept per
 browser in localStorage ("sidebarWide").
 A phone on its side: docked too, icons only. A bar at the bottom would take the height it has too little of.
 Otherwise, and with "Force mobile view": the pages are in the bar at the bottom, in reach of a thumb (#59). The
 sidebar opens over the page from its Menu button, for the extra pages and what the top bar has no room for, and
 closes when a page is picked or the backdrop is clicked.

 Ids used elsewhere: "menu" (top bar), "sidebar" and "dock" are disabled with #main by disableUI
 (Helpers/components.tsx); #main is the page's scroll container (ExtraContent listens to its scroll).
*/
import type { ComponentChildren, FunctionalComponent } from "preact"
import { useEffect, useState } from "preact/hooks"
import { TopBar, Sidebar, Dock } from "../components/Navbar"
import { AlarmBanner, JobStrip, WaitBanner } from "../targets"
import { useUiContext } from "../contexts"
import { useStoredState } from "../components/Helpers"
import { T } from "../components/Translations"

const largeScreen = "(width >= 961px)"
const phoneOnItsSide = "(height <= 500px) and (481px <= width < 961px)"

const useMediaQuery = (text: string): boolean => {
    const [matches, setMatches] = useState(() => window.matchMedia(text).matches)
    useEffect(() => {
        const query = window.matchMedia(text)
        const onChange = () => setMatches(query.matches)
        query.addEventListener("change", onChange)
        return () => query.removeEventListener("change", onChange)
    }, [text])
    return matches
}

const Menu: FunctionalComponent<{ children: ComponentChildren }> = ({ children }) => {
    const { uisettings } = useUiContext()
    const isLarge = useMediaQuery(largeScreen)
    const isOnItsSide = useMediaQuery(phoneOnItsSide)
    const [wide, setWide] = useStoredState<boolean>("sidebarWide", true)
    const [overlayOpen, setOverlayOpen] = useState(false)
    const docked = (isLarge || isOnItsSide) && !uisettings.getValue("mobileview")
    const toggleWidth = docked && isLarge ? () => setWide(!wide) : undefined

    // Escape closes the sidebar opened over the page (daisyUI's drawer has no key handling)
    useEffect(() => {
        if (!overlayOpen) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key == "Escape") setOverlayOpen(false)
        }
        document.addEventListener("keydown", onKey)
        return () => document.removeEventListener("keydown", onKey)
    }, [overlayOpen])

    // a phone turned on its side: else the sidebar would lie over the page, and Quick Stop, when it is turned back
    useEffect(() => {
        if (docked) setOverlayOpen(false)
    }, [docked])

    // docked: checked = wide (labels shown); not docked: checked = sidebar open over the page
    const open = docked ? wide && isLarge : overlayOpen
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
                    <TopBar onMenu={toggleWidth} />
                    <JobStrip />
                    <AlarmBanner />
                    <WaitBanner />
                </div>
                {children}
                {!docked && <Dock isMenuOpen={overlayOpen} onMenu={() => setOverlayOpen(true)} />}
            </div>
            <div class="drawer-side z-[10000] is-drawer-close:overflow-visible">
                <label for="app-drawer" aria-label={T("S232")} class="drawer-overlay" />
                <Sidebar onNavigate={() => !docked && setOverlayOpen(false)} onToggleWidth={toggleWidth} />
            </div>
        </div>
    )
}

export { Menu }
