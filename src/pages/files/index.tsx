/*
 Files page (#55): the dashboard's Files card over the whole page.
*/
import type { FunctionalComponent } from "preact"
import { FilesIcon } from "../../components/Icons"
import { T } from "../../components/Translations"
import { FilesView } from "../../components/Panels/Files"

const FilesPage: FunctionalComponent = () => (
    // as high as #main without its footer, so the list scrolls and not the page
    <div id="filesPage" class="flex flex-col h-[calc(100%-0.5rem)] p-2">
        <h1 class="flex items-center gap-2 mx-2 my-0 text-lg font-semibold">
            <FilesIcon />
            {T("S65")}
        </h1>
        <FilesView />
    </div>
)

export default FilesPage
