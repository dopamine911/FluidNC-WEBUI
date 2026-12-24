/*
 Files page (#55): the dashboard's Files card over the whole page.
*/
import type { FunctionalComponent } from "preact"
import { FilesView } from "../../components/Panels/Files"
import { pageClass } from "../../components/Panels/classes"

const FilesPage: FunctionalComponent = () => (
    <div id="filesPage" class={pageClass}>
        <FilesView page />
    </div>
)

export default FilesPage
