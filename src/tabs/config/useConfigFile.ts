/*
 useConfigFile.ts - reads and writes FluidNC's configuration file on the flash (#58)

 FluidNC deletes a file before it receives the new one, and without a configuration file the machine starts in
 an alarm. So the new content is first stored under another name and read back, and then renamed onto the
 configuration file, which LittleFS does in one step: at every moment there is a complete file.
*/
import { espHttpURL, parseFilesList, uiURL } from "../../components/Helpers"
import { useHttpQueue, useUploadFile } from "../../hooks"
import type { HttpRequestParams } from "../../hooks/useHttpQueue"

interface ConfigFile {
    name: string
    // as stored on the controller; null when there is no such file yet
    content: string | null
    hasBackup: boolean
}

const backupName = (name: string): string => `${name}.bak`

// Throws the translation code of what is wrong
const decodeText = async (content: Blob): Promise<string> => {
    try {
        return new TextDecoder("utf-8", { fatal: true }).decode(await content.arrayBuffer())
    } catch {
        throw new Error("S313")
    }
}

const useConfigFile = () => {
    const { createNewRequest } = useHttpQueue()
    const uploadFile = useUploadFile()

    const request = <Answer = string>(url: string, params: HttpRequestParams = {}): Promise<Answer> =>
        new Promise((resolve, reject) =>
            createNewRequest(
                url,
                { method: "GET", ...params },
                {
                    // an id that starts with "download" is answered with a Blob
                    onSuccess: (answer) => resolve(answer as Answer),
                    onFail: (error) => reject(new Error(error)),
                }
            )
        )

    const read = async (name: string): Promise<string> =>
        decodeText(
            await request<Blob>(espHttpURL(name), { id: "download-config", headers: { "Cache-Control": "no-cache" } })
        )

    // Stores a file and reads it back
    const store = async (name: string, content: string): Promise<void> => {
        await new Promise<void>((resolve, reject) =>
            uploadFile("/", new File([content], name, { type: "text/plain" }), {
                onSuccess: () => resolve(),
                onFail: (error) => reject(new Error(error)),
            })
        )
        if ((await read(name)) !== content) throw new Error("S312")
    }

    const fileNames = async (): Promise<string[]> =>
        parseFilesList(await request(espHttpURL("files", { path: "/" })), false).files.map((file) => file.name)

    const load = async (): Promise<ConfigFile> => {
        const answer = await request(uiURL("command", { plain: "$Config/Filename" }))
        const name = /^\$Config\/Filename=\/?(.*?)\s*$/im.exec(answer)?.[1]
        if (!name) throw new Error("S194")
        if (name.includes("/")) throw new Error("S314")
        const names = await fileNames()
        return {
            name,
            content: names.includes(name) ? await read(name) : null,
            hasBackup: names.includes(backupName(name)),
        }
    }

    const loadBackup = (name: string): Promise<string> => read(backupName(name))

    // file: as it was loaded
    const save = async (file: ConfigFile, content: string): Promise<ConfigFile> => {
        const { name } = file
        const current = (await fileNames()).includes(name) ? await read(name) : null
        if (current !== file.content) throw new Error("S311")
        const newName = `${name}.new`
        await store(newName, content)
        if (current !== null) await store(backupName(name), current)
        const { failed, status } = parseFilesList(
            await request(espHttpURL("files", { path: "/", action: "rename", filename: newName, newname: name })),
            false
        )
        if (failed) throw new Error(status)
        return { name, content, hasBackup: file.hasBackup || current !== null }
    }

    return { load, loadBackup, save }
}

export { backupName, decodeText, useConfigFile }
export type { ConfigFile }
