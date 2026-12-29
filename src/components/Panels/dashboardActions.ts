/*
 dashboardActions.ts - what the menu of a card can do to the dashboard around it: show only this card, or open the layout
 editor. The dashboard provides it (pages/dashboard); outside of the dashboard there is none and the menu leaves it out.
*/
import { createContext } from "preact"
import { useContext } from "preact/hooks"

interface DashboardActions {
    // id of the only card that is shown, under the top bar: Quick Stop and the alarm banner stay in view. The browser's
    // own full screen would cover them
    fullCard: string | undefined
    // undefined: all cards again
    showOnly: (id: string | undefined) => void
    editLayout: () => void
}

const DashboardActionsContext = createContext<DashboardActions | undefined>(undefined)

const useDashboardActions = (): DashboardActions | undefined => useContext(DashboardActionsContext)

// A card that another page asked for before the dashboard was shown for the first time: until then it has no cards
let cardForStart: string | undefined
const openCardAtStart = (id: string): void => {
    cardForStart = id
}
const takeCardForStart = (): string | undefined => {
    const id = cardForStart
    cardForStart = undefined
    return id
}

export { DashboardActionsContext, openCardAtStart, takeCardForStart, useDashboardActions }
