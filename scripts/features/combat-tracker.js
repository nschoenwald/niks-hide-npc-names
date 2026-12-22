/**
 * Feature: Combat Tracker
 * Description: Adds a button to the names of NPCs for the GM. Players see the replacement name without any help,
 * through the combatant's `name`.
 *
 * @introduced v14.0.0
 */
import { createToggleButton } from "../toggle-button.js";

export function initCombatTracker() {
    Hooks.on("renderCombatTracker", onRenderCombatTracker);
}

function onRenderCombatTracker(app, html) {
    const combat = app.viewed;
    if (!game.user.isGM || !combat) return;
    for (const li of html.querySelectorAll("li[data-combatant-id]")) {
        const combatant = combat.combatants.get(li.dataset.combatantId);
        const actor = combatant?.actor;
        if (!actor || actor.hasPlayerOwner || li.querySelector(".nhnn-toggle")) continue;
        const name = li.querySelector(".token-name .name") ?? li.querySelector(".token-name")?.firstElementChild;
        name?.append(createToggleButton(() => combatant));
    }
}

/** Foundry renders the tracker by itself if an actor with a token in the combat changes. */
export function refreshCombatTracker(baseActorId) {
    const combatants = ui.combat?.viewed?.combatants;
    if (combatants?.some(c => !baseActorId || (!c.token && (c.actorId === baseActorId)))) ui.combat.render();
}
