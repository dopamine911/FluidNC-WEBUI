/*
 The building blocks of the Settings tabs: title and actions on top, cards with one row per setting, and a bar for
 changes that are not saved.

 A row is also what Controls/Fields/FormGroup.tsx renders, so every Field looks the same. Fields hide their row
 through its id ("group-<id>") when they depend on another setting.
*/
import type { ComponentChildren, FunctionalComponent, TargetedMouseEvent } from "preact"
import { AlertCircle, Save } from "preact-feather"
import { useUiContextFn } from "../../contexts"
import { T } from "../Translations"
import { hintClass } from "../Controls/Fields/state"
import { panelHeaderClass, panelTitleClass, settingsListClass, settingsTabClass } from "../Panels/classes"

const iconSize = "1rem" as any
// wider text is hard to follow from the label on the left to the control on the right
const contentWidthClass = "w-full max-w-4xl"

interface SettingsButtonProps {
    label: string
    icon: ComponentChildren
    onClick: () => void
    // more than the label says
    tip?: string
    class?: string
    disabled?: boolean
}

// On phones the icon alone, so that the actions fit next to the title
const SettingsButton: FunctionalComponent<SettingsButtonProps> = ({
    label,
    icon,
    onClick,
    tip = label,
    class: extraClass = "",
    disabled,
}) => (
    <button
        type="button"
        class={`btn gap-2 mobile:btn-square mobile:size-11 ${extraClass}`}
        title={tip}
        aria-label={label}
        disabled={disabled}
        onClick={(e: TargetedMouseEvent<HTMLButtonElement>) => {
            useUiContextFn.haptic()
            e.currentTarget.blur()
            onClick()
        }}>
        {icon}
        <span class="mobile:hidden">{label}</span>
    </button>
)

interface SettingsLayoutProps {
    // of the scrolling list
    id: string
    // for screen readers: the page shows it in the tabs
    title: string
    actions?: ComponentChildren
    // under the list, always in view
    bar?: ComponentChildren
    // the content brings its own scrolling (the config.yaml editor)
    fixed?: boolean
    children: ComponentChildren
}

const SettingsLayout: FunctionalComponent<SettingsLayoutProps> = ({ id, title, actions, bar, fixed, children }) => (
    <div class={settingsTabClass}>
        {/* order: above the tabs, which come first on the page, when they are above the list */}
        <div
            class={`${contentWidthClass} flex shrink-0 flex-wrap items-center justify-end gap-2 min-h-10 @max-[939px]:-order-1`}>
            <h1 class="@min-[940px]:hidden flex-1 min-w-0 m-0 ps-1 truncate text-xl font-semibold">{T("S14")}</h1>
            <h2 class="sr-only">{title}</h2>
            {actions}
        </div>
        {/* relative: offsetTop of a section counts from here (TabBar's list of sections) */}
        <div
            id={id}
            class={`relative ${contentWidthClass} ${fixed ? "flex flex-col flex-1 min-h-60" : settingsListClass}`}>
            <div class={`flex flex-col gap-3 ${fixed ? "flex-1 min-h-0" : ""}`}>{children}</div>
        </div>
        {bar && <div class={`${contentWidthClass} shrink-0`}>{bar}</div>}
    </div>
)

interface SettingsCardProps {
    id?: string
    title: ComponentChildren
    icon?: ComponentChildren
    // right side of the header
    controls?: ComponentChildren
    class?: string
    children: ComponentChildren
}

const SettingsCard: FunctionalComponent<SettingsCardProps> = ({
    id,
    title,
    icon,
    controls,
    class: extraClass = "",
    children,
}) => (
    <section
        id={id}
        class={`card card-border border-base-content/10 bg-base-100 shrink-0 overflow-hidden select-none ${extraClass}`}>
        <div class={panelHeaderClass}>
            <h3 class={`${panelTitleClass} m-0 text-base`}>
                {icon}
                <span class="truncate">{title}</span>
            </h3>
            {controls}
        </div>
        {children}
    </section>
)

interface SettingsRowProps {
    // the row's own id
    id?: string
    // id of the control the label belongs to
    controlId?: string
    label: ComponentChildren
    help?: ComponentChildren
    // has-modification, has-error or has-success: the control and the hint colour by them (Controls/Fields/state.ts)
    state?: string
    hint?: ComponentChildren
    // of the control's place; a toggle or a button needs none
    controlClass?: string
    children?: ComponentChildren
}

const textControlClass = "w-44 sm:w-80"
const shortControlClass = "w-44 sm:w-60"

const SettingsRow: FunctionalComponent<SettingsRowProps> = ({
    id,
    controlId,
    label,
    help,
    state = "",
    hint,
    controlClass = "",
    children,
}) => (
    <div
        id={id}
        class={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 min-h-14 px-4 py-2 border-t border-base-300 ${state}`}>
        <div class="flex-1 min-w-28 wrap-anywhere">
            <label
                // text-base-content!: the state's own colour (tailwind.css) is not readable as text on light themes
                class="cursor-pointer text-base-content! in-[.has-modification]:font-semibold in-[.has-error]:font-semibold"
                htmlFor={controlId}>
                {label}
            </label>
            {help && <div class="text-sm opacity-80">{help}</div>}
            {hint && <div class={hintClass}>{hint}</div>}
        </div>
        <div class={`shrink-0 max-w-full [&_label]:text-base-content! ${controlClass}`}>{children}</div>
    </div>
)

interface SettingsBarProps {
    // 0: something changed that cannot be counted, such as an imported file
    count: number
    // there are wrong values: they cannot be saved
    hasErrors?: boolean
    disabled?: boolean
    // Undo can be possible while Save is not
    canUndo?: boolean
    // why Save is off although nothing is marked
    saveTip?: string
    onUndo: () => void
    onSave: () => void
}

const changesText = (count: number): string => {
    if (count == 0) return T("S340")
    return count == 1 ? T("S341") : T("S342").replace("$", String(count))
}

const SettingsBar: FunctionalComponent<SettingsBarProps> = ({
    count,
    hasErrors,
    disabled,
    canUndo = !disabled,
    saveTip = T("S62"),
    onUndo,
    onSave,
}) => (
    <div
        id="settingsBar"
        class="flex flex-wrap items-center gap-2 p-3 bg-base-200 border border-base-content/10 rounded-box">
        <span class="flex items-center gap-2 me-auto text-sm" role="status">
            {hasErrors ? (
                <button
                    type="button"
                    class="btn btn-sm btn-ghost gap-2 px-1 text-error"
                    onClick={() =>
                        document.querySelector("#settings .has-error")?.scrollIntoView({ block: "nearest" })
                    }>
                    <AlertCircle size={iconSize} />
                    {T("S344")}
                </button>
            ) : (
                <>
                    <span class="size-2 rounded-full bg-warning" />
                    {changesText(count)}
                </>
            )}
        </span>
        <button
            type="button"
            class="btn btn-ghost gap-2"
            disabled={!canUndo}
            onClick={() => {
                useUiContextFn.haptic()
                onUndo()
            }}>
            {T("S343")}
        </button>
        <button
            type="button"
            class="btn btn-primary gap-2"
            title={saveTip}
            disabled={disabled || hasErrors}
            onClick={() => {
                useUiContextFn.haptic()
                onSave()
            }}>
            <Save size={iconSize} />
            {T("S61")}
        </button>
    </div>
)

export {
    SettingsBar,
    SettingsButton,
    SettingsCard,
    SettingsLayout,
    SettingsRow,
    iconSize,
    shortControlClass,
    textControlClass,
}
