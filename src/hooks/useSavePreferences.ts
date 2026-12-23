/*
 useSavePreferences.ts - writes preferences.json to the controller, for the Interface settings, the dashboard
 layout (#50) and the settings of extensions
*/
import { espHttpURL, parseFilesList, uiBase, uiURL } from "../components/Helpers"
import { useSettingsContextFn } from "../contexts/SettingsContext"
import { useHttpQueue } from "./useHttpQueue"

interface SaveCallbacks {
    onSuccess: (result: string) => void
    onFail: (error: string) => void
}

const useSavePreferences = () => {
    const { createNewRequest } = useHttpQueue()

    // preferences: the whole content of the file
    return (preferences: object, callbacks: SaveCallbacks): void => {
        const content = JSON.stringify(preferences, null, " ")
        if (uiBase) {
            // Into this WebUI's own /ui/<name>/ directory
            createNewRequest(
                uiURL("preferences.json"),
                {
                    method: "PUT",
                    id: "preferences",
                    body: content,
                    headers: { "Content-Type": "application/json" },
                },
                callbacks
            )
            return
        }
        const path = useSettingsContextFn.getValue("HostUploadPath")
        const name = `${path}preferences.json`
        const formData = new FormData()
        formData.append("path", path)
        formData.append("creatPath", "true")
        // the size goes before the file: the controller checks it while it receives the file
        const file = new File([content], name, { type: "application/json" })
        formData.append(`${name}S`, String(file.size))
        formData.append("myfiles", file, name)
        createNewRequest(
            espHttpURL(useSettingsContextFn.getValue("HostTarget")),
            { method: "POST", id: "preferences", body: formData },
            {
                onFail: callbacks.onFail,
                // the controller answers "200 OK" to a failed upload too; the reason is in the text
                onSuccess: (answer) => {
                    const { failed, status } = parseFilesList(answer, false)
                    if (failed) callbacks.onFail(status)
                    else callbacks.onSuccess(answer)
                },
            }
        )
    }
}

export { useSavePreferences }
