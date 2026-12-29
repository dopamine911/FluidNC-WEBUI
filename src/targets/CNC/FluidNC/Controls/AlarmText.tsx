/*
 AlarmText.tsx - what an alarm is, for the banner and the message: "Alarm 1: Hard limit has been triggered…"
*/
import type { FunctionalComponent } from "preact"
import { T } from "../../../../components/Translations"

// code: 0 while FluidNC has only reported the state, below 0 if it does not name the alarm
const AlarmText: FunctionalComponent<{ code: number }> = ({ code }) =>
    code <= 0 ? (
        <strong>{T("Alarm")}</strong>
    ) : (
        <span>
            <strong>
                {T("Alarm")} {code}:
            </strong>{" "}
            {T(`ALARM:${code}`)}
        </span>
    )

export { AlarmText }
