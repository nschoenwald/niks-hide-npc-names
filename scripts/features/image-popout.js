/**
 * Feature: Image Popouts
 * Description: Hides the name of an NPC in the window of its picture.
 *
 * @introduced v14.0.0
 * @updated v14.1.0 - Open windows follow when a name is hidden or revealed; a replacement name isn't replaced again
 */
import { getBaseActor, getRealNames, getReplacementBase, isNameHidden, stripNumbering } from "../names.js";
import { replaceNames } from "../censor.js";
import { getToggleLabel } from "../toggle-button.js";

export function initImagePopout() {
    Hooks.on("renderImagePopout", onRenderImagePopout);
}

function getCreature(app) {
    const { uuid } = app.options;
    const document = uuid ? fromUuidSync(uuid, { strict: false }) : null;
    if (document instanceof TokenDocument) return { actor: document.actor, token: document };
    return document instanceof Actor ? { actor: document, token: document.token } : null;
}

function onRenderImagePopout(app) {
    const { actor, token } = getCreature(app) ?? {};
    if (!actor) return;
    const isHidden = isNameHidden(actor, token);
    const title = app.element.querySelector(".window-title");
    title?.querySelector(".nhnn-hidden-icon")?.remove();

    if (game.user.isGM) {
        if (!title || !isHidden) return;
        const icon = window.document.createElement("i");
        icon.className = "fa-solid fa-mask nhnn-hidden-icon";
        icon.ariaLabel = getToggleLabel(actor, token);
        icon.dataset.tooltip = "";
        title.append(" ", icon);
        return;
    }

    // Foundry only writes the title once. It is empty if players may not see it.
    const realTitle = app.title;
    if (!isHidden) {
        if (title && (title.textContent !== realTitle)) title.textContent = realTitle;
        return;
    }
    const replacement = getReplacementBase(actor, token);
    const names = getRealNames(actor);
    if (token?.__name) names.push(stripNumbering(token.__name));
    replaceNames(app.element, [{ names, replacement }]);
    // The whole title is hidden, because it can be any name the GM gave the picture
    if (!realTitle?.trim()) return;
    if (title) title.textContent = replacement;
    const image = app.element.querySelector("img, video");
    if (image?.hasAttribute("alt")) image.setAttribute("alt", replacement);
    if (image?.hasAttribute("aria-label")) image.setAttribute("aria-label", replacement);
}

/**
 * Render the open windows again, all of them or those of one actor.
 * @param {string} [baseActorId]
 */
export function refreshImagePopouts(baseActorId) {
    for (const app of foundry.applications.instances.values()) {
        if (!(app instanceof foundry.applications.apps.ImagePopout)) continue;
        const actor = getCreature(app)?.actor;
        if (actor && (!baseActorId || (getBaseActor(actor).id === baseActorId))) app.render();
    }
}
