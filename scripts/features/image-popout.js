/**
 * Feature: Image Popouts
 * Description: Hides the name of an NPC in the window of its picture.
 *
 * @introduced v14.0.0
 */
import { getRealNames, getReplacementBase, isNameHidden } from "../names.js";
import { replaceNames } from "../censor.js";
import { getToggleLabel } from "../toggle-button.js";

export function initImagePopout() {
    Hooks.on("renderImagePopout", onRenderImagePopout);
}

function onRenderImagePopout(app) {
    const { uuid } = app.options;
    const document = uuid ? fromUuidSync(uuid, { strict: false }) : null;
    const actor = document instanceof TokenDocument ? document.actor : document;
    if (!(actor instanceof Actor) || !isNameHidden(actor)) return;

    const title = app.element.querySelector(".window-title");
    if (game.user.isGM) {
        if (!title || title.querySelector(".nhnn-hidden-icon")) return;
        const icon = window.document.createElement("i");
        icon.className = "fa-solid fa-mask nhnn-hidden-icon";
        icon.ariaLabel = getToggleLabel(actor);
        icon.dataset.tooltip = "";
        title.append(" ", icon);
        return;
    }

    const replacement = getReplacementBase(actor);
    // The whole title, which can be any name the GM gave the picture. It is empty if players may not see it.
    if (title?.textContent.trim()) {
        const image = app.element.querySelector("img, video");
        if (image?.alt === title.textContent) image.alt = replacement;
        if (image?.ariaLabel === title.textContent) image.ariaLabel = replacement;
        title.textContent = replacement;
    }
    replaceNames(app.element, getRealNames(actor).filter(name => name !== replacement), replacement);
}
