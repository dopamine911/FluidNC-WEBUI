/*
 ShortcutsWindow.tsx - what the keyboard shortcuts are, and the switch that turns them on
*/
import type { ComponentChildren, FunctionalComponent } from "preact"
import { useState } from "preact/hooks"
import { HomeIcon, JogIcon, ListIcon, MacrosIcon, QuickStopIcon } from "../Icons"
import { rotaryAxesOf } from "../Panels/axisCommands"
import { T } from "../Translations"
import { useUiContextFn } from "../../contexts"
import { useTargetContext } from "../../targets"
import { readShortcuts } from "./readShortcuts"
import { groupShortcuts } from "./shortcutGroups"

const iconSize = "1.125rem" as any
// by the title of the group
const groupIcons: Record<string, ComponentChildren> = {
    S355: <QuickStopIcon size={iconSize} />,
    S66: <JogIcon size={iconSize} />,
    S356: <HomeIcon size={iconSize} />,
    S380: <ListIcon size={iconSize} />,
    S357: <MacrosIcon size={iconSize} />,
}

interface ShortcutsWindowProps {
    isEnabled: boolean
    onToggle: (isEnabled: boolean) => void
}

const ShortcutsWindow: FunctionalComponent<ShortcutsWindowProps> = ({ isEnabled, onToggle }) => {
    // a dialog keeps the content it was opened with
    const [isOn, setIsOn] = useState(isEnabled)
    const { positions } = useTargetContext()
    return (
        <>
            <label class="flex items-center gap-3 p-3 mb-4 bg-base-200 rounded-box cursor-pointer">
                <input
                    type="checkbox"
                    class="toggle toggle-primary shrink-0"
                    checked={isOn}
                    onChange={() => {
                        useUiContextFn.haptic()
                        setIsOn(!isOn)
                        onToggle(!isOn)
                    }}
                />
                <span>
                    <span class="font-semibold">{T("S215")}</span>
                    <span class="block text-sm">{T("S353")}</span>
                </span>
            </label>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
                {groupShortcuts(readShortcuts(), rotaryAxesOf(positions).length > 0).map(({ title, rows }) => (
                    <section key={title} class="min-w-0">
                        <h3 class="flex items-center gap-2 m-0 mb-1 text-base font-semibold [&>svg]:text-primary">
                            {groupIcons[title]}
                            {T(title)}
                        </h3>
                        <dl class="m-0 text-sm">
                            {rows.map(({ id, name, keys }) => (
                                <div
                                    key={id}
                                    class="flex items-center justify-between gap-3 py-1.5 border-b border-base-300">
                                    <dt class="min-w-0 wrap-anywhere">{T(name)}</dt>
                                    <dd class="flex shrink-0 gap-1 m-0">
                                        {keys.map((part) => (
                                            <kbd key={part} class="kbd kbd-sm">
                                                {part}
                                            </kbd>
                                        ))}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                ))}
            </div>
        </>
    )
}

export { ShortcutsWindow }
