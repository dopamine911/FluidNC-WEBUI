/*
 heldMachine.tsx - Soft Reset and Resume on the "Connecting" screen (#140)

 The page needs the answer to [ESP800] to load. After Hold or Quick Stop, FluidNC may run no commands until the machine
 goes on or is reset, so a page that is reloaded then would wait forever, without any button to stop the machine. What
 FluidNC handles anyway: the "?" status question, and its own addresses for a page that cannot load.
*/
import type { FunctionalComponent } from "preact"
import { useEffect, useState } from "preact/hooks"
import { AlertIcon, ResumeIcon, SoftResetIcon } from "../components/Icons"
import { espHttpURL, uiURL } from "../components/Helpers"
import { press } from "../components/Panels/axisCommands"
import { T } from "../components/Translations"
import { getStatus } from "../targets/CNC/FluidNC/filters"
import { canResume, getAccessories } from "../targets/CNC/FluidNC/liveState"

// A board that is only slow has answered by then
const patience = 4000
const askEvery = 5000
// FluidNC needs about a second for a reset
const reloadAfter = 1500

// The status report, or nothing. While the machine is held, FluidNC sends the report but never ends the answer: so it is
// read as it comes, and the request is dropped after the ">"
const askStatus = async (): Promise<string | undefined> => {
    const request = new AbortController()
    const timer = setTimeout(() => request.abort(), 2000)
    try {
        const answer = await fetch(uiURL("command", { plain: "?" }), { signal: request.signal })
        const reader = answer.body?.getReader()
        const decoder = new TextDecoder()
        let text = ""
        while (reader) {
            const { done, value } = await reader.read()
            text += decoder.decode(value, { stream: true })
            const report = /<[^>]*>/.exec(text)?.[0]
            if (report) return report
            if (done) return undefined
        }
    } catch {
        // no answer in time, or no connection
    } finally {
        clearTimeout(timer)
        request.abort()
    }
    return undefined
}

// These answer with a redirect to a page that is not wanted here
const send = (address: "restart_reload" | "cyclestart_reload"): Promise<unknown> =>
    fetch(espHttpURL(address), { redirect: "manual" }).catch(() => undefined)

const HeldMachine: FunctionalComponent = () => {
    const [isLate, setIsLate] = useState(false)
    const [report, setReport] = useState<string | undefined>(undefined)
    const [isResetting, setIsResetting] = useState(false)

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>
        let isGone = false
        const ask = async () => {
            setIsLate(true)
            const answer = await askStatus()
            if (isGone) return
            setReport(answer)
            timer = setTimeout(ask, askEvery)
        }
        timer = setTimeout(ask, patience)
        return () => {
            isGone = true
            clearTimeout(timer)
        }
    }, [])

    if (!isLate) return null

    const status = report ? getStatus(report) : undefined
    const state = status?.status.state
    const isSpindleOn = status != undefined && getAccessories(status)?.spindle != undefined

    const reset = async () => {
        setIsResetting(true)
        await send("restart_reload")
        // the reset drops the question this page waits for
        setTimeout(() => window.location.reload(), reloadAfter)
    }

    return (
        <div class="flex flex-col gap-4 w-[min(20rem,90vw)] mt-6 mx-auto text-left text-base-content">
            <div role="alert" class="alert alert-warning items-start">
                <AlertIcon class="shrink-0" />
                <div>
                    <strong class="block">{state ? `${T("S468")} ${T(state)}` : T("S469")}</strong>
                    {isSpindleOn && <strong class="block">{T("S326")}</strong>}
                    {T("S470")}
                </div>
            </div>
            <div class="flex flex-wrap justify-center gap-3">
                {status && canResume(status.status) && (
                    <button
                        type="button"
                        class="btn btn-success gap-2"
                        disabled={isResetting}
                        onClick={(e) => press(e, () => void send("cyclestart_reload"))}>
                        <ResumeIcon />
                        {T("CN61")}
                    </button>
                )}
                <button
                    type="button"
                    class="btn btn-error gap-2"
                    disabled={isResetting}
                    onClick={(e) => press(e, () => void reset())}>
                    <SoftResetIcon />
                    {T("CN41")}
                </button>
            </div>
        </div>
    )
}

export { HeldMachine }
