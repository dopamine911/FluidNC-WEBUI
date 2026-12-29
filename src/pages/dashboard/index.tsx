/*
 dashboard.js - ESP3D WebUI navigation page file

 Copyright (c) 2020 Luc Lebosse. All rights reserved.

 This code is free software; you can redistribute it and/or
 modify it under the terms of the GNU Lesser General Public
 License as published by the Free Software Foundation; either
 version 2.1 of the License, or (at your option) any later version.

 This code is distributed in the hope that it will be useful,
 but WITHOUT ANY WARRANTY; without even the implied warranty of
 MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the GNU
 Lesser General Public License for more details.

 You should have received a copy of the GNU Lesser General Public
 License along with This code; if not, write to the Free Software
 Foundation, Inc., 51 Franklin St, Fifth Floor, Boston, MA  02110-1301  USA
*/
/*
 Dashboard page: the cards in columns (layout.ts), the menu to open and close them, and the layout editor (#50).
*/
import type { FunctionalComponent, JSX } from "preact"
import { useEffect, useState, useRef } from "preact/hooks"
import { useUiContext, useUiContextFn, useSettingsContext, useToastsContext } from "../../contexts"
import type { Panel } from "../../contexts"
import { useSavePreferences } from "../../hooks"
import { T } from "../../components/Translations"
import { ExitFullScreenIcon, KeyboardIcon, LayoutIcon } from "../../components/Icons"
import { iconsFeather } from "../../components/Images"
import { defaultPanelsList, iconsTarget } from "../../targets"
import { DashboardActionsContext, takeCardForStart } from "../../components/Panels/dashboardActions"
import { ExtraPanelElement } from "../../components/Panels/ExtraPanel"
import { exportPreferencesSection } from "../../tabs/interface/exportHelper"
import { CardList } from "./CardList"
import { LayoutEditor } from "./LayoutEditor"
import { useShowShortcuts } from "../../components/Shortcuts"
import type { CardName } from "./LayoutEditor"
import { columnCount, defaultLayout, openColumns, resolveLayout } from "./layout"
import type { Layout, SavedLayouts } from "./layout"

// Number of columns the open cards were last chosen for. Like the open cards it outlives this page: the window
// can change while another page is shown
let openedForCount: number | undefined
// A layout that is being edited: another page may be opened by a single key
let keptDraft: Layout | "default" | undefined

const headerIconSize = "1rem" as any

// Number of columns that fit the dashboard, which is narrower than the window next to the sidebar
const useColumnCount = (isMobileView: boolean) => {
    const element = useRef<HTMLDivElement | null>(null)
    const [count, setCount] = useState(() =>
        columnCount(document.getElementById("main")?.clientWidth ?? window.innerWidth)
    )
    useEffect(() => {
        if (!element.current) return
        const observer = new ResizeObserver(([entry]) => entry && setCount(columnCount(entry.contentRect.width)))
        observer.observe(element.current)
        return () => observer.disconnect()
    }, [])
    return { element, count: isMobileView ? 1 : count }
}

const Dashboard: FunctionalComponent = (): JSX.Element => {
    console.log("Dashboard")
    const iconsList: Record<string, any> = { ...iconsTarget, ...iconsFeather }
    const { panels, uisettings } = useUiContext()
    const showShortcuts = useShowShortcuts()
    const { toasts } = useToastsContext()
    const { interfaceSettings } = useSettingsContext()
    const savePreferences = useSavePreferences()
    const { element, count } = useColumnCount(uisettings.getValue("mobileview"))
    // while editing; "default": the saved layout is dropped on Save
    const [draft, setDraftState] = useState(keptDraft)
    const setDraft = (next: Layout | "default" | undefined): void => {
        keptDraft = next
        setDraftState(next)
    }
    const [isSaving, setIsSaving] = useState(false)
    const [chosenFullCard, setChosenFullCard] = useState<string | undefined>()
    // closed meanwhile with the panels list: all cards again, not an empty page
    const fullCard = panels.visibles.some(({ id }) => id == chosenFullCard) ? chosenFullCard : undefined
    useEffect(() => {
        if (!fullCard) setChosenFullCard(undefined)
    }, [fullCard])

    // the cards that are switched on in the settings, in the order of the old "panelsorder" setting
    const order: string[] = uisettings.getValue("panelsorder").map(({ value }: any) => value[0].value)
    const position = ({ settingid }: any): number => (order.includes(settingid) ? order.indexOf(settingid) : Infinity)
    const cards = panels.list
        .filter((panel: any) => uisettings.getValue(panel.show))
        .sort((a, b) => (position(a) == position(b) ? 0 : position(a) - position(b)))
    const ids = cards.map(({ id }) => id)
    const closedOnStart = cards.filter((panel: any) => !uisettings.getValue(panel.onstart)).map(({ id }) => id)
    const savedLayouts: SavedLayouts = interfaceSettings.current.custom?.dashboard ?? {}
    const layout = resolveLayout(savedLayouts[count], ids, closedOnStart, count)
    const places = [...layout.columns.flat(), ...layout.hidden]
    const placeOf = (id: string): number => places.indexOf(id)
    const edited = draft == "default" ? defaultLayout(ids, closedOnStart, count) : draft

    const editLayout = (): void => {
        setChosenFullCard(undefined)
        setDraft(layout)
    }

    const openCardsOf = ({ hidden }: Layout): void => panels.setVisibles(cards.filter(({ id }) => !hidden.includes(id)))

    const saveLayout = (): void => {
        if (!draft || !edited) return
        const dashboard = { ...savedLayouts }
        if (draft == "default") delete dashboard[count]
        else dashboard[count] = draft
        const custom = { ...interfaceSettings.current.custom, dashboard }
        const { extensions } = interfaceSettings.current
        setIsSaving(true)
        savePreferences(
            // the settings as they were loaded: unsaved changes on the Settings page stay unsaved
            { settings: exportPreferencesSection(uisettings.current, false), custom, extensions },
            {
                onSuccess: () => {
                    interfaceSettings.current.custom = custom
                    openCardsOf(edited)
                    setIsSaving(false)
                    setDraft(undefined)
                },
                onFail: () => {
                    setIsSaving(false)
                    toasts.addToast({ content: T("S299"), type: "error" })
                },
            }
        )
    }

    // Another number of columns has another layout. Without a saved one the open cards stay as they are
    useEffect(() => {
        const last = openedForCount
        openedForCount = count
        // undefined: the first time, the cards are opened below
        if (last == undefined || last == count) return
        const isSaved = savedLayouts[count] || savedLayouts[last]
        setDraft(undefined)
        if (isSaved) openCardsOf(layout)
    }, [count])

    useEffect(() => {
        if (!panels.initDone && panels.list.length != 0) {
            const wanted = takeCardForStart()
            openCardsOf({ ...layout, hidden: layout.hidden.filter((id) => id != wanted) })
            panels.setInitDone(true)
        } else {
            //now remove if any visible that is not in list
            panels.visibles.forEach((element) => {
                if (!panels.list.find((panel) => panel.id == element.id)) panels.hide(element.id)
            })
        }
    })

    useEffect(() => {
        if (uisettings.getValue("showextracontents")) {
            const extraContents = uisettings.getValue("extracontents")
            const extraPanelsList = extraContents.reduce((acc: any[], curr: any) => {
                const item = curr.value.reduce((accumulator: any, current: any) => {
                    accumulator[current.name] = current.initial
                    return accumulator
                }, {})

                if (item.target == "panel") {
                    acc.push(ExtraPanelElement(item, curr.id))
                }
                return acc
            }, [])
            panels.set([...defaultPanelsList, ...extraPanelsList])
        } else {
            panels.set([...defaultPanelsList])
        }

        /* */
        //now remove if any visible that is not in list
        panels.visibles.forEach((element: any) => {
            if (!uisettings.getValue(element.show)) panels.hide(element.id)
        })
    }, [])

    // the cards of extensions have the name of an icon, the others the icon itself
    const iconOf = (icon: Panel["icon"]) => (typeof icon == "string" ? (iconsList[icon] ?? "") : icon)

    if (edited)
        return (
            <div id="dashboard" ref={element}>
                <LayoutEditor
                    layout={edited}
                    cards={Object.fromEntries(
                        cards.map(({ id, name, icon }): [string, CardName] => [
                            id,
                            { name: T(String(name)) ?? id, icon: iconOf(icon) },
                        ])
                    )}
                    isSaving={isSaving}
                    onChange={setDraft}
                    onReset={() => setDraft("default")}
                    onSave={saveLayout}
                    onCancel={() => setDraft(undefined)}
                />
            </div>
        )

    return (
        <div id="dashboard" ref={element} class={`flex flex-col ${fullCard ? "h-[calc(100%-0.5rem)]" : ""}`}>
            {fullCard && (
                <div class="shrink-0 px-2 sm:px-3 pt-2 sm:pt-3">
                    <button
                        type="button"
                        class="btn gap-2 mobile:h-11"
                        onClick={() => {
                            useUiContextFn.haptic()
                            setChosenFullCard(undefined)
                        }}>
                        <ExitFullScreenIcon size={headerIconSize} />
                        {T("S349")}
                    </button>
                </div>
            )}
            {/* on phones below the cards, where it does not push the position and the jog buttons down. relative: else
                the hidden heading is placed outside #main and the whole page can be scrolled away */}
            <div class="relative flex items-center gap-1 px-2 sm:px-3 pt-2 mobile:order-last mobile:pt-0 mobile:pb-2">
                <h1 class="flex-1 min-w-0 m-0 ps-1 truncate text-xl font-semibold mobile:sr-only">{T("S13")}</h1>
                <button
                    type="button"
                    class="btn btn-sm btn-ghost gap-2 mobile:hidden"
                    onClick={() => {
                        useUiContextFn.haptic()
                        showShortcuts()
                    }}>
                    <KeyboardIcon size={headerIconSize} />
                    <span class="hidden sm:inline">{T("S370")}</span>
                </button>
                <CardList
                    class="btn-sm btn-ghost mobile:btn-block mobile:h-11 mobile:bg-base-200 mobile:border-base-content/20"
                    // as they are on the page: column by column
                    cards={[...cards]
                        .sort((a, b) => placeOf(a.id) - placeOf(b.id))
                        .map(({ id, name, icon }) => ({
                            id,
                            name: T(String(name)) ?? id,
                            icon: iconOf(icon),
                        }))}
                    // it would stay hidden behind the one in full screen
                    onOpen={() => setChosenFullCard(undefined)}
                    onEditLayout={editLayout}
                    onShortcuts={showShortcuts}
                />
                <button
                    type="button"
                    class="btn btn-sm btn-ghost gap-2 mobile:hidden"
                    onClick={() => {
                        useUiContextFn.haptic()
                        editLayout()
                    }}>
                    <LayoutIcon size={headerIconSize} />
                    {T("S289")}
                </button>
            </div>
            <DashboardActionsContext.Provider value={{ fullCard, showOnly: setChosenFullCard, editLayout }}>
                <div class={`flex gap-3 p-2 sm:p-3 ${fullCard ? "flex-1 min-h-0" : ""}`}>
                    {openColumns(
                        layout,
                        panels.visibles.map(({ id }) => id)
                    ).map((column, i) => (
                        <div
                            key={i}
                            class={`${fullCard && !column.includes(fullCard) ? "hidden" : "flex"} flex-col flex-1 min-w-0 gap-3`}>
                            {column.map((id) => (
                                // The other cards are only hidden next to one in full screen: they keep their state, such
                                // as the terminal's lines. (The "contents" utility is excluded in tailwind.css)
                                <div key={id} class={fullCard && id != fullCard ? "hidden" : "[display:contents]"}>
                                    {panels.visibles.find((panel) => panel.id == id)?.content as any}
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </DashboardActionsContext.Provider>
        </div>
    )
}

export default Dashboard
