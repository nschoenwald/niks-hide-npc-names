/**
 * Shows changed names everywhere, on every client.
 *
 * @introduced v14.0.0
 * @updated v14.1.0 - Also after a token's disposition changed or an actor was deleted, and in open picture windows
 */
import { MODULE_ID } from "./context.js";
import { getBaseActor, getCreatureId } from "./names.js";
import { refreshDirectoryButton } from "./features/actor-directory.js";
import { refreshMessages } from "./features/chat.js";
import { refreshCombatTracker } from "./features/combat-tracker.js";
import { refreshImagePopouts } from "./features/image-popout.js";
import { refreshNameplates } from "./features/nameplates.js";

export function initRefresh() {
    Hooks.on("updateActor", (actor, changes) => {
        if (!affectsName(changes)) return;
        const baseActor = getBaseActor(actor);
        refreshNameplates(actor);
        refreshMessages(getCreatureId(baseActor));
        refreshCombatTracker(baseActor.id);
        refreshImagePopouts(baseActor.id);
        refreshDirectoryButton(baseActor);
    });

    Hooks.on("updateToken", (token, changes) => {
        if (!("disposition" in changes)) return;
        token.object?.renderFlags.set({ refreshNameplate: true });
        refreshMessages(getCreatureId(token.baseActor) ?? token.actorId);
        refreshImagePopouts(token.actorId);
        if (ui.combat?.viewed?.combatants.some(c => c.tokenId === token.id)) ui.combat.render();
    });

    // Tokens and combatants that are left lose their actor
    Hooks.on("deleteActor", (actor) => {
        if (actor.pack || actor.isToken) return;
        for (const token of canvas.tokens?.placeables ?? []) {
            if (token.document.actorId === actor.id) token.renderFlags.set({ refreshNameplate: true });
        }
        if (ui.combat?.viewed?.combatants.some(c => c.actorId === actor.id)) ui.combat.render();
    });
}

/** Whether an actor update can change who sees which name. */
function affectsName(changes) {
    return (MODULE_ID in (changes.flags ?? {}))
        || ("ownership" in changes)
        || foundry.utils.hasProperty(changes, "prototypeToken.disposition");
}

/** After a changed setting. Several settings saved together only need one refresh. */
export const refreshAll = foundry.utils.debounce(() => {
    if (!game.ready) return;
    refreshNameplates();
    refreshMessages();
    refreshCombatTracker();
    refreshImagePopouts();
    ui.actors?.render();
}, 100);
