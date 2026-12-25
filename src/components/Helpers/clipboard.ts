/*
 clipboard.ts - copies text, also on a page without HTTPS

 navigator.clipboard exists only on secure pages, and the controller serves plain HTTP. There the old command still works.
*/
const copyText = async (text: string): Promise<boolean> => {
    if (navigator.clipboard) {
        try {
            await navigator.clipboard.writeText(text)
            return true
        } catch {
            // no permission: the old way may still work
        }
    }
    const field = document.createElement("textarea")
    field.value = text
    // in view and focusable, but not visible: a hidden field cannot be copied from
    field.style.position = "fixed"
    field.style.opacity = "0"
    document.body.append(field)
    field.select()
    const isCopied = document.execCommand("copy")
    field.remove()
    return isCopied
}

export { copyText }
