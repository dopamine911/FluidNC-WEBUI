/*
 Shortcuts - the keyboard shortcuts, on every page

 A shortcut clicks a button or a link by its id, so one that is disabled, behind a dialog or not on the page also turns
 its shortcut off. The keys are in the "keymap" and "macros" settings.
*/
import type { FunctionalComponent } from "preact"
import { useEffect } from "preact/hooks"
import { useModalsContext, useUiContext, useUiContextFn } from "../../contexts"
import { useTargetContextFn } from "../../targets"
import { T } from "../Translations"
import { isBoundTo, keyAction, quickStopWhileTypingId } from "./keyPress"
import type { FocusedControl, KeyBinding } from "./keyPress"
import { readShortcuts } from "./readShortcuts"
import { ShortcutsWindow } from "./ShortcutsWindow"

const windowId = "keyboardhelp"
// the field in the settings that takes the next key (Controls/Fields/Input.tsx)
const recordsKeysAttribute = "data-records-keys"
// inputs that take no text
const inputTypesWithoutText = ["button", "checkbox", "color", "file", "image", "radio", "reset", "submit"]

const focusedControl = (): FocusedControl => {
    const element = document.activeElement
    if (element?.hasAttribute(recordsKeysAttribute)) return "recording"
    // a list, or while it is open the entry that has the focus; a slider moves with the arrows
    if (element?.closest("select, input[type=range]")) return "choosing"
    if (element instanceof HTMLInputElement) return inputTypesWithoutText.includes(element.type) ? "other" : "typing"
    const isText =
        element instanceof HTMLTextAreaElement || (element instanceof HTMLElement && element.isContentEditable)
    return isText ? "typing" : "other"
}

// Two shortcuts for one button
const buttonOf = ({ id }: KeyBinding): HTMLElement | null =>
    document.getElementById(id == quickStopWhileTypingId ? "btnEStop" : id)

let lastPressAt = 0
// Firefox presses the focused button when the space bar is released, whatever happened when it went down
// By the key itself (e.code): another one can be released first
const takenKeys = new Set<string>()

const onKeyDown = (e: KeyboardEvent): void => {
    if (e.isComposing) return
    // a macro is more specific than the keymap: the last one counts
    const shortcut = readShortcuts()
        .filter((binding) => isBoundTo(binding, e) && buttonOf(binding))
        .at(-1)
    const button = shortcut && buttonOf(shortcut)
    if (!shortcut || !button) return
    const action = keyAction(shortcut.id, e, {
        focused: focusedControl(),
        button: button.closest("[inert]") ? "blocked" : button.matches(":disabled") ? "disabled" : "ready",
        isMachineBusy: useTargetContextFn.isBusy(),
    })
    if (action == "ignore") return
    e.preventDefault()
    takenKeys.add(e.code)
    if (action == "swallow") return
    if (e.repeat) {
        if (!useUiContextFn.getValue("enableautorepeat")) return
        if (Date.now() - lastPressAt < Number(useUiContextFn.getValue("autorepeatdelay"))) return
    }
    lastPressAt = Date.now()
    button.click()
}

const onKeyUp = (e: KeyboardEvent): void => {
    if (takenKeys.delete(e.code)) e.preventDefault()
}

// the release of a key goes to the window that has the focus by then
const onBlur = (): void => takenKeys.clear()

const useShowShortcuts = (): (() => void) => {
    const { shortcuts } = useUiContext()
    const { modals } = useModalsContext()
    return () => {
        if (modals.getModalIndex(windowId) != -1) return
        const close = () => modals.removeModal(modals.getModalIndex(windowId))
        modals.addModal({
            id: windowId,
            title: T("S352"),
            isWide: true,
            content: <ShortcutsWindow isEnabled={shortcuts.enabled} onToggle={shortcuts.enable} />,
            footer: (
                <div class="flex justify-between gap-2 w-full">
                    <a class="btn btn-ghost no-underline text-base-content" href="#/settings/interface" onClick={close}>
                        {T("S354")}
                    </a>
                    <button
                        type="button"
                        class="btn"
                        onClick={() => {
                            useUiContextFn.haptic()
                            close()
                        }}>
                        {T("S24")}
                    </button>
                </div>
            ),
        })
    }
}

// Outlives the page, which is built again after a lost connection: that must not turn the keys on again
let appliedSetting: boolean | undefined

const Shortcuts: FunctionalComponent = () => {
    const { shortcuts, uisettings } = useUiContext()
    const showShortcuts = useShowShortcuts()
    const isEnabledInSettings = Boolean(uisettings.getValue("enableshortcuts"))

    // the switch in the window changes it until the page reloads or the setting changes
    useEffect(() => {
        if (appliedSetting == isEnabledInSettings) return
        appliedSetting = isEnabledInSettings
        shortcuts.enable(isEnabledInSettings)
    }, [isEnabledInSettings])

    useEffect(() => {
        if (!shortcuts.enabled) return
        // capture: before the controls of the page
        window.addEventListener("keydown", onKeyDown, true)
        window.addEventListener("keyup", onKeyUp, true)
        window.addEventListener("blur", onBlur)
        return () => {
            window.removeEventListener("keydown", onKeyDown, true)
            window.removeEventListener("keyup", onKeyUp, true)
            window.removeEventListener("blur", onBlur)
        }
    }, [shortcuts.enabled])

    // for the shortcut only; the dashboard has a button that is seen
    return <div class="hidden" id="btnShortcuts" onClick={showShortcuts} />
}

export { Shortcuts, useShowShortcuts }
