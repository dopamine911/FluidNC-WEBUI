/*
 connectionLost.tsx - shown instead of the whole page, top bar included, while the machine cannot be reached

 A job goes on without the page, and without a connection Quick Stop does nothing. So no button of the page stays
 visible that looks as if it could stop the machine, and the last report says what the machine was doing. The page
 comes back by itself: WebSocketService keeps trying. Not by a reload: FluidNC serves no page while it moves
 ($HTTP/BlockDuringMotion).
*/
import type { ComponentChildren, FunctionalComponent } from "preact"
import { useEffect } from "preact/hooks"
import { AlertIcon, RefreshIcon } from "../components/Icons"
import { useSettingsContext, useUiContextFn } from "../contexts"
import { useTargetContext, AppLogo } from "../targets"
import { isKnownStill } from "../targets/CNC/FluidNC/liveState"
import { T } from "../components/Translations"
import { isBusyState } from "../components/Helpers"
import { press, shownAxes } from "../components/Panels/axisCommands"
import { getWebSocketService } from "../hooks/useWebSocketService"

const defaultTitle = "ESP3D"

const Fact: FunctionalComponent<{ label: string; children: ComponentChildren }> = ({ label, children }) => (
    <div class="flex items-baseline justify-between gap-4 py-2 border-t border-base-300">
        <span class="text-sm">{label}</span>
        <span class="min-w-0 text-right font-semibold tabular-nums wrap-anywhere">{children}</span>
    </div>
)

const ConnectionLost: FunctionalComponent<{ attempt: number }> = ({ attempt }) => {
    const { connectionSettings } = useSettingsContext()
    const { status, job, positions, accessories, lastReportAt, lastCommandAt } = useTargetContext()
    const isStill = isKnownStill({
        isBusy: Boolean(job) || isBusyState(status.state),
        accessories,
        lastReportAt,
        lastCommandAt,
    })
    const axes = shownAxes(positions)

    useEffect(() => {
        const title = connectionSettings.current.HostName || defaultTitle
        document.title = `${title} (${T("S9")})`
        useUiContextFn.beepError()
        return () => {
            document.title = title
        }
    }, [connectionSettings])

    return (
        <main class="flex flex-col items-center gap-4 h-full p-3 sm:pt-12 overflow-y-auto bg-base-300">
            <AppLogo bgcolor="var(--color-base-300)" />
            <section
                aria-labelledby="connection-lost"
                class="card card-border border-base-content/10 bg-base-100 shrink-0 w-full max-w-lg overflow-hidden">
                <h1 id="connection-lost" class="m-0 px-4 py-3 text-lg font-semibold bg-base-200">
                    {T("S10")}
                </h1>
                <div class="flex flex-col gap-4 p-4">
                    {isStill ? (
                        <p class="m-0">{T("S338")}</p>
                    ) : (
                        <div role="alert" class="alert alert-error items-start">
                            <AlertIcon class="shrink-0" />
                            <div>
                                <strong class="block text-lg">{T("S333")}</strong>
                                {T("S334")}
                            </div>
                        </div>
                    )}
                    {lastReportAt != undefined && (
                        <div>
                            <h2 class="m-0 mb-1 text-sm font-semibold">
                                {T("S335")}: {new Date(lastReportAt).toLocaleTimeString()}
                            </h2>
                            <Fact label={T("CN104")}>
                                {T(status.state ?? "")}
                                {job && `, ${Math.floor(job.percent)}%`}
                            </Fact>
                            {job && <Fact label={T("S141")}>{job.name}</Fact>}
                            {accessories?.spindle && <Fact label={T("CN36")}>{T("S326")}</Fact>}
                            {axes.length > 0 && (
                                <Fact label="WPos">
                                    {axes.map((letter) => (
                                        <div key={letter} class="font-mono">
                                            {letter.toUpperCase()} {positions[`w${letter}`] ?? positions[letter]}
                                        </div>
                                    ))}
                                </Fact>
                            )}
                        </div>
                    )}
                    <div class="flex flex-wrap items-center justify-between gap-3">
                        <span class="flex items-center gap-3" role="status">
                            <span class="loading loading-spinner text-primary" />
                            {T("S336")} {attempt}
                        </span>
                        <button
                            type="button"
                            class="btn gap-2"
                            onClick={(e) => press(e, () => getWebSocketService()?.connect())}>
                            <RefreshIcon size={"1rem" as any} />
                            {T("S337")}
                        </button>
                    </div>
                </div>
            </section>
        </main>
    )
}

export { ConnectionLost }
