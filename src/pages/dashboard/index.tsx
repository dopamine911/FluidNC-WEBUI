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
 Dashboard page: the cards in columns (layout.ts), the menu to open and close them, the layout editor (#50) and
 the keyboard shortcuts.
*/
import type { FunctionalComponent, JSX } from "preact"
import { Fragment } from "preact"
import { useEffect, useState, useRef } from "preact/hooks"
import { useUiContext, useUiContextFn, useModalsContext, useSettingsContext, useToastsContext } from "../../contexts"
import { useSavePreferences } from "../../hooks"
import { T } from "../../components/Translations"
import { menuListClass, menuItemClass, menuDividerClass } from "../../components/Controls/menu"
import { CheckedIcon, LayoutIcon, ListIcon, QuestionIcon, UncheckedIcon } from "../../components/Icons"
import { iconsFeather } from "../../components/Images"
import { defaultPanelsList, iconsTarget } from "../../targets"
import { ExtraPanelElement } from "../../components/Panels/ExtraPanel"
import { showModal } from "../../components/Modal"
import { exportPreferencesSection } from "../../tabs/interface/exportHelper"
import { LayoutEditor } from "./LayoutEditor"
import type { CardName } from "./LayoutEditor"
import { columnCount, defaultLayout, openColumns, resolveLayout } from "./layout"
import type { Layout, SavedLayouts } from "./layout"

interface KeyTracker {
    keybListenerCounter: number
    keyState: number
    lastcall: Date
    lastkey: string
}

const keyTracker: KeyTracker = {
    keybListenerCounter: 0,
    keyState: 0,
    lastcall: new Date(),
    lastkey: "",
}

//Need to put outside of Dashboard object to be sure add/remove alsways use same address
const keyboardEventHandlerUp = (_e: KeyboardEvent): void => {
    keyTracker.keyState = 0
}

const keyboardEventHandlerDown = (e: KeyboardEvent): void => {
    // Bail if User is actively typing text.  We don't want to disrupt them entering gcode.
    if (
        document.activeElement &&
        document.activeElement.tagName == "INPUT" &&
        ((document.activeElement as HTMLInputElement).type == "text" ||
            (document.activeElement as HTMLInputElement).type == "number")
    ) {
        return
    }

    let keyval = ""
    if (e.ctrlKey) keyval += "Control+"
    if (e.altKey) keyval += "Alt+"
    if (e.shiftKey) keyval += "Shift+"
    if (e.metaKey) keyval += "Meta+"
    if (!(e.key == "Control" || e.key == "Alt" || e.key == "Shift" || e.key == "Meta")) keyval += e.key.toUpperCase()
    let cmdMatch: string | null = null
    const keysRefs: string[] = ["keymap", "macros"]
    keysRefs.forEach((list: string) => {
        const keyMapObj = useUiContextFn.getValue(list)
        if (keyMapObj) {
            keyMapObj.forEach((element: any) => {
                element.value.forEach((sub: any) => {
                    if (
                        sub.name == "key" &&
                        sub.value &&
                        sub.value.length > 0 &&
                        sub.value?.toUpperCase() == keyval?.toUpperCase() &&
                        document.getElementById(element.id)
                    ) {
                        cmdMatch = element.id
                    }
                })
            })
        }
    })

    //console.log("KeyMap override match, key = " + e.key + ", cmd= " + cmdMatch)

    if (cmdMatch) {
        e.preventDefault()
        const autorepeat = useUiContextFn.getValue("enableautorepeat")
        if (keyTracker.keyState == 1 && !autorepeat) {
            return
        }
        keyTracker.keyState = 1
        const delay = useUiContextFn.getValue("autorepeatdelay")
        if (delay && autorepeat && keyTracker.lastkey == keyval) {
            let t = new Date()
            if (t.getTime() - keyTracker.lastcall.getTime() < delay) {
                return
            }
            keyTracker.lastcall = new Date()
        }
        keyTracker.lastkey = keyval

        const element = document.getElementById(cmdMatch)
        // inert: behind an open dialog
        if (element && !element.closest("[inert]")) {
            element.click()
        }
    }
}
let intialisationDone = false
// Number of columns the open cards were last chosen for. Like the open cards it outlives this page: the window
// can change while another page is shown
let openedForCount: number | undefined

interface PanelMenuItemProps {
    id: string
    icon: JSX.Element | string
    name: string
}

const PanelMenuItem: FunctionalComponent<PanelMenuItemProps> = ({ id, icon, name }) => {
    const { panels } = useUiContext()
    const isvisible = panels.visibles.find((element) => element.id == id)
    const [isVisible, setVisible] = useState<boolean>(!!isvisible)
    useEffect(() => {
        setVisible(!!panels.visibles.find((element) => element.id == id))
    }, [panels.visibles])
    return (
        <li>
            <div
                class={menuItemClass}
                onClick={(_e: MouseEvent) => {
                    useUiContextFn.haptic()
                    if (isVisible) {
                        panels.hide(id)
                    } else {
                        panels.show(id)
                    }
                    setVisible(!isVisible)
                }}>
                <span class="flex items-center gap-2 min-w-0">
                    {icon}
                    <span class="truncate">{name}</span>
                </span>
                {isVisible && <span aria-hidden="true">✕</span>}
            </div>
        </li>
    )
}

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
    const { panels, uisettings, shortcuts } = useUiContext()
    const { modals } = useModalsContext()
    const { toasts } = useToastsContext()
    const { interfaceSettings } = useSettingsContext()
    const savePreferences = useSavePreferences()
    const menuPanelsList = useRef<HTMLUListElement>(null)
    const [isKeyboardEnabled, setIsKeyboardEnabled] = useState<boolean>(shortcuts.enabled)
    const { element, count } = useColumnCount(uisettings.getValue("mobileview"))
    // while editing; "default": the saved layout is dropped on Save
    const [draft, setDraft] = useState<Layout | "default" | undefined>()
    const [isSaving, setIsSaving] = useState(false)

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
    const edited = draft == "default" ? defaultLayout(ids, closedOnStart, count) : draft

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

    //Show keyboard mapped keys
    const showKeyboarHelp = (): void => {
        useUiContextFn.haptic()
        const keysRefs: string[] = ["keymap", "macros"]
        const helpKeyboardJog: JSX.Element[] = []
        keysRefs.forEach((list: string) => {
            const keyMapObj = useUiContextFn.getValue(list)

            if (keyMapObj) {
                keyMapObj.forEach((element: any) => {
                    const help: any = {}
                    element.value.forEach((sub: any) => {
                        if (sub.name == "key") {
                            help.key = sub.value
                        }
                        if (sub.name == "name") {
                            help.name = sub.value
                        }
                    })

                    if (document.getElementById(element.id))
                        helpKeyboardJog.push(
                            <tr key={element.id}>
                                <td> {T(help.name)}</td>
                                <td> [{T(help.key)}]</td>
                            </tr>
                        )
                })
            }
        })

        showModal({
            modals,
            id: "keyboardhelp",
            title: T("S216"),
            button1: {
                text: T("S24"),
            },
            icon: <QuestionIcon />,
            // tbody: daisyUI's row lines select "tbody tr"
            content: (
                <table class="table">
                    <tbody>{helpKeyboardJog}</tbody>
                </table>
            ),
        })
    }

    //Add keyboard listener
    const AddKeyboardListener = (): void => {
        if (keyTracker.keybListenerCounter == 0) {
            window.addEventListener("keydown", keyboardEventHandlerDown as EventListener, true)
            window.addEventListener("keyup", keyboardEventHandlerUp as EventListener, true)
            keyTracker.keybListenerCounter++
        }
    }

    //Remove keyboard listener
    const RemoveKeyboardListener = (): void => {
        if (keyTracker.keybListenerCounter != 0) {
            window.removeEventListener("keydown", keyboardEventHandlerDown as EventListener, true)
            window.removeEventListener("keyup", keyboardEventHandlerUp as EventListener, true)
            keyTracker.keybListenerCounter--
        }
    }

    useEffect(() => {
        if (!intialisationDone) {
            //console.log("Init")
            intialisationDone = true
            //console.log(uisettings.getValue("enableshortcuts"))
            setIsKeyboardEnabled(uisettings.getValue("enableshortcuts"))
            shortcuts.enable(uisettings.getValue("enableshortcuts"))
        } else {
            //console.log("Init Done")
        }
        return () => {
            //console.log("Unmount dashboard")
        }
    }, [])

    useEffect(() => {
        if (shortcuts.enabled) {
            AddKeyboardListener()
        }
        return () => {
            if (shortcuts.enabled) {
                RemoveKeyboardListener()
            }
        }
    }, [shortcuts.enabled])

    useEffect(() => {
        if (!panels.initDone && panels.list.length != 0) {
            openCardsOf(layout)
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

    const iconOf = (icon: unknown) => iconsList[String(icon)] ?? ""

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
        <div id="dashboard" ref={element} class="flex flex-col">
            {/* on phones below the cards, where it does not push the position and the jog buttons down. relative: else
                the hidden heading is placed outside #main and the whole page can be scrolled away */}
            <div class="relative flex items-center gap-1 px-2 sm:px-3 pt-2 mobile:order-last mobile:pt-0">
                <h1 class="flex-1 min-w-0 m-0 ps-1 truncate text-xl font-semibold mobile:sr-only">{T("S13")}</h1>
                <button
                    type="button"
                    class="btn btn-sm btn-ghost gap-2 mobile:h-11 mobile:flex-1"
                    onClick={() => {
                        useUiContextFn.haptic()
                        setDraft(layout)
                    }}>
                    <LayoutIcon size={headerIconSize} />
                    {T("S289")}
                </button>
                {panels.list.length > 0 && (
                    <div class="dropdown dropdown-end mobile:dropdown-top mobile:flex-1">
                        <span
                            class="btn btn-sm btn-ghost gap-2 mobile:h-11 mobile:w-full"
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                                useUiContextFn.haptic()
                            }}>
                            <ListIcon size={headerIconSize} />
                            {T("S187")}
                        </span>
                        {/* tabIndex: clicking an item keeps focus in the dropdown, so it stays open */}
                        <ul tabIndex={0} class={menuListClass} ref={menuPanelsList}>
                            <li>
                                <div
                                    class={menuItemClass}
                                    onClick={(_e: MouseEvent) => {
                                        useUiContextFn.haptic()
                                        let state = !shortcuts.enabled
                                        shortcuts.enable(state)
                                        setIsKeyboardEnabled(state)
                                        if (state) {
                                            AddKeyboardListener()
                                        } else {
                                            RemoveKeyboardListener()
                                        }
                                    }}>
                                    <span class="truncate">{T("S215")}</span>
                                    {isKeyboardEnabled ? <CheckedIcon size={13} /> : <UncheckedIcon size={13} />}
                                </div>
                            </li>
                            <li>
                                <div class={menuItemClass} onClick={showKeyboarHelp}>
                                    <span class="truncate">{T("S216")}</span>
                                    <QuestionIcon size={13} />
                                </div>
                            </li>
                            <li class={menuDividerClass}></li>
                            <li>
                                <div
                                    class={menuItemClass}
                                    onClick={(_e: MouseEvent) => {
                                        useUiContextFn.haptic()
                                        panels.setVisibles([])
                                    }}>
                                    <span class="truncate">{T("S117")}</span>
                                    <span aria-hidden="true">✕</span>
                                </div>
                            </li>
                            {cards.map((panel: any) => (
                                <PanelMenuItem
                                    key={panel.id}
                                    id={panel.id}
                                    icon={iconOf(panel.icon)}
                                    name={T(panel.name)}
                                />
                            ))}
                        </ul>
                    </div>
                )}
            </div>
            <div class="flex gap-3 p-2 sm:p-3">
                {openColumns(
                    layout,
                    panels.visibles.map(({ id }) => id)
                ).map((column, i) => (
                    <div key={i} class="flex flex-col flex-1 min-w-0 gap-2 sm:gap-3">
                        {column.map((id) => (
                            <Fragment key={id}>
                                {panels.visibles.find((panel) => panel.id == id)?.content as any}
                            </Fragment>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    )
}

export default Dashboard
