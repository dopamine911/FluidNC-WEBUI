/*
 Terminal page (#54): the dashboard's Terminal card over the whole page, with filter and search.
*/
import type { FunctionalComponent } from "preact"
import { useState } from "preact/hooks"
import { DeleteIcon, SearchIcon } from "../../components/Icons"
import { useUiContextFn } from "../../contexts"
import { T } from "../../components/Translations"
import { pageCardClass, pageClass } from "../../components/Panels/classes"
import { TerminalView, useTerminalOptions } from "../../components/Panels/Terminal"

const iconSize = "1rem" as any

const TerminalPage: FunctionalComponent = () => {
    const options = useTerminalOptions()
    // on a phone they would take a third of the screen from the output
    const [showsTools, setShowsTools] = useState(false)
    const toolsClass = showsTools ? "" : "mobile:hidden"
    return (
        <div id="terminalPage" class={pageClass}>
            <div class="flex shrink-0 items-center justify-between gap-2">
                <h1 class="m-0 ps-1 text-xl font-semibold">{T("S75")}</h1>
                <button
                    type="button"
                    class="btn gap-2 mobile:btn-square mobile:size-11"
                    title={T("S79")}
                    aria-label={T("S79")}
                    onClick={options.clear}>
                    <DeleteIcon size={iconSize} />
                    <span class="mobile:hidden">{T("S79")}</span>
                </button>
            </div>
            <section aria-label={T("S75")} class={pageCardClass}>
                <div class="flex flex-col shrink-0 gap-2 p-3 bg-base-200">
                    <div class={`flex flex-wrap gap-x-5 ${toolsClass}`}>
                        {options.toggles.map(({ label, checked, toggle }) => (
                            <label
                                key={label}
                                class="flex items-center gap-2 min-h-8 mobile:min-h-11 text-sm cursor-pointer">
                                <input
                                    type="checkbox"
                                    class="checkbox checkbox-sm"
                                    checked={checked}
                                    onChange={toggle}
                                />
                                {T(label)}
                            </label>
                        ))}
                    </div>
                    <button
                        type="button"
                        class="btn btn-block gap-2 hidden mobile:inline-flex mobile:h-11"
                        aria-expanded={showsTools}
                        onClick={() => {
                            useUiContextFn.haptic()
                            setShowsTools(!showsTools)
                        }}>
                        <SearchIcon size={iconSize} />
                        {T("S339")}
                    </button>
                </div>
                <TerminalView options={options} page toolsClass={toolsClass} />
            </section>
        </div>
    )
}

export default TerminalPage
