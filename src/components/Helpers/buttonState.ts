/*
 buttonState.ts - one look per button state, by meaning: the fill says what the button's subject is now

 selected = a choice (jog distance, drive), on = something runs (spindle, coolant), rest = off or at its normal
 value, changed = not at its normal value (an override), running = the file or move in progress, held = the machine
 waits here. An outlined button is an action; red is kept for stopping.

 The disabled: classes keep a state readable while the button is locked: during a job M3 is locked, and that is
 when it matters that the spindle is on. Text is base-content there: every theme has at least 4.5:1 on the tint.
 The class names are written out in full so Tailwind finds them.
*/
type ButtonState = "selected" | "on" | "rest" | "changed" | "running" | "held"

const buttonStateClass: Record<ButtonState, string> = {
    selected: "btn-primary",
    on: "btn-success disabled:bg-success/20! disabled:text-base-content! disabled:border-success!",
    rest: "bg-base-content/15 border-base-content/40",
    changed: "btn-warning",
    running: "btn-info disabled:bg-info/20! disabled:text-base-content! disabled:border-info!",
    held: "btn-warning disabled:bg-warning/20! disabled:text-base-content! disabled:border-warning!",
}

export { buttonStateClass }
export type { ButtonState }
