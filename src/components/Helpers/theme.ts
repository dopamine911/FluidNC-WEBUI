/*
 theme.ts - daisyUI theme of the page (#44)

 The Theme setting (preferences.json "theme") names one of the daisyUI themes built into the page
 (src/style/tailwind.css). "default" means System: no data-theme, so daisyUI picks light or dark from the
 OS colour scheme. Any other value (an old theme pack such as "theme-purple.gz") also falls back to System,
 and knownTheme turns it into "default" when preferences are loaded or imported: the Theme field has no
 option for it, and a field in error hides the Interface tab's Save button.
*/

// Keep in step with the daisyUI plugin's themes in src/style/tailwind.css and the options in the
// preferences.json files
const themes = ["light", "dark", "corporate", "nord", "business", "dim"]

const isTheme = (theme: unknown): theme is string => typeof theme === "string" && themes.includes(theme)

// The stored Theme value if the page has that theme, otherwise "default" (System)
const knownTheme = (theme: unknown): string => (isTheme(theme) ? theme : "default")

const applyTheme = (theme?: string): void => {
    const root = document.documentElement
    if (isTheme(theme)) root.dataset.theme = theme
    else delete root.dataset.theme
}

export { applyTheme, knownTheme }
