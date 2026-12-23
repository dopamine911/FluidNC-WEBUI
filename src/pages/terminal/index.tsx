/*
 Terminal page (#54): the dashboard's Terminal card over the whole page, with filter and search.
*/
import type { FunctionalComponent } from "preact"
import { Terminal } from "preact-feather"
import { T } from "../../components/Translations"
import { TerminalView, useTerminalOptions } from "../../components/Panels/Terminal"

const TerminalPage: FunctionalComponent = () => {
    const options = useTerminalOptions()
    return (
        // as high as #main without its footer, so the output scrolls and not the page
        <div id="terminalPage" class="flex flex-col h-[calc(100%-0.5rem)] p-2">
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 mx-2">
                <h1 class="flex items-center gap-2 m-0 text-lg font-semibold">
                    <Terminal />
                    {T("S75")}
                </h1>
                {options.toggles.map(({ label, checked, toggle }) => (
                    <label key={label} class="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="checkbox" class="checkbox checkbox-sm" checked={checked} onChange={toggle} />
                        {T(label)}
                    </label>
                ))}
                <button type="button" class="btn btn-sm" onClick={options.clear}>
                    {T("S79")}
                </button>
            </div>
            <TerminalView options={options} page />
        </div>
    )
}

export default TerminalPage
