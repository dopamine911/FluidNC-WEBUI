/*
 useUploadFile.ts - writes one small file to the controller's flash, without a progress dialog
*/
import { espHttpURL, parseFilesList } from "../components/Helpers"
import { useSettingsContextFn } from "../contexts/SettingsContext"
import { useHttpQueue } from "./useHttpQueue"

interface UploadCallbacks {
    onSuccess: (answer: string) => void
    onFail: (error: string) => void
}

const useUploadFile = () => {
    const { createNewRequest } = useHttpQueue()

    // path: the folder, with a "/" at its end
    return (path: string, file: File, callbacks: UploadCallbacks): void => {
        const name = `${path}${file.name}`
        const formData = new FormData()
        formData.append("path", path)
        formData.append("creatPath", "true")
        // the size goes before the file: the controller checks it while it receives the file
        formData.append(`${name}S`, String(file.size))
        formData.append("myfiles", file, name)
        createNewRequest(
            espHttpURL(useSettingsContextFn.getValue("HostTarget")),
            { method: "POST", id: `upload-${file.name}`, body: formData },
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

export { useUploadFile }
