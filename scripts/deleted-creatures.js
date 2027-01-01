/**
 * Remembers deleted NPCs whose names were hidden. Their names still appear in old chat messages and on tokens that are
 * left, and nothing else says that they are hidden. NPCs that were revealed aren't remembered, so they stay revealed.
 *
 * The active GM stores them in a hidden world setting. Every client also remembers them itself right away, because the
 * setting arrives later.
 *
 * The forms of transformed creatures (D&D 5e) are remembered even if they were revealed: they are deleted when the
 * creature reverts, and old messages still have their names. Whether those are hidden is up to the original actor.
 *
 * @introduced v14.1.0
 * @updated v14.1.1 - Forms of transformed creatures
 */
import { FLAGS, MODULE_ID, getSetting } from "./context.js";
import { getOriginalId, getPreviousName, isLooksOnly } from "./forms.js";
import { findActor, getOverrides, getRealTokenName, isNameHidden } from "./names.js";

const SETTING = "deletedCreatures";

/** The setting is sent as a whole, so it only keeps the newest entries. */
const MAX_ACTORS = 500;
const MAX_TOKENS = 500;

/** @type {{actors: Object<string, object>, tokens: Object<string, object>}} Deleted since this client started */
const recent = { actors: {}, tokens: {} };

const isStoring = () => !!game.users.activeGM?.isSelf;

const find = (type, id) => recent[type][id] ?? getSetting(SETTING)?.[type]?.[id] ?? null;

export function initDeletedCreatures() {
    Hooks.on("deleteActor", onDeleteActor);
    Hooks.on("deleteToken", token => rememberTokens([token]));
    // Foundry doesn't call the hook for the tokens of a deleted scene
    Hooks.on("deleteScene", scene => rememberTokens(scene.tokens));
}

export function registerDeletedCreatures() {
    game.settings.register(MODULE_ID, SETTING, {
        scope: "world", config: false, type: Object, default: { actors: {}, tokens: {} }
    });
}

function onDeleteActor(actor) {
    if (actor.pack || actor.isToken || actor.hasPlayerOwner) return;
    const isHidden = isNameHidden(actor);
    const original = getOriginalId(actor);
    if (!isHidden && !original) return;
    recent.actors[actor.id] = {
        name: actor.name,
        tokenName: getRealTokenName(actor.prototypeToken),
        disposition: actor.prototypeToken?.disposition,
        replacement: getOverrides(actor)[FLAGS.REPLACEMENT] ?? "",
        ...(original && { original, looksOnly: isLooksOnly(actor), revealed: !isHidden })
    };
    store();
}

/** Which actor a token belonged to. The UUID of a token in a message doesn't say that. */
function rememberTokens(tokens) {
    let changed = false;
    for (const token of tokens) {
        const { actorId, baseActor } = token;
        if (token.pack || !actorId || (baseActor ? baseActor.hasPlayerOwner : !findActor(actorId))) continue;
        const previousName = getPreviousName(token);
        recent.tokens[token.id] = {
            actorId, name: getRealTokenName(token), disposition: token.disposition,
            ...(previousName && { previousName, looksOnly: isLooksOnly(token.actor) })
        };
        changed = true;
    }
    if (changed) store();
}

/** Several tokens deleted together only need one update. */
const store = foundry.utils.debounce(async () => {
    if (!isStoring()) return;
    const stored = getSetting(SETTING) ?? {};
    const newest = (type, max) => Object.fromEntries(
        Object.entries({ ...stored[type], ...recent[type] }).slice(-max)
    );
    try {
        await game.settings.set(MODULE_ID, SETTING, {
            actors: newest("actors", MAX_ACTORS),
            // Only messages need the tokens
            tokens: game.messages.size ? newest("tokens", MAX_TOKENS) : {}
        });
    } catch (err) {
        console.warn("Nik's Hide NPC Names | Deleted NPCs couldn't be stored.", err);
    }
}, 250);

/**
 * A stand-in for a deleted actor whose name is hidden, with the properties `names.js` reads.
 * @param {string} id
 * @returns {object|null}
 */
export function getDeletedActor(id) {
    const entry = id ? find("actors", id) : null;
    if (!entry || entry.revealed) return null;
    return {
        id,
        name: entry.name,
        hasPlayerOwner: false,
        prototypeToken: { name: entry.tokenName, disposition: entry.disposition },
        flags: { [MODULE_ID]: { [FLAGS.HIDDEN]: true, [FLAGS.REPLACEMENT]: entry.replacement } }
    };
}

/** The id of the actor a deleted actor was a form of. */
export function getOriginalOfDeleted(id) {
    return id ? find("actors", id)?.original : undefined;
}

/**
 * The deleted forms of an actor.
 * @param {string} originalId
 * @returns {{name: string, looksOnly: boolean}[]}
 */
export function getDeletedForms(originalId) {
    if (game.system.id !== "dnd5e") return [];
    const entries = { ...getSetting(SETTING)?.actors, ...recent.actors };
    return Object.values(entries).filter(({ original }) => original && (original === originalId));
}

/**
 * What is known about a deleted token. `names.js` takes it in place of a token.
 * @param {string} id
 * @returns {{actorId: string, name: string, disposition: number}|null}
 */
export function getDeletedToken(id) {
    return id ? find("tokens", id) : null;
}
