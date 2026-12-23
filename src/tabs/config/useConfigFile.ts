/*
 useConfigFile.ts - reads and writes FluidNC's configuration file on the flash (#58)

 FluidNC deletes a file before it receives the new one, and without a configuration file the machine starts in
 an alarm. So the new content is first stored under another name and read back, and then renamed onto the
 configuration file, which LittleFS does in one step: at every moment there is a complete file.
*/
import { espHttpURL, generateUID, parseFilesList, uiURL } from "../../components/Helpers"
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

    const remove = (name: string): Promise<string> =>
        request(espHttpURL("files", { path: "/", action: "delete", filename: name }))

    // null when there is no such file
    const readIfStored = async (name: string): Promise<string | null> =>
        (await fileNames()).includes(name) ? read(name) : null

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
        const current = await readIfStored(name)
        if (current !== file.content) throw new Error("S311")
        // Left behind when a page was closed during a save. If another browser is saving right now, its rename
        // fails and it says so
        const newNames = `${name}.new-`
        for (const leftover of (await fileNames()).filter((other) => other.startsWith(newNames))) await remove(leftover)
        // a name of its own: another browser may save at the same time
        const newName = `${newNames}${generateUID()}`
        try {
            await store(newName, content)
            if (current !== null) await store(backupName(name), current)
            // Once more, right before the rename. FluidNC has no "replace only if unchanged", so another save
            // between these two requests is still overwritten; that page notices only if its last check comes later
            if ((await readIfStored(name)) !== current) throw new Error("S311")
            const { failed, status } = parseFilesList(
                await request(espHttpURL("files", { path: "/", action: "rename", filename: newName, newname: name })),
                false
            )
            if (failed) throw new Error(status)
            if ((await readIfStored(name)) !== content) throw new Error("S311")
        } catch (error) {
            // The first error counts; the file may not even exist
            await remove(newName).catch(() => {})
            throw error
        }
        return { name, content, hasBackup: file.hasBackup || current !== null }
    }

    return { load, loadBackup, save }
}

export { backupName, decodeText, useConfigFile }
export type { ConfigFile }
