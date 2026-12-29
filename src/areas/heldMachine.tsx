/*
 heldMachine.tsx - Soft Reset and Resume on the "Connecting" screen (#140)

 The page needs the answer to [ESP800] to load. After Hold or Quick Stop, FluidNC may run no commands until the machine
 goes on or is reset, so a page that is reloaded then would wait forever, without any button to stop the machine. What
 FluidNC handles anyway: the "?" status question, and its own addresses for a page that cannot load.
*/
import type { FunctionalComponent } from "preact"
import { useEffect, useRef, useState } from "preact/hooks"
import { AlertIcon, ResumeIcon, SoftResetIcon } from "../components/Icons"
import { espHttpURL, uiURL } from "../components/Helpers"
import { press } from "../components/Panels/axisCommands"
import { T } from "../components/Translations"
import { getStatus } from "../targets/CNC/FluidNC/filters"
import { canResume, getAccessories, isAtRest, isHeld } from "../targets/CNC/FluidNC/liveState"

// A board that is only slow has answered by then
const patience = 4000
const askEvery = 5000
// An address that has not answered by then does not count as sent
const answerWithin = 2000
// FluidNC needs about a second for a reset
const reloadAfter = 1500

// The status report, or nothing. While the machine is held, FluidNC sends the report but never ends the answer: so it is
// read as it comes, and the request is dropped after the ">"
const askStatus = async (): Promise<string | undefined> => {
    const request = new AbortController()
    const timer = setTimeout(() => request.abort(), answerWithin)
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

// Did FluidNC answer? It does with a redirect, to a page that is not wanted here
const send = async (address: "restart_reload" | "cyclestart_reload"): Promise<boolean> => {
    const request = new AbortController()
    const timer = setTimeout(() => request.abort(), answerWithin)
    try {
        const answer = await fetch(espHttpURL(address), { redirect: "manual", signal: request.signal })
        return answer.type == "opaqueredirect"
    } catch {
        return false
    } finally {
        clearTimeout(timer)
    }
}

const HeldMachine: FunctionalComponent = () => {
    const [isLate, setIsLate] = useState(false)
    const [report, setReport] = useState<string | undefined>(undefined)
    const [isSending, setIsSending] = useState(false)
    const [hasFailed, setHasFailed] = useState(false)
    const isGone = useRef(false)
    // Held, or a reset was sent: a machine at rest after that was reset, and a reset drops the question this page waits for
    const wasStopped = useRef(false)

    const look = async () => {
        const answer = await askStatus()
        if (isGone.current) return
        setReport(answer)
        if (!answer) return
        const seen = getStatus(answer)
        if (isHeld(seen.status)) wasStopped.current = true
        else if (wasStopped.current && isAtRest(seen)) window.location.reload()
    }

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>
        isGone.current = false
        const ask = async () => {
            setIsLate(true)
            await look()
            if (!isGone.current) timer = setTimeout(ask, askEvery)
        }
        timer = setTimeout(ask, patience)
        return () => {
            isGone.current = true
            clearTimeout(timer)
        }
    }, [])

    if (!isLate) return null

    const status = report ? getStatus(report) : undefined
    const state = status?.status.state
    const isSpindleOn = status != undefined && getAccessories(status)?.spindle != undefined

    const resume = async () => {
        setIsSending(true)
        setHasFailed(!(await send("cyclestart_reload")))
        setIsSending(false)
    }

    const reset = async () => {
        setIsSending(true)
        setHasFailed(false)
        wasStopped.current = true
        if (await send("restart_reload")) {
            setTimeout(() => window.location.reload(), reloadAfter)
            return
        }
        setHasFailed(true)
        setIsSending(false)
        // FluidNC resets before it answers, so the reset may have worked all the same
        await look()
    }

    return (
        <div class="flex flex-col gap-4 w-[min(20rem,90vw)] mt-6 mx-auto text-left text-base-content">
            <div role="alert" class="alert alert-warning items-start">
                <AlertIcon class="shrink-0" />
                <div>
                    <strong class="block">{state ? `${T("S468")} ${T(state)}` : T("S469")}</strong>
                    {isSpindleOn && <strong class="block">{T("S326")}</strong>}
                    {T(status && isHeld(status.status) ? "S470" : "S471")} {T("S472")}
                </div>
            </div>
            {hasFailed && (
                <div role="alert" class="alert alert-error items-start">
                    <AlertIcon class="shrink-0" />
                    <div>{T("S473")}</div>
                </div>
            )}
            <div class="flex flex-wrap justify-center gap-3">
                {status && canResume(status.status) && (
                    <button
                        type="button"
                        class="btn btn-success gap-2"
                        disabled={isSending}
                        onClick={(e) => press(e, () => void resume())}>
                        <ResumeIcon />
                        {T("CN61")}
                    </button>
                )}
                <button
                    type="button"
                    class="btn btn-error gap-2"
                    disabled={isSending}
                    onClick={(e) => press(e, () => void reset())}>
                    <SoftResetIcon />
                    {T("CN41")}
                </button>
            </div>
        </div>
    )
}

export { HeldMachine }
