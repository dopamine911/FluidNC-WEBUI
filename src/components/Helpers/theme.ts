/*
 theme.ts - daisyUI theme of the page (#44)

 The Theme setting (preferences.json "theme") names one of the daisyUI themes built into the page
 (src/style/tailwind.css). "default" means System: no data-theme, so daisyUI picks light or dark from the
 OS colour scheme. Any other value (an old theme pack such as "theme-purple.gz") also falls back to System.
*/

// Keep in step with the daisyUI plugin's themes in src/style/tailwind.css and the options in the
// preferences.json files
const themes = ["light", "dark", "corporate", "nord", "business", "dim"]

const applyTheme = (theme?: string): void => {
    const root = document.documentElement
    if (theme && themes.includes(theme)) root.dataset.theme = theme
    else delete root.dataset.theme
}

export { applyTheme }
