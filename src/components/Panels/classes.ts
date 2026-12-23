/*
 classes.ts - daisyUI panel classes (#31), shared by the dashboard panels, the extra content panel and
 the Interface/Features settings panels.

 Hook kept next to these on the shell: "panel-dashboard" (ExtraContent/index.tsx observes
 .panel-dashboard sizes).
*/

// daisyUI card; at most 600px high, scrolls inside
const panelClass = "card card-border bg-base-100 flex flex-col m-[5px] max-h-[600px] overflow-y-auto overflow-x-hidden"
// header bar: title on the left, panel controls (menu, fullscreen, close) on the right
const panelHeaderClass = "flex flex-wrap items-center justify-between shrink-0 ps-3 bg-base-200"
const panelTitleClass = "flex flex-1 items-center gap-2 min-w-0 py-1 font-semibold"
const panelControlsClass = "flex items-center justify-end"
// panel body: was spectre's panel-body-dashboard (flex column), now carried by these utilities
const panelBodyClass = "flex flex-col flex-auto overflow-y-auto px-3"

// CNC control panels (Status, Probe, Spindle, Laser, Overrides): the row of read-out boxes at the top
const statusCtrlsClass = "flex w-full justify-evenly"
// one read-out box; flex also beats daisyUI tooltip's inline-block when the box carries tooltip
const extraControlClass = "mt-1 flex flex-col items-center min-w-[60px] border border-base-300 rounded-[5px]"
const extraControlHeaderClass =
    "w-full text-center font-bold text-[70%] text-primary bg-base-200 border-b border-base-300 rounded-t-[5px]"
const extraControlValueClass = "w-full h-full px-5 text-center text-[80%] text-primary"

// fieldset grouping a block of controls, its legend label and content
const fieldGroupClass = "text-base text-primary"
const fieldGroupSeparatorsClass = "border-y border-base-300 [&_legend]:-ml-2.5"
const fieldGroupLabelClass = "m-1 text-base text-primary"
const fieldGroupContentClass = "flex flex-col w-full max-w-full -mt-5 pl-2.5 pb-2.5"
const statesButtonsContainerClass = "flex flex-wrap justify-around items-center w-[95%] px-1"

// a Settings tab: the list scrolls, the buttons under it stay in view (#91). On a very low screen the list keeps
// 10rem and the page scrolls as well
const settingsTabClass = "flex flex-col flex-1 min-h-0"
const settingsListClass = "flex-1 min-h-40 overflow-y-auto"

// pin state badge (Status, Probe): outer ring + inner disc; the light theme has no secondary colour, so
// inactive: primary at 30% (the WebUI's old #b1ccdc pale blue)
const pinBadgeClass = (active?: boolean) =>
    `inline-block size-9 m-1 p-0.5 rounded-full border border-primary text-center ${
        active ? "bg-primary" : "bg-primary/30"
    }`
const pinBadgeLabelClass = (active?: boolean) =>
    `m-1 rounded-full text-center text-sm font-bold ${
        active ? "bg-primary text-primary-content" : "bg-transparent text-primary"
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
    settingsTabClass,
    settingsListClass,
    pinBadgeClass,
    pinBadgeLabelClass,
}
