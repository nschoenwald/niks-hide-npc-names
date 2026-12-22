/**
 * Entry point: registers the settings, the name getters and the features.
 *
 * @introduced v14.0.0
 * @updated v14.1.0 - Deleted NPCs
 */
import { LEGACY_ID, MODULE_ID, MODULE_NAME } from "./context.js";
import { initDeletedCreatures } from "./deleted-creatures.js";
import { defineDocumentNames } from "./document-names.js";
import { initActorDirectory } from "./features/actor-directory.js";
import { initActorSheet } from "./features/actor-sheet.js";
import { initChat } from "./features/chat.js";
import { initCombatTracker } from "./features/combat-tracker.js";
import { initImagePopout } from "./features/image-popout.js";
import { initNameplates } from "./features/nameplates.js";
import { initTokenActionHUD } from "./features/token-action-hud.js";
import { initTokenHUD } from "./features/token-hud.js";
import { migrateFromLegacy } from "./migration.js";
import { getReplacementInfo, isNameHidden, registerTagProvider, toggleNameHidden } from "./names.js";
import { initRefresh } from "./refresh.js";
import { migrateDefaults, registerSettings } from "./settings.js";

/** The module stays off while the original Hide NPC Names is active, since both would replace the same names. */
const isLegacyActive = () => !!game.modules.get(LEGACY_ID)?.active;

Hooks.once("init", () => {
    if (isLegacyActive()) return;
    const api = { getReplacementInfo, isNameHidden, toggleNameHidden, registerTagProvider };
    game.modules.get(MODULE_ID).api = api;
    // Modules made for the original find its API here
    game.hnn = { ...game.hnn, getReplacementInfo };

    defineDocumentNames();
    // Before the refresh: both use the same hook
    initDeletedCreatures();
    initRefresh();
    initActorDirectory();
    initActorSheet();
    initChat();
    initCombatTracker();
    initImagePopout();
    initNameplates();
    initTokenHUD();
    initTokenActionHUD();
});

Hooks.once("i18nInit", () => {
    if (!isLegacyActive()) registerSettings();
});

Hooks.once("ready", async () => {
    if (!isLegacyActive()) {
        await migrateFromLegacy();
        await migrateDefaults();
        return;
    }
    console.warn(`${MODULE_NAME} | Turned off because the original Hide NPC Names is active.`);
    if (game.user.isGM) ui.notifications.warn("NHNN.notifications.legacyActive", { localize: true, permanent: true });
});
