/*
 menu.ts - daisyUI dropdown menu classes (#31): the top navbar's extra pages, the panel menus and the
 dashboard's panel list. The wrapper is `tw:dropdown` (+ `tw:dropdown-end` to align right); the menu
 opens while focus is inside it.

 Never add a display utility to the list: daisyUI hides the closed menu with display:none, and a
 plain display utility would beat it (an invisible menu over the page).
 Plain list, not daisyUI's `menu` component (about 10 KB of CSS for what these lists need).
*/

const menuListClass =
    "tw:dropdown-content tw:z-300 tw:w-52 tw:max-h-[70vh] tw:overflow-y-auto tw:list-none tw:mx-0 tw:mb-0 tw:mt-1 tw:p-2 tw:bg-base-100 tw:rounded-box tw:shadow-sm"
const menuItemClass =
    "tw:flex tw:items-center tw:justify-between tw:gap-2 tw:px-3 tw:py-1.5 tw:rounded-field tw:cursor-pointer tw:hover:bg-base-200"
const menuDividerClass = "tw:my-1 tw:border-t tw:border-base-300"

export { menuListClass, menuItemClass, menuDividerClass }
