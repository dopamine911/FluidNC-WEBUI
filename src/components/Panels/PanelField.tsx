/*
 PanelField.tsx - number and select fields of the Spindle, Probe and Laser cards: the label above, the unit inside

 A card keeps each value in an object outside the component ({ current }), so it survives closing the card. A field
 with a variable name also sets that variable (variablesTable.ts) when the card opens and on each valid change, so
 macros and commands can use it, for example #probe_thickness#.
*/
import type { FunctionalComponent } from "preact"
import { useEffect } from "preact/hooks"
import { useUiContextFn } from "../../contexts"
import { variablesList } from "../../targets"
import { T } from "../Translations"
import { isFieldValid } from "./probing"

type FieldValue = { current?: string | number }

const setVariable = (name: string | undefined, value: string | number | undefined) => {
    if (name) variablesList.addCommand({ name, value })
}

interface NumberFieldProps {
    id: string
    // translation keys
    label: string
    unit?: string
    value: FieldValue
    min?: number
    step?: number | string
    variableName?: string
    // the card has to know: it owns the button that needs valid fields
    onChange: () => void
    // the card shows the label itself, next to the field
    hideLabel?: boolean
}

const NumberField: FunctionalComponent<NumberFieldProps> = ({
    id,
    label,
    unit,
    value,
    min,
    step,
    variableName,
    onChange,
    hideLabel = false,
}) => {
    const isValid = () => isFieldValid({ type: "number", min, step, value })
    useEffect(() => {
        if (isFieldValid({ type: "number", min, step, value })) setVariable(variableName, value.current)
    }, [variableName, min, step, value])
    return (
        <div class="flex flex-col gap-1 min-w-0">
            <label for={id} class={hideLabel ? "sr-only" : "text-sm"}>
                {T(label)}
            </label>
            <div class={`input w-full ${isValid() ? "" : "input-error"}`}>
                <input
                    id={id}
                    type="number"
                    class="grow min-w-0 tabular-nums"
                    min={min}
                    step={step ?? "any"}
                    value={value.current}
                    aria-invalid={!isValid()}
                    onInput={(e) => {
                        value.current = e.currentTarget.value.trim()
                        if (isValid()) setVariable(variableName, value.current)
                        onChange()
                    }}
                />
                {unit && <span class="text-sm opacity-80">{T(unit)}</span>}
            </div>
        </div>
    )
}

interface SelectFieldProps {
    id: string
    label: string
    value: FieldValue
    options: string[]
    variableName?: string
    onChange: () => void
}

const SelectField: FunctionalComponent<SelectFieldProps> = ({ id, label, value, options, variableName, onChange }) => {
    // an axis that the machine or the settings no longer have
    const [first] = options
    if (first != undefined && !options.includes(String(value.current))) value.current = first
    const { current } = value
    useEffect(() => setVariable(variableName, current), [variableName, current])
    return (
        <div class="flex flex-col gap-1 min-w-0">
            <label for={id} class="text-sm">
                {T(label)}
            </label>
            <select
                id={id}
                class="select w-full"
                value={current}
                onChange={(e) => {
                    useUiContextFn.haptic()
                    value.current = e.currentTarget.value
                    onChange()
                }}>
                {options.map((option) => (
                    <option key={option} value={option}>
                        {option}
                    </option>
                ))}
            </select>
        </div>
    )
}

export { NumberField, SelectField }
export type { FieldValue }
