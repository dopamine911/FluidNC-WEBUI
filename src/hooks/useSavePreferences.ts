/*
 useSavePreferences.ts - writes preferences.json to the controller, for the Interface settings, the dashboard
 layout (#50) and the settings of extensions
*/
import { uiBase, uiURL } from "../components/Helpers"
import { useSettingsContextFn } from "../contexts/SettingsContext"
import { useHttpQueue } from "./useHttpQueue"
import { useUploadFile } from "./useUploadFile"

interface SaveCallbacks {
    onSuccess: (result: string) => void
    onFail: (error: string) => void
}

const useSavePreferences = () => {
    const { createNewRequest } = useHttpQueue()
    const uploadFile = useUploadFile()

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
        uploadFile(
            useSettingsContextFn.getValue("HostUploadPath"),
            new File([content], "preferences.json", { type: "application/json" }),
            callbacks
        )
    }
}

export { useSavePreferences }
