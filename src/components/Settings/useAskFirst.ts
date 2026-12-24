/*
 useAskFirst.ts - asks before an action that replaces what is in the form, when there are changes that are not saved
*/
import { useModalsContext } from "../../contexts"
import { showConfirmationModal } from "../Modal"
import { T } from "../Translations"

// title: translation key of the action
const useAskFirst = (hasChanges: boolean) => {
    const { modals } = useModalsContext()
    return (title: string, action: () => void) => (): void => {
        if (!hasChanges) action()
        else
            showConfirmationModal({
                modals,
                title: T(title),
                content: T("S316"),
                button1: { cb: action, text: T("S27") },
                button2: { text: T("S28") },
            })
    }
}

export { useAskFirst }
