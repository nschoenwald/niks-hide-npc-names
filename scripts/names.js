/**
 * Decides whether an NPC's name is hidden, and what is shown instead.
 *
 * The choice of the GM belongs to the base actor (its flags). Without one, the setting for the disposition of the token
 * counts, or of the prototype token if there is no token. Actors owned by a player are never hidden, and GMs always see
 * the real name.
 *
 * `getDisplayName` runs for every read of a token or combatant name, so it leaves as early as possible.
 *
 * @introduced v14.0.0
 * @updated v14.1.0 - The disposition of the token counts; deleted actors stay hidden
 */
import { FLAGS, MODULE_ID, getSetting } from "./context.js";
import { getDeletedActor } from "./deleted-creatures.js";

/** Setting key parts by disposition value. */
const DISPOSITIONS = { [-2]: "Secret", [-1]: "Hostile", 0: "Neutral", 1: "Friendly" };

/** What Foundry ("Goblin (2)") and Nik's Token Tags ("Goblin [A]") add to a name. It stays visible. */
const NUMBERING = /(?:\s\(\d+\))?(?:\s\[[A-Z]\])?$/;

/** @type {Set<(actor: Actor) => string|null>} */
const tagProviders = new Set();

/**
 * Public API for modules that tell creatures apart by a tag, e.g. the letters of Nik's Token Tags. The tag is added to
 * the replacement name if the creature's real name doesn't end with one in square brackets.
 * @param {(actor: Actor) => string|null} provider   Returns the tag without brackets, e.g. "A". It runs for every
 *                                                   read of a hidden name, so it has to be fast.
 */
export function registerTagProvider(provider) {
    tagProviders.add(provider);
}

/** The numbering and tag of a creature, e.g. " (2) [A]". */
function getNumbering(actor, realName) {
    const numbering = realName.match(NUMBERING)?.[0] ?? "";
    if (numbering.endsWith("]")) return numbering;
    // Providers expect a document, not the stand-in for a deleted actor
    if (!(actor instanceof Actor)) return numbering;
    for (const provider of tagProviders) {
        const tag = provider(actor);
        if (tag) return `${numbering} [${tag}]`;
    }
    return numbering;
}

/**
 * The world actor of a token actor, else the actor itself (also if the world actor was deleted).
 * @param {Actor|null} actor
 * @returns {Actor|null}
 */
export function getBaseActor(actor) {
    return (actor?.isToken ? actor.token?.baseActor : null) ?? actor ?? null;
}

/** An actor in the world, or the stand-in for a deleted one whose name is hidden. */
export function findActor(id) {
    return game.actors.get(id) ?? getDeletedActor(id);
}

/** The choices the GM made for this actor. */
export function getOverrides(actor) {
    return getBaseActor(actor)?.flags?.[MODULE_ID] ?? {};
}

/**
 * The disposition that counts for an actor.
 * @param {Actor} actor
 * @param {TokenDocument|null} [token]  Its token. Only needed for linked actors, which don't know their token.
 */
export function getDisposition(actor, token) {
    return (token ?? actor.token)?.disposition ?? getBaseActor(actor).prototypeToken?.disposition;
}

/** The disposition part of the setting keys, e.g. "Hostile". Unknown values count as hostile. */
const getDispositionKey = (actor, token) => DISPOSITIONS[getDisposition(actor, token)] ?? "Hostile";

/** Whether names of this disposition are hidden by default. */
export function isHiddenByDefault(actor, token) {
    return !!getSetting(`hide${getDispositionKey(actor, token)}Names`);
}

/** The replacement name for this disposition. */
export function getDefaultReplacement(actor, token) {
    const stored = getSetting(`${getDispositionKey(actor, token).toLowerCase()}NameReplacement`);
    return stored?.trim() || _loc("NHNN.defaults.replacement");
}

/** Whether the actor is marked as hidden, without looking at who owns it. */
function isMarkedHidden(actor, token) {
    const override = getOverrides(actor)[FLAGS.HIDDEN];
    return typeof override === "boolean" ? override : isHiddenByDefault(actor, token);
}

/**
 * Whether an actor's name is hidden from players.
 * @param {Actor|null} actor
 * @param {TokenDocument|null} [token]
 * @returns {boolean}
 */
export function isNameHidden(actor, token) {
    return !!actor && isMarkedHidden(actor, token) && !actor.hasPlayerOwner;
}

/** The replacement name without numbering. */
export function getReplacementBase(actor, token) {
    return getOverrides(actor)[FLAGS.REPLACEMENT]?.trim() || getDefaultReplacement(actor, token);
}

/** Split a name into the name itself and its numbering. */
export function splitNumbering(name) {
    const numbering = name.match(NUMBERING)?.[0] ?? "";
    return [name.slice(0, name.length - numbering.length).trim(), numbering];
}

/** A name without its numbering. */
export const stripNumbering = (name) => splitNumbering(name)[0];

/**
 * The replacement name, with the numbering of the real name.
 * @param {Actor} actor
 * @param {string} [name]    The real name. Defaults to the token's.
 * @param {TokenDocument|null} [token]
 * @returns {string}
 */
export function getReplacementName(actor, name, token) {
    const real = name || getRealTokenName(token ?? actor.token) || "";
    return getReplacementBase(actor, token) + getNumbering(actor, real);
}

/**
 * The name the current user may see.
 * @param {Actor|null} actor
 * @param {string} name       The real name
 * @param {TokenDocument|null} [token]
 * @returns {string}
 */
export function getDisplayName(actor, name, token) {
    if (!name || !actor || !game.user || game.user.isGM) return name;
    return isNameHidden(actor, token) ? getReplacementName(actor, name, token) : name;
}

/**
 * The name the current user may see for a token. The token's own actor is only looked up if the name could be hidden,
 * because that builds the actor of an unlinked token.
 * @param {TokenDocument} token
 * @param {string} name          The real name
 * @returns {string}
 */
export function getTokenDisplayName(token, name) {
    if (!name || !game.user || game.user.isGM) return name;
    const baseActor = token.baseActor;
    if (!baseActor) return getDisplayName(getDeletedActor(token.actorId), name, token);
    if (!isMarkedHidden(baseActor, token)) return name;
    return getDisplayName(token.actor, name, token);
}

/** A token's real name, whoever is asking. */
export function getRealTokenName(token) {
    return token?.__name ?? token?.name;
}

/**
 * Every real name an actor goes by, without numbering.
 * @param {Actor} actor
 * @returns {string[]}
 */
export function getRealNames(actor) {
    const baseActor = getBaseActor(actor);
    const names = [getRealTokenName(actor.token), actor.name, baseActor.name, getRealTokenName(baseActor.prototypeToken)];
    return [...new Set(names.filter(Boolean).map(stripNumbering).filter(Boolean))];
}

/**
 * Public API, with the same result as in the original module.
 * @param {Actor} actor
 * @param {string} [defaultName]  The real name, if it isn't the token's or the actor's
 * @returns {{displayName: string, replacementName: string, shouldReplace: boolean}}
 */
export function getReplacementInfo(actor, defaultName) {
    if (!actor) return { displayName: defaultName ?? "", replacementName: "", shouldReplace: false };
    const name = defaultName ?? getRealTokenName(actor.token) ?? actor.name;
    return {
        displayName: getDisplayName(actor, name),
        replacementName: getReplacementName(actor, name),
        shouldReplace: isNameHidden(actor)
    };
}

/**
 * Show a hidden name, or hide a shown one.
 * @param {Actor|null} actor
 * @param {TokenDocument|null} [token]
 */
export async function toggleNameHidden(actor, token) {
    if (!actor) return;
    await getBaseActor(actor).setFlag(MODULE_ID, FLAGS.HIDDEN, !isNameHidden(actor, token));
}
