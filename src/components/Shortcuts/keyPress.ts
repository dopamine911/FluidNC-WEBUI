/*
 keyPress.ts - what a pressed key does: which shortcut it belongs to, and whether that one may run now
*/

// The parts of a KeyboardEvent that are needed here
interface PressedKey {
    key: string
    ctrlKey: boolean
    altKey: boolean
    shiftKey: boolean
    metaKey: boolean
    // held down: the browser sends the key again and again
    repeat: boolean
}

interface KeyBinding {
    id: string
    key: string
}

// The kind of control that has the focus. typing: every key belongs to it. choosing: a drop-down list or a slider, where
// letters and arrows choose the value. recording: the field in the settings that takes the next key as a shortcut
type FocusedControl = "typing" | "choosing" | "recording" | "other"

interface Situation {
    focused: FocusedControl
    // of the button of the shortcut. blocked: behind an open dialog
    button: "ready" | "disabled" | "blocked"
    isMachineBusy: boolean
}

// ignore: the browser and the page handle the key. swallow: nobody does
type KeyAction = "press" | "swallow" | "ignore"

const modifierKeys = ["Control", "Alt", "Shift", "Meta"]
const spaceName = "SPACE"

const quickStopWhileTypingId = "btnEStopTyping"
// They work also while a drop-down list or a slider has the focus
const stoppingIds = ["btnEStop", quickStopWhileTypingId, "btnStop", "btnHold"]
// Once for each press, also with "Auto repeat"
const singlePressIds = [
    quickStopWhileTypingId,
    "btnHold",
    "btnResume",
    "dashboardLink",
    "filesLink",
    "terminalLink",
    "settingsLink",
    "btnShortcuts",
]

// "Control+Shift+SPACE", as the settings store it. Ends with "+" while only modifiers are pressed
const combinationOf = ({ key, ctrlKey, altKey, shiftKey, metaKey }: Omit<PressedKey, "repeat">): string => {
    const modifiers = [ctrlKey && "Control+", altKey && "Alt+", shiftKey && "Shift+", metaKey && "Meta+"]
    const name = modifierKeys.includes(key) ? "" : key == " " ? spaceName : key.toUpperCase()
    return modifiers.filter(Boolean).join("") + name
}

// Settings saved before have " " for the space bar, and the default keys are not in capitals
const normalizeCombination = (combination: string): string => combination.toUpperCase().replace(/ $/, spaceName)

const isSameCombination = (one: string, other: string): boolean =>
    normalizeCombination(one) == normalizeCombination(other)

// Shift is part of how "?" or "+" is typed, and on which key depends on the keyboard: also found without it
const isSymbol = (key: string): boolean => key.length == 1 && key != " " && key.toUpperCase() == key.toLowerCase()

const isBoundTo = (binding: KeyBinding, pressed: PressedKey): boolean => {
    if (!binding.key) return false
    if (isSameCombination(binding.key, combinationOf(pressed))) return true
    // not { ...pressed }: the fields of a KeyboardEvent are getters of its class, and a copy has none of them
    const { key, ctrlKey, altKey, shiftKey, metaKey } = pressed
    const withoutShift = combinationOf({ key, ctrlKey, altKey, metaKey, shiftKey: false })
    return shiftKey && isSymbol(key) && isSameCombination(binding.key, withoutShift)
}

// With Ctrl, Alt or the Windows key it is no text; the user can choose another key, also a plain letter
const isTextKey = ({ key, ctrlKey, altKey, metaKey }: PressedKey): boolean =>
    key.length == 1 && !ctrlKey && !altKey && !metaKey

const keyAction = (id: string, pressed: PressedKey, situation: Situation): KeyAction => {
    const { focused, button, isMachineBusy } = situation
    if (focused == "recording" || button == "blocked") return "ignore"
    if (focused == "typing" && (id != quickStopWhileTypingId || isTextKey(pressed))) return "ignore"
    if (focused == "choosing" && !stoppingIds.includes(id)) return "ignore"
    if (pressed.repeat && singlePressIds.includes(id)) return "swallow"
    if (button == "ready") return "press"
    // Space and Enter also press the button that has the focus. On a machine that moves or holds they must not: a
    // second tap on Space for Hold would press whatever has the focus, maybe Resume
    const isActivationKey = [" ", "Enter"].includes(pressed.key)
    return isActivationKey && !isMachineBusy ? "ignore" : "swallow"
}

export { combinationOf, isBoundTo, isSameCombination, keyAction, quickStopWhileTypingId }
export type { FocusedControl, KeyBinding, PressedKey, Situation }
