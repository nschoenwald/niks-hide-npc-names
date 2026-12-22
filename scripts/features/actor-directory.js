/**
 * Feature: Actors Tab
 * Description: Adds a button to the NPCs in the Actors tab for the GM.
 *
 * @introduced v14.0.0
 */
import { getSetting } from "../context.js";
import { createToggleButton, updateToggleButton } from "../toggle-button.js";

export function initActorDirectory() {
    Hooks.on("renderActorDirectory", onRenderActorDirectory);
}

function onRenderActorDirectory(app, html) {
    if (!game.user.isGM || !getSetting("showOnActorDirectory")) return;
    for (const li of html.querySelectorAll("li[data-entry-id]")) {
        const { entryId } = li.dataset;
        const actor = game.actors.get(entryId);
        if (!actor || actor.hasPlayerOwner || li.querySelector(".nhnn-toggle")) continue;
        li.append(createToggleButton(() => ({ actor: game.actors.get(entryId) })));
    }
}

/**
 * Foundry doesn't render the directory for changed flags, so update the button in the tab and its pop-out.
 * @param {Actor} baseActor
 */
export function refreshDirectoryButton(baseActor) {
    for (const app of [ui.actors, ui.actors?.popout]) {
        const button = app?.element?.querySelector(`li[data-entry-id="${baseActor.id}"] .nhnn-toggle`);
        if (button) updateToggleButton(button, baseActor);
    }
}
