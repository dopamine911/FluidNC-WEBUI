/*
 menu.ts - daisyUI dropdown menu classes (#31): the top navbar's extra pages, the panel menus and the
 dashboard's panel list. The wrapper is `dropdown` (+ `dropdown-end` to align right); the menu
 opens while focus is inside it.

 Never add a display utility to the list: daisyUI hides the closed menu with display:none, and a
 plain display utility would beat it (an invisible menu over the page).
 Plain list, not daisyUI's `menu` component (about 10 KB of CSS for what these lists need).
*/

const menuListClass =
    "dropdown-content z-300 w-52 max-h-[70vh] overflow-y-auto list-none mx-0 mb-0 mt-1 p-2 bg-base-100 rounded-box shadow-sm"
const menuItemClass =
    "flex items-center justify-between gap-2 px-3 py-1.5 mobile:py-2.5 rounded-field cursor-pointer hover:bg-base-200"
const menuDividerClass = "my-1 border-t border-base-300"

export { menuListClass, menuItemClass, menuDividerClass }
