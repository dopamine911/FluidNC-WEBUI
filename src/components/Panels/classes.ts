/*
 classes.ts - daisyUI panel classes (#31), shared by the dashboard panels, the extra content panel and
 the Interface/Features settings panels.

 Hook kept next to these on the shell: "panel-dashboard" (ExtraContent/index.tsx observes
 .panel-dashboard sizes).
*/

// daisyUI card on the darker dashboard. Only the cards with a list are limited in height (panelListClass): a card
// that scrolls inside the scrolling page is hard to use on a touch screen
const panelClass = "card card-border border-base-content/10 bg-base-100 flex flex-col overflow-y-auto overflow-x-hidden"
const panelListClass = "max-h-[600px]"
// header bar: title on the left, panel controls (menu, fullscreen, close) on the right
const panelHeaderClass = "flex items-center justify-between shrink-0 min-h-11 ps-3 pe-1 bg-base-200"
const panelTitleClass =
    "flex flex-1 items-center gap-2 min-w-0 font-semibold [&>svg]:shrink-0 [&>svg]:size-5 [&>svg]:text-primary"
// one row of a control card: its label in a fixed column, so the controls of all rows line up
const panelRowClass = "grid grid-cols-[4.5rem_1fr] items-center gap-2"
// a small read-out: label above value
const panelTileClass = "min-w-0 px-3 py-1.5 bg-base-200 rounded-box"
// on phones as high as the header, for a finger
const panelControlsClass = "flex items-center justify-end mobile:[&_.btn]:h-11 mobile:[&_.btn]:min-w-11"
// panel body: was spectre's panel-body-dashboard (flex column), now carried by these utilities
const panelBodyClass = "flex flex-col flex-auto overflow-y-auto px-3"

// a page with one card over the whole height: as high as #main without its footer, so the card's content scrolls and not
// the page
const pageClass = "flex flex-col gap-3 h-[calc(100%-0.5rem)] p-2 sm:p-3"
const pageCardClass = "card card-border border-base-content/10 bg-base-100 flex flex-col flex-1 min-h-0 overflow-hidden"

// a Settings tab: the list scrolls, the title above it and the bar under it stay in view (#91). On a very low screen
// the list keeps 10rem and the page scrolls as well
const settingsTabClass = "@max-[939px]:[display:contents] flex flex-col flex-1 gap-3 min-h-0"
const settingsListClass = "flex-1 min-h-40 overflow-y-auto"

export {
    pageClass,
    pageCardClass,
    panelClass,
    panelListClass,
    panelRowClass,
    panelTileClass,
    panelHeaderClass,
    panelTitleClass,
    panelControlsClass,
    panelBodyClass,
    settingsTabClass,
    settingsListClass,
}
