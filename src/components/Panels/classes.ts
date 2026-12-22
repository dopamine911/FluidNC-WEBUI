/*
 classes.ts - daisyUI panel classes (#31), shared by the dashboard panels, the extra content panel and
 the Interface/Features settings panels.

 Hooks kept next to these on the shell: "panel-dashboard" (ExtraContent observes .panel-dashboard
 sizes; _tablet.scss styles the Files panel fullscreen by it), "panel-features"/"panel-interface"
 (user-select rules in _panel.scss).
*/

// daisyUI card; at most 600px high, scrolls inside
const panelClass =
    "tw:card tw:card-border tw:bg-base-100 tw:flex tw:flex-col tw:m-[5px] tw:max-h-[600px] tw:overflow-y-auto tw:overflow-x-hidden"
// header bar: title on the left, panel controls (menu, fullscreen, close) on the right
const panelHeaderClass = "tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:shrink-0 tw:ps-3 tw:bg-base-200"
const panelTitleClass = "tw:flex tw:flex-1 tw:items-center tw:gap-2 tw:min-w-0 tw:py-1 tw:font-semibold"
const panelControlsClass = "tw:flex tw:items-center tw:justify-end"
const panelBodyClass = "tw:flex-auto tw:overflow-y-auto tw:px-3"

export { panelClass, panelHeaderClass, panelTitleClass, panelControlsClass, panelBodyClass }
