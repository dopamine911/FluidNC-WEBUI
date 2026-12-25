import type { ComponentChildren, FunctionalComponent, JSX } from "preact"
import { useEffect, useState, useRef } from "preact/hooks"
import { Loading, CenterLeft, Progress } from "../../components/Controls"
import { useHttpQueue, useTargetCommands } from "../../hooks"
import { useWebSocketService } from "../../hooks/useWebSocketService"
import { compareVersions, copyText, espHttpURL, uiBase, uiURL, versionNumber } from "../../components/Helpers"
import { T } from "../../components/Translations"
import {
    useUiContext,
    useModalsContext,
    useToastsContext,
    useUiContextFn,
    useSettingsContext,
    useSettingsContextFn,
} from "../../contexts"
import { webUIversion } from "../../components/App/version"
import { panelClass, panelHeaderClass, panelTitleClass } from "../../components/Panels/classes"
import { useMachineLocks } from "../../components/Panels/axisCommands"
import {
    AlertIcon,
    BoardIcon,
    ConfigFileIcon,
    CopyIcon,
    DoneIcon,
    DownloadIcon,
    GithubIcon,
    HelpIcon,
    InfoIcon,
    ReadIcon,
    RefreshIcon,
    UpdateIcon,
    WifiIcon,
} from "../../components/Icons"
import { fwUrl, Name, restartdelay, webUIbuild } from "../../targets"
import {
    showConfirmationModal,
    showModal,
    showProgressModal,
    showReleaseNotesModal,
    showFirmwareUpdateModal,
} from "../../components/Modal"
import { GitHubService } from "../../Services/GitHubService"
import type { GitHubRelease } from "../../types/github.types"
import { reportText, sortDetails } from "./details"
import type { Detail } from "./details"

interface ProgressBar {
    update?: (value: number) => void
}

let about: Detail[] = []

const defaultHelpUrl = "http://wiki.fluidnc.com/"
const firmwareReleasesUrl = "https://github.com/bdring/FluidNC/releases"

// Where new releases come from. This fork has none of its own yet (#30)
const releaseRepository = { owner: "michmela44", repo: "ESP3D-WEBUI" }
const webUiReleasesUrl = `https://github.com/${releaseRepository.owner}/${releaseRepository.repo}/releases`
// The code of this very WebUI, and its problem reports
const webUiRepositoryUrl = "https://github.com/dopamine911/FluidNC-WEBUI"

const iconSize = "1rem" as any

const AboutCard: FunctionalComponent<{ title: string; icon: ComponentChildren; children: ComponentChildren }> = ({
    title,
    icon,
    children,
}) => (
    <section class={panelClass}>
        <div class={panelHeaderClass}>
            <h2 class={`${panelTitleClass} m-0 text-base`}>
                {icon}
                <span class="truncate">{title}</span>
            </h2>
        </div>
        {children}
    </section>
)

const DetailRow: FunctionalComponent<{ name: string; children: ComponentChildren }> = ({ name, children }) => (
    <div class="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 px-4 py-2 border-t border-base-300">
        <dt class="text-sm">{name}</dt>
        <dd class="m-0 font-semibold tabular-nums wrap-anywhere text-right select-text">{children}</dd>
    </div>
)

interface VersionRowProps {
    name: string
    // as the program itself says it
    version: string
    // undefined: not known, as without internet
    latest?: string
    isLocked: boolean
    onNotes: () => void
    // undefined: it cannot be updated from here
    onUpdate?: (e: MouseEvent) => void
}

const VersionRow: FunctionalComponent<VersionRowProps> = ({ name, version, latest, isLocked, onNotes, onUpdate }) => {
    const isKnown = Boolean(latest && versionNumber(version))
    const isOld = isKnown && compareVersions(version, latest ?? "") < 0
    return (
        <div class="flex flex-wrap items-center gap-3 px-4 py-3 border-t border-base-300">
            <div class="flex-1 min-w-52">
                <div class="text-sm">{name}</div>
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <strong class="text-lg tabular-nums wrap-anywhere select-text">{version}</strong>
                    {isKnown &&
                        (isOld ? (
                            <span class="badge badge-warning font-semibold">
                                {T("S387").replace("$", versionNumber(latest ?? ""))}
                            </span>
                        ) : (
                            <span class="badge badge-success gap-1.5 font-semibold">
                                <DoneIcon size={14} />
                                {T("S388")}
                            </span>
                        ))}
                </div>
            </div>
            <div class="flex gap-2 max-sm:w-full max-sm:[&>button]:flex-1 max-sm:[&>button]:h-11">
                <button type="button" class="btn btn-ghost whitespace-nowrap" onClick={onNotes}>
                    {T("S389")}
                </button>
                {onUpdate && (
                    <button
                        type="button"
                        class={`btn gap-2 whitespace-nowrap ${isOld ? "btn-primary" : ""}`}
                        disabled={isLocked}
                        onClick={onUpdate}>
                        {isOld && <DownloadIcon size={iconSize} />}
                        {T(isOld ? "S25" : "S390")}
                    </button>
                )}
            </div>
        </div>
    )
}

const About: FunctionalComponent = (): JSX.Element => {
    console.log("about")
    const { uisettings } = useUiContext()
    const { toasts } = useToastsContext()
    const { modals } = useModalsContext()
    const webSocketService = useWebSocketService()
    const { createNewRequest, abortRequest } = useHttpQueue()
    const { targetCommands } = useTargetCommands()
    const { interfaceSettings, connectionSettings } = useSettingsContext()
    const { busy } = useMachineLocks()
    const [isLoading, setIsLoading] = useState<boolean>(true)
    const progressBar: ProgressBar = {}
    const [props, setProps] = useState<Detail[]>([...about])
    const [isFwUpdate, setIsFwUpdate] = useState<boolean>(false)
    const [latestRelease, setLatestRelease] = useState<GitHubRelease | null>(null)
    const [availableReleases, setAvailableReleases] = useState<GitHubRelease[]>([])
    const [_isCheckingUpdates, setIsCheckingUpdates] = useState(false)
    const [latestFirmwareRelease, setLatestFirmwareRelease] = useState<GitHubRelease | null>(null)
    const [availableFirmwareReleases, setAvailableFirmwareReleases] = useState<GitHubRelease[]>([])
    const inputFilesRef = useRef<HTMLInputElement>(null)
    const isFlashFS = connectionSettings.current.FlashFileSystem == "none" ? false : true
    const isSDFS = connectionSettings.current.SDConnection == "none" ? false : true

    const getProps = (): void => {
        setIsLoading(true)
        const callbacks = {
            onSuccess: (result: any) => {
                const jsonResult = JSON.parse(result)
                if (jsonResult.cmd != 420 || jsonResult.status == "error" || !jsonResult.data) {
                    toasts.addToast({ content: T("S194"), type: "error" })
                    setIsLoading(false)
                    return
                }
                setProps([...jsonResult.data])
                about = [...jsonResult.data]
                setIsLoading(false)
            },
            onFail: (error: any) => {
                setIsLoading(false)
                toasts.addToast({ content: error, type: "error" })
                console.log(error)
            },
        }
        targetCommands("[ESP420]json=yes", undefined, undefined, callbacks)
    }

    //from https://stackoverflow.com/questions/5916900/how-can-you-detect-the-version-of-a-browser
    function getBrowserInformation(): string {
        var ua = navigator.userAgent,
            tem: any,
            M: any = ua.match(/(opera|chrome|safari|firefox|msie|trident(?=\/))\/?\s*(\d+)/i) || []
        if (/trident/i.test(M[1])) {
            tem = /\brv[ :]+(\d+)/g.exec(ua) || []
            return `IE ${tem[1] || ""}`
        }
        if (M[1] === "Chrome") {
            tem = ua.match(/\b(OPR|Edge)\/(\d+)/)
            if (tem != null) return tem.slice(1).join(" ").replace("OPR", "Opera")
        }
        M = M[2] ? [M[1], M[2]] : [navigator.appName, navigator.appVersion, "-?"]
        if ((tem = ua.match(/version\/(\d+)/i)) != null) M.splice(1, 1, tem[1])
        return M.join(" ")
    }

    const showFirmwareReleaseNotes = () => {
        if (availableFirmwareReleases.length === 0) {
            toasts.addToast({ content: "No firmware release information available", type: "error" })
            return
        }
        showReleaseNotesModal({
            modals,
            releases: availableFirmwareReleases.slice(0, 10),
            githubUrl: firmwareReleasesUrl,
        })
    }

    const onFWUpdate = (e: MouseEvent) => {
        useUiContextFn.haptic()
        ;(e.target as HTMLElement).blur()

        const uploadFromDisk = () => {
            setIsFwUpdate(true)
            if (inputFilesRef.current) {
                inputFilesRef.current.value = ""
                inputFilesRef.current.accept = ".bin"
                inputFilesRef.current.multiple = false
                inputFilesRef.current.click()
            }
        }

        const downloadFromGithub = () => {
            const currentFirmwareVersion = props.find((element) => element.id == "FW version")?.value || "Unknown"

            showFirmwareUpdateModal({
                modals,
                releases: availableFirmwareReleases,
                currentVersion: currentFirmwareVersion,
                onUploadFile: () => {
                    setIsFwUpdate(true)
                    if (inputFilesRef.current) {
                        inputFilesRef.current.value = ""
                        inputFilesRef.current.accept = ".bin"
                        inputFilesRef.current.multiple = false
                        inputFilesRef.current.click()
                    }
                },
                onViewReleaseNotes: showFirmwareReleaseNotes,
            })
        }

        showModal({
            modals,
            title: "Update Firmware",
            content: (
                <CenterLeft>
                    <div>
                        <p class="text-center">Choose an update method:</p>

                        <div>
                            <button
                                class="btn btn-primary btn-lg btn-block"
                                onClick={downloadFromGithub}
                                disabled={availableFirmwareReleases.length === 0}>
                                <DownloadIcon size={18} class="mr-2" style="vertical-align: middle;" />
                                Download from GitHub
                            </button>
                            <small class="block mt-1 text-center opacity-80">
                                Download firmware release, extract, then upload .bin file
                            </small>
                        </div>

                        <div class="divider">OR</div>

                        <div>
                            <button class="btn btn-primary btn-lg btn-block" onClick={uploadFromDisk}>
                                <UpdateIcon size={18} class="mr-2" style="vertical-align: middle;" />
                                Upload File from Computer
                            </button>
                            <small class="block mt-1 text-center opacity-80">Select a .bin file you already have</small>
                        </div>

                        <div class="text-center">
                            <a
                                href="#"
                                class="text-primary"
                                onClick={(e) => {
                                    e.preventDefault()
                                    useUiContextFn.haptic()
                                    showFirmwareReleaseNotes()
                                }}>
                                <ReadIcon size={14} style="vertical-align: middle;" /> View Release Notes
                            </a>
                        </div>
                    </div>
                </CenterLeft>
            ),
            id: "firmware-update-choice",
            hideclose: false,
        })
    }
    const firmwareUrl = (): string => {
        const screen = useSettingsContextFn.getValue("Screen")
        if (interfaceSettings.current.custom?.fwurl) return interfaceSettings.current.custom.fwurl
        return (screen && screen != "none" ? (fwUrl as readonly string[])[1] : undefined) ?? fwUrl[0]
    }

    const checkForUpdates = async () => {
        setIsCheckingUpdates(true)
        try {
            const githubService = new GitHubService({
                ...releaseRepository,
                assetName: "index.html.gz",
            })
            const latest = await githubService.getLatestRelease()
            setLatestRelease(latest)

            const releases = await githubService.getReleases(10)
            setAvailableReleases(releases)
        } catch (error) {
            console.error("Failed to check for updates:", error)
        } finally {
            setIsCheckingUpdates(false)
        }
    }

    const checkForFirmwareUpdates = async () => {
        try {
            const githubService = new GitHubService({
                owner: "bdring",
                repo: "FluidNC",
                assetName: "",
            })
            const latest = await githubService.getLatestRelease()
            setLatestFirmwareRelease(latest)

            const releases = await githubService.getReleases(10)
            setAvailableFirmwareReleases(releases)
        } catch (error) {
            console.error("Failed to check for firmware updates:", error)
        }
    }

    const showDownloadModal = () => {
        if (availableReleases.length === 0) {
            toasts.addToast({
                content: "No releases available. Check your internet connection.",
                type: "error",
            })
            return
        }

        let selectedReleaseIndex = 0

        const downloadSelectedRelease = () => {
            const selectedRelease = availableReleases[selectedReleaseIndex]
            if (!selectedRelease) return
            const githubService = new GitHubService({
                ...releaseRepository,
                assetName: "index.html.gz",
            })

            const asset = githubService.findAssetByName(selectedRelease, "index.html.gz")
            if (!asset) {
                toasts.addToast({
                    content: `Asset 'index.html.gz' not found in release ${selectedRelease.tag_name}`,
                    type: "error",
                })
                return
            }

            const downloadUrl = asset.browser_download_url
            const link = document.createElement("a")
            link.href = downloadUrl
            link.download = "index.html.gz"
            document.body.appendChild(link)
            link.click()
            document.body.removeChild(link)

            const downloadModalIndex = modals.getModalIndex("github-download")
            if (downloadModalIndex !== -1) {
                modals.removeModal(downloadModalIndex)
            }

            toasts.addToast({
                content: `Downloading ${selectedRelease.tag_name}. Use 'Upload to Device' button after download completes.`,
                type: "success",
            })
        }

        const cancelDownload = () => {
            const downloadModalIndex = modals.getModalIndex("github-download")
            if (downloadModalIndex !== -1) {
                modals.removeModal(downloadModalIndex)
            }
        }

        showModal({
            modals,
            title: "Download Web UI from GitHub",
            content: (
                <CenterLeft>
                    <div class="bg-base-200 rounded">
                        <div class="flex">
                            <div style="flex: 1;">
                                <small class="block opacity-80">Current Version</small>
                                <strong>{webUIversion}</strong>
                            </div>
                            {latestRelease && (
                                <>
                                    <div style="flex: 1; text-align: center; padding: 0 1rem;">
                                        {compareVersions(webUIversion, latestRelease.tag_name) < 0 && (
                                            <span class="text-success">Upgrade Available</span>
                                        )}
                                        {compareVersions(webUIversion, latestRelease.tag_name) == 0 && (
                                            <span class="opacity-80">Up to date</span>
                                        )}
                                    </div>
                                    <div style="flex: 1; text-align: right;">
                                        <small class="block opacity-80">Latest Release</small>
                                        <strong class="text-success">{latestRelease.tag_name}</strong>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    <div>
                        <label class="block py-1">
                            <strong>Select version to download:</strong>
                        </label>
                        <select
                            id="release-selector"
                            class="select w-full"
                            onChange={(e) => {
                                selectedReleaseIndex = parseInt((e.target as HTMLSelectElement).value)
                                const infoBox = document.getElementById("selected-release-info")
                                const selectedRelease = availableReleases[selectedReleaseIndex]
                                if (infoBox && selectedRelease) {
                                    infoBox.innerHTML = `${selectedRelease.tag_name} - Released ${new Date(
                                        selectedRelease.published_at
                                    ).toLocaleDateString()}`
                                }
                            }}>
                            {availableReleases.map((release, index) => (
                                <option key={release.id} value={index}>
                                    {release.name}
                                    {index === 0 ? " (Latest)" : ""}
                                </option>
                            ))}
                        </select>
                        <small id="selected-release-info" class="block mt-1 opacity-80">
                            {availableReleases[0]?.tag_name} - Released{" "}
                            {new Date(availableReleases[0]?.published_at || "").toLocaleDateString()}
                        </small>
                    </div>
                </CenterLeft>
            ),
            button1: {
                text: "Download",
                cb: downloadSelectedRelease,
                noclose: true,
            },
            button2: {
                text: "Cancel",
                cb: cancelDownload,
                noclose: true,
            },
            id: "github-download",
            hideclose: false,
        })
    }

    const showReleaseNotes = () => {
        const releasesToShow = availableReleases.length > 0 ? availableReleases.slice(0, 10) : []

        if (releasesToShow.length === 0) {
            toasts.addToast({
                content: "No release information available",
                type: "error",
            })
            return
        }

        showReleaseNotesModal({
            modals,
            releases: releasesToShow,
            githubUrl: webUiReleasesUrl,
        })
    }
    const onWebUiUpdate = (e: MouseEvent) => {
        useUiContextFn.haptic()
        ;(e.target as HTMLElement).blur()

        showModal({
            modals,
            title: "Update Web UI",
            content: (
                <CenterLeft>
                    <div>
                        <p class="text-center">Choose an update method:</p>

                        <div>
                            <button
                                class="btn btn-primary btn-lg btn-block"
                                onClick={() => {
                                    showDownloadModal()
                                }}
                                disabled={availableReleases.length === 0}>
                                <DownloadIcon size={18} class="mr-2" style="vertical-align: middle;" />
                                Download from GitHub
                            </button>
                            <small class="block mt-1 text-center opacity-80">
                                Download a release, then upload it to your device
                            </small>
                        </div>

                        <div class="divider">OR</div>

                        <div>
                            <button
                                class="btn btn-primary btn-lg btn-block"
                                onClick={() => {
                                    setIsFwUpdate(false)
                                    if (inputFilesRef.current) {
                                        inputFilesRef.current.value = ""
                                        inputFilesRef.current.accept = "*"
                                        inputFilesRef.current.multiple = true
                                        inputFilesRef.current.click()
                                    }
                                }}>
                                <UpdateIcon size={18} class="mr-2" style="vertical-align: middle;" />
                                Upload File from Computer
                            </button>
                            <small class="block mt-1 text-center opacity-80">
                                Select an index.html.gz file you already have
                            </small>
                        </div>

                        <div class="text-center">
                            <a
                                href="#"
                                class="text-primary"
                                onClick={(e) => {
                                    e.preventDefault()
                                    useUiContextFn.haptic()
                                    showReleaseNotes()
                                }}>
                                <ReadIcon size={14} style="vertical-align: middle;" /> View Release Notes
                            </a>
                        </div>
                    </div>
                </CenterLeft>
            ),
            id: "webui-upload",
            hideclose: false,
        })
    }
    const uploadFiles = (renameToIndexHtml = false): void => {
        const list = inputFilesRef.current?.files
        if (!list) return
        if (uiBase && !isFwUpdate) {
            uploadUiFiles(Array.from(list), renameToIndexHtml)
            return
        }
        const formData = new FormData()
        formData.append("path", useSettingsContextFn.getValue("HostUploadPath"))
        formData.append("createPath", "true")
        if (list.length > 0) {
            for (const file of list) {
                const fileName = renameToIndexHtml && file.name.endsWith(".html.gz") ? "index.html.gz" : file.name
                const arg = `${useSettingsContextFn.getValue("HostUploadPath") + fileName}S`
                formData.append(arg, String(file.size))
                formData.append("myfiles", file, useSettingsContextFn.getValue("HostUploadPath") + fileName)
            }
        }
        showProgressModal({
            modals,
            title: T("S32"),
            button1: { cb: abortRequest, text: T("S28") },
            content: <Progress progressBar={progressBar} max={100} />,
        })
        const base = isFwUpdate ? "updatefw" : useSettingsContextFn.getValue("HostTarget")
        console.log(base)
        createNewRequest(
            espHttpURL(base),
            { method: "POST", id: "upload", body: formData },
            {
                onSuccess: (_result: any) => {
                    if (progressBar.update && typeof progressBar.update === "function") progressBar.update(100)
                    modals.removeModal(modals.getModalIndex("progression"))
                    webSocketService.disconnect(isFwUpdate ? "restart" : "connecting")

                    if (isFwUpdate) {
                        setTimeout(() => {
                            window.location.reload()
                        }, restartdelay * 1000)
                    } else window.location.reload()
                },
                onFail: (error: any) => {
                    modals.removeModal(modals.getModalIndex("progression"))
                    toasts.addToast({ content: error, type: "error" })
                },
                onProgress: (e: number) => {
                    if (progressBar.update && typeof progressBar.update === "function") progressBar.update(e)
                },
            }
        )
    }

    // Under /ui/<name>/, update this WebUI in its own directory, one PUT
    // per file, rather than replacing the WebUI on the host filesystem
    const uploadUiFiles = (files: File[], renameToIndexHtml: boolean): void => {
        showProgressModal({
            modals,
            title: T("S32"),
            button1: { cb: abortRequest, text: T("S28") },
            content: <Progress progressBar={progressBar} max={100} />,
        })
        const fail = (error: any) => {
            modals.removeModal(modals.getModalIndex("progression"))
            toasts.addToast({ content: error, type: "error" })
        }
        const putFile = (i: number): void => {
            const file = files[i]
            if (!file) {
                if (progressBar.update && typeof progressBar.update === "function") progressBar.update(100)
                modals.removeModal(modals.getModalIndex("progression"))
                webSocketService.disconnect("connecting")
                window.location.reload()
                return
            }
            const fileName = renameToIndexHtml && file.name.endsWith(".html.gz") ? "index.html.gz" : file.name
            createNewRequest(
                uiURL(fileName),
                { method: "PUT", id: "upload", body: file as any },
                {
                    onSuccess: () => putFile(i + 1),
                    onFail: fail,
                    onProgress: (e: number) => {
                        if (progressBar.update && typeof progressBar.update === "function")
                            progressBar.update((100 * i + e) / files.length)
                    },
                }
            )
        }
        putFile(0)
    }

    const valueTranslated = (value: string): string => {
        if (value.startsWith("ON (") || value.startsWith("OFF (") || value.startsWith("shared (")) {
            const reg_search = /(?<label>[^(]*)\s\((?<content>[^)]*)/
            let res = reg_search.exec(value)
            if (res && res.groups) {
                return `${T(res.groups.label)} (${T(res.groups.content)})`
            }
        }

        return T(value)
    }

    const filesSelected = (_e: Event) => {
        const list = inputFilesRef.current?.files
        if (!list || list.length === 0) return
        const titleConfirmation = isFwUpdate ? T("S30") : T("S31")
        const fileList = Array.from(list)

        const hasIncorrectWebUIName =
            !isFwUpdate && fileList.some((file) => file.name.endsWith(".html.gz") && file.name !== "index.html.gz")

        if (hasIncorrectWebUIName) {
            const incorrectFiles = fileList.filter(
                (file) => file.name.endsWith(".html.gz") && file.name !== "index.html.gz"
            )

            const renameAndUpload = () => {
                useUiContextFn.haptic()
                const modalIndex = modals.getModalIndex("filename-warning")
                if (modalIndex !== -1) {
                    modals.removeModal(modalIndex)
                }
                showConfirmationModal({
                    modals,
                    title: titleConfirmation,
                    content: (
                        <CenterLeft>
                            <p class="text-success mb-2">
                                File will be renamed to <code>index.html.gz</code> during upload.
                            </p>
                            <ul>
                                <li>index.html.gz</li>
                            </ul>
                        </CenterLeft>
                    ),
                    button1: {
                        cb: () => {
                            uploadFiles(true)
                        },
                        text: T("S27"),
                    },
                    button2: {
                        text: T("S28"),
                    },
                })
            }

            const continueAnyway = () => {
                useUiContextFn.haptic()
                const modalIndex = modals.getModalIndex("filename-warning")
                if (modalIndex !== -1) {
                    modals.removeModal(modalIndex)
                }
                showStandardConfirmation()
            }

            const cancelUpload = () => {
                useUiContextFn.haptic()
                const modalIndex = modals.getModalIndex("filename-warning")
                if (modalIndex !== -1) {
                    modals.removeModal(modalIndex)
                }
            }

            modals.addModal({
                id: "filename-warning",
                title: (
                    <div class="flex items-center gap-2 [&>svg]:shrink-0 [&>svg]:text-primary">
                        <label>Warning: Incorrect Filename</label>
                    </div>
                ),
                content: (
                    <CenterLeft>
                        <p class="text-warning mb-2">
                            <strong>The following file(s) have incorrect names:</strong>
                        </p>
                        <ul class="mb-2">
                            {incorrectFiles.map((file) => (
                                <li key={file.name}>{file.name}</li>
                            ))}
                        </ul>
                        <p class="mb-2">
                            The built-in WebUI will only work with the exact filename <code>index.html.gz</code>.
                        </p>
                        <p class="mb-0">What would you like to do?</p>
                    </CenterLeft>
                ),
                footer: (
                    <div>
                        <button class="btn btn-primary mx-2" onClick={renameAndUpload}>
                            Rename and Upload
                        </button>
                        <button class="btn mx-2" onClick={continueAnyway}>
                            Upload Anyway
                        </button>
                        <button class="btn mx-2" onClick={cancelUpload}>
                            Cancel
                        </button>
                    </div>
                ),
                overlay: undefined,
                hideclose: false,
            })
            return
        }

        const showStandardConfirmation = () => {
            const content = (
                <CenterLeft>
                    <ul>
                        {fileList.reduce((accumulator: JSX.Element[], currentElement: File) => {
                            return [...accumulator, <li key={currentElement.name}>{currentElement.name}</li>]
                        }, [])}
                    </ul>
                </CenterLeft>
            )
            showConfirmationModal({
                modals,
                title: titleConfirmation,
                content,
                button1: {
                    cb: () => {
                        uploadFiles()
                    },
                    text: T("S27"),
                },
                button2: {
                    text: T("S28"),
                },
            })
        }

        showStandardConfirmation()
    }

    useEffect(() => {
        if (uisettings.getValue("autoload") && props.length == 0) getProps()
        else setIsLoading(false)
    })

    useEffect(() => {
        checkForUpdates()
        checkForFirmwareUpdates()
    }, [])

    const { firmware, board, network } = sortDetails(props)
    const webUi = `${webUIversion}.${webUIbuild}`
    const custom = interfaceSettings.current.custom

    const copyDetails = async (): Promise<void> => {
        const isCopied = await copyText(reportText(webUi, getBrowserInformation(), props))
        toasts.addToast({ content: T(isCopied ? "S398" : "S399"), type: isCopied ? "success" : "error" })
    }

    const links = [
        { label: T("S225"), icon: <ReadIcon size={iconSize} />, url: custom?.help || defaultHelpUrl },
        ...(custom?.information
            ? [{ label: T("S123"), icon: <InfoIcon size={iconSize} />, url: custom.information }]
            : []),
        { label: T("S394"), icon: <AlertIcon size={iconSize} />, url: `${webUiRepositoryUrl}/issues` },
        { label: T("S395"), icon: <ConfigFileIcon size={iconSize} />, url: webUiRepositoryUrl },
        { label: "FluidNC", icon: <GithubIcon size={iconSize} />, url: firmwareUrl() },
    ]
    const rows = (details: Detail[]) =>
        details.map(({ id, value }, index) => (
            // an access point next to the WiFi repeats some names
            <DetailRow key={`${id}${index}`} name={T(id)}>
                {valueTranslated(value)}
            </DetailRow>
        ))

    return (
        <div id="about" class="@container flex flex-col gap-3 p-2 sm:p-3">
            <input ref={inputFilesRef} type="file" class="hidden" onChange={filesSelected} />
            <div class="flex flex-wrap items-center justify-between gap-2">
                <h1 class="m-0 ps-1 text-xl font-semibold">{T("S12").replace("%s", custom?.name || Name)}</h1>
                <div class="flex gap-2 max-sm:[&>button]:h-11">
                    <button
                        type="button"
                        class="btn gap-2 max-sm:btn-square max-sm:w-11"
                        title={T("S23")}
                        aria-label={T("S50")}
                        disabled={isLoading}
                        onClick={() => {
                            useUiContextFn.haptic()
                            getProps()
                        }}>
                        <RefreshIcon size={iconSize} />
                        <span class="max-sm:hidden">{T("S50")}</span>
                    </button>
                    <button
                        type="button"
                        class="btn gap-2"
                        disabled={props.length == 0}
                        onClick={() => {
                            useUiContextFn.haptic()
                            copyDetails()
                        }}>
                        <CopyIcon size={iconSize} />
                        {T("S397")}
                    </button>
                </div>
            </div>
            <div class="grid items-start gap-3 @min-[700px]:grid-cols-2">
                <div class="flex flex-col gap-3 min-w-0">
                    <AboutCard title={T("S386")} icon={<UpdateIcon />}>
                        <VersionRow
                            name="WebUI"
                            version={webUIversion}
                            latest={latestRelease?.tag_name}
                            isLocked={busy}
                            onNotes={showReleaseNotes}
                            onUpdate={isFlashFS || isSDFS ? onWebUiUpdate : undefined}
                        />
                        {firmware && (
                            <VersionRow
                                name="FluidNC"
                                version={firmware.replace(/^FluidNC\s+/i, "")}
                                latest={latestFirmwareRelease?.tag_name}
                                isLocked={busy}
                                onNotes={showFirmwareReleaseNotes}
                                onUpdate={connectionSettings.current.WebUpdate == "Enabled" ? onFWUpdate : undefined}
                            />
                        )}
                        {busy && <p class="m-0 px-4 py-3 border-t border-base-300 text-sm">{T("S391")}</p>}
                    </AboutCard>
                    <AboutCard title={T("S72")} icon={<HelpIcon />}>
                        <div class="flex flex-wrap gap-2 px-4 py-3 border-t border-base-300">
                            {links.map(({ label, icon, url }) => (
                                <a
                                    key={label}
                                    href={url}
                                    target="_blank"
                                    rel="noreferrer"
                                    class="btn gap-2 no-underline max-sm:h-11">
                                    {icon}
                                    {label}
                                </a>
                            ))}
                        </div>
                        <dl class="m-0">
                            <DetailRow name={T("S396")}>{getBrowserInformation()}</DetailRow>
                        </dl>
                    </AboutCard>
                </div>
                <div class="flex flex-col gap-3 min-w-0">
                    {isLoading && <Loading />}
                    {!isLoading && board.length > 0 && (
                        <AboutCard title={T("S392")} icon={<BoardIcon />}>
                            <dl class="m-0">{rows(board)}</dl>
                        </AboutCard>
                    )}
                    {!isLoading && network.length > 0 && (
                        <AboutCard title={T("network")} icon={<WifiIcon />}>
                            <dl class="m-0">{rows(network)}</dl>
                        </AboutCard>
                    )}
                </div>
            </div>
        </div>
    )
}

export default About
