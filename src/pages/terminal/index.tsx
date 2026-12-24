/*
 Terminal page (#54): the dashboard's Terminal card over the whole page, with filter and search.
*/
import type { FunctionalComponent } from "preact"
import { useState } from "preact/hooks"
import { DeleteIcon, OptionsIcon, TerminalIcon } from "../../components/Icons"
import { useUiContextFn } from "../../contexts"
import { T } from "../../components/Translations"
import { TerminalView, useTerminalOptions } from "../../components/Panels/Terminal"

const TerminalPage: FunctionalComponent = () => {
    const options = useTerminalOptions()
    // on a phone they would take a third of the screen from the output
    const [showsTools, setShowsTools] = useState(false)
    const toolsClass = showsTools ? "" : "mobile:hidden"
    return (
        // as high as #main without its footer, so the output scrolls and not the page
        <div id="terminalPage" class="flex flex-col h-[calc(100%-0.5rem)] p-2">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 mx-2">
                <h1 class="flex items-center gap-2 m-0 text-lg font-semibold mobile:flex-1">
                    <TerminalIcon />
                    {T("S75")}
                </h1>
                <button
                    type="button"
                    class={`btn btn-square hidden mobile:inline-flex mobile:size-11 ${showsTools ? "btn-primary" : ""}`}
                    title={T("S339")}
                    aria-label={T("S339")}
                    aria-expanded={showsTools}
                    onClick={() => {
                        useUiContextFn.haptic()
                        setShowsTools(!showsTools)
                    }}>
                    <OptionsIcon size={"1rem" as any} />
                </button>
                <button
                    type="button"
                    class="btn btn-square hidden mobile:inline-flex mobile:size-11"
                    title={T("S79")}
                    aria-label={T("S79")}
                    onClick={options.clear}>
                    <DeleteIcon size={"1rem" as any} />
                </button>
                {options.toggles.map(({ label, checked, toggle }) => (
                    <label
                        key={label}
                        class={`flex items-center gap-2 text-sm cursor-pointer mobile:min-h-11 ${toolsClass}`}>
                        <input type="checkbox" class="checkbox checkbox-sm" checked={checked} onChange={toggle} />
                        {T(label)}
                    </label>
                ))}
                <button type="button" class="btn btn-sm mobile:hidden" onClick={options.clear}>
                    {T("S79")}
                </button>
            </div>
            <TerminalView options={options} page toolsClass={toolsClass} />
        </div>
    )
}

export default TerminalPage
