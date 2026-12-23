import type { FunctionalComponent, ComponentChildren, JSX } from "preact"
import { createContext } from "preact"
import { useContext, useState, useCallback, useMemo } from "preact/hooks"
import { generateUID, removeEntriesByIDs } from "../components/Helpers"

export type ToastType = "error" | "warning" | "success" | "notification"

// Type definitions
interface ToastContent {
    id?: string
    type: ToastType
    content: string | JSX.Element
}

interface Toast extends ToastContent {
    id: string
}

interface Notification extends Toast {
    time: string
}

interface ToastsContextValue {
    toasts: {
        toastList: Toast[]
        addToast: (toast: Omit<Toast, "id">) => void
        removeToast: (ids: string[]) => void
    }
    // every toast, oldest first, at most the last maxNotifications
    notifications: {
        list: Notification[]
        unread: number
        hasUnreadError: boolean
        markRead: () => void
        clear: () => void
    }
}

interface ToastsContextFn {
    toasts: {
        addToast: (toast: Omit<Toast, "id">) => void
        removeToast: (ids: string[]) => void
        toastList: Toast[]
    }
}

interface ToastsContextProviderProps {
    children: ComponentChildren
}

/*
 * Local const
 *
 */
const ToastsContext = createContext<ToastsContextValue | undefined>(undefined)
const useToastsContext = () => {
    const context = useContext(ToastsContext)
    if (!context) {
        throw new Error("useToastsContext must be used within a ToastsContextProvider")
    }
    return context
}

const useToastsContextFn: ToastsContextFn = {} as ToastsContextFn

const maxNotifications = 100
const nothingUnread = { count: 0, hasError: false }

const ToastsContextProvider: FunctionalComponent<ToastsContextProviderProps> = ({ children }) => {
    const [toasts, setToasts] = useState<Toast[]>([])
    const [notifications, setNotifications] = useState<Notification[]>([])
    const [unread, setUnread] = useState(nothingUnread)

    const addToast = useCallback((newToast: Omit<Toast, "id">) => {
        const id = generateUID()
        const now = new Date()
        const time = `${now.getHours().toString().padStart(2, "0")}:${now
            .getMinutes()
            .toString()
            .padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}`

        // from the previous state: two toasts can come before the next render
        setToasts((prev) => [...prev, { ...newToast, id }])
        setNotifications((prev) => [...prev, { ...newToast, id, time }].slice(-maxNotifications))
        setUnread(({ count, hasError }) => ({ count: count + 1, hasError: hasError || newToast.type == "error" }))
    }, [])

    const markRead = useCallback(() => setUnread(nothingUnread), [])

    const clearNotifications = useCallback(() => {
        setNotifications([])
        setUnread(nothingUnread)
    }, [])

    const removeToast = useCallback((uids: string[]) => {
        setToasts((prev) => [...removeEntriesByIDs(prev, uids)])
    }, [])

    useToastsContextFn.toasts = { addToast, removeToast, toastList: toasts }

    const store: ToastsContextValue = useMemo(
        () => ({
            toasts: { toastList: toasts, addToast, removeToast },
            notifications: {
                list: notifications,
                unread: unread.count,
                hasUnreadError: unread.hasError,
                markRead,
                clear: clearNotifications,
            },
        }),
        [toasts, notifications, unread, addToast, removeToast, markRead, clearNotifications]
    )

    return <ToastsContext.Provider value={store}>{children}</ToastsContext.Provider>
}

export { ToastsContextProvider, useToastsContext, useToastsContextFn }
export type { ToastsContextValue, ToastsContextFn, Toast, Notification, ToastContent }
