/*
 classes.ts - daisyUI panel classes (#31), shared by the dashboard panels, the extra content panel and
 the Interface/Features settings panels.

 Hook kept next to these on the shell: "panel-dashboard" (ExtraContent/index.tsx observes
 .panel-dashboard sizes).
*/

// daisyUI card; at most 600px high, scrolls inside
const panelClass =
    "tw:card tw:card-border tw:bg-base-100 tw:flex tw:flex-col tw:m-[5px] tw:max-h-[600px] tw:overflow-y-auto tw:overflow-x-hidden"
// header bar: title on the left, panel controls (menu, fullscreen, close) on the right
const panelHeaderClass = "tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:shrink-0 tw:ps-3 tw:bg-base-200"
const panelTitleClass = "tw:flex tw:flex-1 tw:items-center tw:gap-2 tw:min-w-0 tw:py-1 tw:font-semibold"
const panelControlsClass = "tw:flex tw:items-center tw:justify-end"
// panel body: was spectre's panel-body-dashboard (flex column), now carried by these utilities
const panelBodyClass = "tw:flex tw:flex-col tw:flex-auto tw:overflow-y-auto tw:px-3"

// CNC control panels (Status, Probe, Spindle, Laser, Overrides): the row of read-out boxes at the top
const statusCtrlsClass = "tw:flex tw:w-full tw:justify-evenly"
// one read-out box; tw:flex also beats daisyUI tooltip's inline-block when the box carries tw:tooltip
const extraControlClass =
    "tw:mt-1 tw:flex tw:flex-col tw:items-center tw:min-w-[60px] tw:border tw:border-base-300 tw:rounded-[5px]"
const extraControlHeaderClass =
    "tw:w-full tw:text-center tw:font-bold tw:text-[70%] tw:text-primary tw:bg-base-200 tw:border-b tw:border-base-300 tw:rounded-t-[5px]"
const extraControlValueClass = "tw:w-full tw:h-full tw:px-5 tw:text-center tw:text-[80%] tw:text-primary"

// fieldset grouping a block of controls, its legend label and content
const fieldGroupClass = "tw:text-base tw:text-primary"
const fieldGroupSeparatorsClass = "tw:border-y tw:border-base-300 tw:[&_legend]:-ml-2.5"
const fieldGroupLabelClass = "tw:m-1 tw:text-base tw:text-primary"
const fieldGroupContentClass = "tw:flex tw:flex-col tw:w-full tw:max-w-full tw:-mt-5 tw:pl-2.5 tw:pb-2.5"
const statesButtonsContainerClass = "tw:flex tw:flex-wrap tw:justify-around tw:items-center tw:w-[95%] tw:px-1"

// pin state badge (Status, Probe): outer ring + inner disc; the light theme has no secondary colour, so
// inactive: primary at 30% (the WebUI's old #b1ccdc pale blue)
const pinBadgeClass = (active?: boolean) =>
    `tw:inline-block tw:size-9 tw:m-1 tw:p-0.5 tw:rounded-full tw:border tw:border-primary tw:text-center ${
        active ? "tw:bg-primary" : "tw:bg-primary/30"
    }`
const pinBadgeLabelClass = (active?: boolean) =>
    `tw:m-1 tw:rounded-full tw:text-center tw:text-sm tw:font-bold ${
        active ? "tw:bg-primary tw:text-primary-content" : "tw:bg-transparent tw:text-primary"
    }`

export {
    panelClass,
    panelHeaderClass,
    panelTitleClass,
    panelControlsClass,
    panelBodyClass,
    statusCtrlsClass,
    extraControlClass,
    extraControlHeaderClass,
    extraControlValueClass,
    fieldGroupClass,
    fieldGroupSeparatorsClass,
    fieldGroupLabelClass,
    fieldGroupContentClass,
    statesButtonsContainerClass,
    pinBadgeClass,
    pinBadgeLabelClass,
}
