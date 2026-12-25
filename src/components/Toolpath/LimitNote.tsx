/*
 LimitNote.tsx - what the limits mean for a file: a warning, or that (a part of) it was not checked, and why. Nothing is
 shown only if all of it was checked and is inside. An unchecked file must not look like a safe one
*/
import type { FunctionalComponent } from "preact"
import { AlertIcon, InfoIcon } from "../Icons"
import { T } from "../Translations"
import type { Excess, Gap, LimitCheck } from "./limits"
import { maxMegabytes, toolpathFile } from "./toolpathStore"
import { useLimitCheck } from "./useLimitCheck"

const excessText = (excess: Excess[]): string =>
    excess
        .map(({ axis, distance }) => T("S442").replace("$1", distance.toFixed(1)).replace("$2", axis.toUpperCase()))
        .join(" ")

const gapText = (gap: Gap): string => {
    if (gap.reason == "system") return T("S462").replace("$", gap.system)
    if (gap.reason == "axes") return T("S466").replace("$", gap.axes.map((axis) => axis.toUpperCase()).join(", "))
    return T({ partial: "S463", noAnswer: "S464", position: "S465" }[gap.reason])
}

const Unchecked: FunctionalComponent<{ isPartly: boolean; reasons: string[] }> = ({ isPartly, reasons }) => (
    <div role="status" class="alert shrink-0">
        <InfoIcon class="shrink-0 text-primary" />
        <div>
            <strong>{T(isPartly ? "S459" : "S458")}</strong> {reasons.join(" ")}
        </div>
    </div>
)

// isStarted: too late to move the part
const CheckResult: FunctionalComponent<{ check: LimitCheck; isStarted?: boolean }> = ({ check, isStarted }) => (
    <>
        {check.excess.length > 0 && (
            <div role="alert" class="alert alert-warning shrink-0">
                <AlertIcon class="shrink-0" />
                <div>
                    <strong>{excessText(check.excess)}</strong>{" "}
                    {!isStarted && check.excess.some(({ dependsOnZero }) => dependsOnZero) && T("S443")}
                </div>
            </div>
        )}
        {check.gaps.length > 0 && <Unchecked isPartly={check.isAnyChecked} reasons={check.gaps.map(gapText)} />}
    </>
)

// In the question before a file is run. The file is read while the question is open, which stops nobody from starting
const LimitNote: FunctionalComponent<{ path: string }> = ({ path }) => {
    const file = toolpathFile.value?.path == path ? toolpathFile.value : undefined
    const { check } = useLimitCheck(file?.toolpath)
    if (file?.state == "reading")
        return (
            <p class="flex items-center gap-2 m-0 mb-3 text-sm">
                <span class="loading loading-spinner loading-sm shrink-0" />
                {T("S456")} {file.percent}%
            </p>
        )
    const failure = !file
        ? T("S467")
        : file.state == "large"
          ? T("S460").replace("$", String(maxMegabytes))
          : `${T("S441")}.`
    return (
        <div class="flex flex-col gap-3 mb-3 empty:hidden">
            {check ? <CheckResult check={check} /> : <Unchecked isPartly={false} reasons={[failure]} />}
        </div>
    )
}

export { CheckResult, LimitNote }
