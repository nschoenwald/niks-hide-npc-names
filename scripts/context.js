/**
 * This module's context: ids, logging and cached setting reads for every file.
 * Other files import from here, never from `main.js`.
 *
 * @introduced v14.0.0
 */
import { createContext } from "./utils/create-context.js";

/** Id of the original Hide NPC Names module this one is forked from. */
export const LEGACY_ID = "hide-npc-names";

export const MODULE_NAME = "Nik's Hide NPC Names";

/** Actor flags. They have the same names as in the original module. */
export const FLAGS = {
    HIDDEN: "nameHiddenOverride",
    REPLACEMENT: "replacementNameOverride"
};

export const { MODULE_ID, log, getSetting } = createContext({ moduleId: "niks-hide-npc-names", label: MODULE_NAME });
