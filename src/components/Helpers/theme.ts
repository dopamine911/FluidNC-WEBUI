/*
 theme.ts - daisyUI theme of the page (#44, #48)

 The Theme setting (preferences.json "theme") names one of the daisyUI themes built into the page
 (src/style/tailwind.css). "default" means System: no data-theme, so daisyUI picks light or dark from the
 OS colour scheme. Any other value (an old theme pack such as "theme-purple.gz") also falls back to System,
 and knownTheme turns it into "default" when preferences are loaded or imported: the Theme field has no
 option for it, and a field in error hides the Interface tab's Save button.

 The top bar's light/dark switch (#48) stores "light" or "dark" in this browser's localStorage
 ("themeOverride"); it wins over the Theme setting on this browser only, so no click writes to the
 controller's flash. Choosing a Theme in Settings clears it and shows that theme at once; Save keeps it. When the browser blocks site storage,
 touching localStorage throws: that means "no override", and the switch then only changes the open page.
*/

// Keep in step with the daisyUI plugin's themes in src/style/tailwind.css and the options in the
// preferences.json files
const themes = ["light", "dark", "corporate", "nord", "business", "dim"]
const overrideKey = "themeOverride"

const isTheme = (theme: unknown): theme is string => typeof theme === "string" && themes.includes(theme)

// The stored Theme value if the page has that theme, otherwise "default" (System)
const knownTheme = (theme: unknown): string => (isTheme(theme) ? theme : "default")

const themeOverride = (): string | null => {
    try {
        const value = localStorage.getItem(overrideKey)
        return value == "light" || value == "dark" ? value : null
    } catch {
        return null
    }
}

const clearThemeOverride = (): void => {
    try {
        localStorage.removeItem(overrideKey)
    } catch {
        // storage blocked: there is no override to clear
    }
}

// Sets data-theme on the page and on the extension frames (they copy it once when they load)
const setPageTheme = (theme: string | null): void => {
    for (const doc of [document, ...[...document.querySelectorAll("iframe")].map((f) => f.contentDocument)]) {
        if (!doc) continue
        if (theme) doc.documentElement.dataset.theme = theme
        else delete doc.documentElement.dataset.theme
    }
    // for the top bar's sun/moon icons
    window.dispatchEvent(new Event("themechange"))
}

// theme: the Theme setting; the browser's override wins
const applyTheme = (theme?: string): void => {
    setPageTheme(themeOverride() ?? (isTheme(theme) ? theme : null))
}

// A theme chosen in Settings: the newest choice counts, so the top bar's override goes. Choosing the value the field
// already shows is no change event; for that case the field has a button while there is an override
const chooseTheme = (theme: string): void => {
    clearThemeOverride()
    applyTheme(theme)
}

// Is the page dark now? daisyUI themes set color-scheme, so this also covers System and the dark themes
const isDarkPage = (): boolean => getComputedStyle(document.documentElement).colorScheme == "dark"

// Top bar switch: the opposite of what the page shows now, kept in this browser
const toggleThemeOverride = (): void => {
    const next = isDarkPage() ? "light" : "dark"
    try {
        localStorage.setItem(overrideKey, next)
    } catch {
        // storage blocked: switch the open page anyway, without remembering it
    }
    setPageTheme(next)
}

export { applyTheme, chooseTheme, themeOverride, knownTheme, clearThemeOverride, isDarkPage, toggleThemeOverride }
