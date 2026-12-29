/*
 popover.ts - menus for browsers without popovers: before Chrome 114 and Firefox 125 (#83). Does nothing in others

 Only what the menus here use: popover="auto", popovertarget, showPopover(), hidePopover() and the toggle event. An open
 one has the attribute "open", which Tailwind's "open:" knows as well; src/style/tailwind.css shows and hides them.
*/

let current: HTMLElement | undefined
// gets the focus back
let opener: Element | null = null

const tell = (element: HTMLElement, newState: "open" | "closed"): void => {
    element.dispatchEvent(Object.assign(new Event("toggle"), { newState }))
}

const close = (): void => {
    const element = current
    current = undefined
    // it may be gone from the page already
    if (!element?.isConnected) return
    const hadFocus = element.contains(document.activeElement)
    element.removeAttribute("open")
    if (hadFocus && opener instanceof HTMLElement) opener.focus()
    tell(element, "closed")
}

const open = (element: HTMLElement): void => {
    if (current == element) return
    // one at a time
    close()
    opener = document.activeElement
    current = element
    element.setAttribute("open", "")
    tell(element, "open")
}

const targetOf = (event: Event): HTMLElement | null => {
    const button = event.target instanceof Element ? event.target.closest("[popovertarget]") : null
    return button && document.getElementById(button.getAttribute("popovertarget") ?? "")
}

const addPopovers = (): void => {
    if ("showPopover" in HTMLElement.prototype) return
    Object.assign(HTMLElement.prototype, {
        showPopover(this: HTMLElement) {
            open(this)
        },
        hidePopover(this: HTMLElement) {
            if (current == this) close()
        },
    })
    document.addEventListener("click", (event) => {
        const element = targetOf(event)
        if (!element) return
        if (current == element) close()
        else open(element)
    })
    // elsewhere; its own button closes it with the click
    document.addEventListener(
        "pointerdown",
        (event) => {
            if (!current || current.contains(event.target as Node) || targetOf(event) == current) return
            close()
        },
        true
    )
    document.addEventListener("keydown", ({ key }) => {
        if (key == "Escape") close()
    })
}

export { addPopovers }
