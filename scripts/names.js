/**
 * Decides whether an NPC's name is hidden, and what is shown instead.
 *
 * The state belongs to the base actor: its flags, else the setting for the disposition of its prototype token.
 * Actors owned by a player are never hidden, and GMs always see the real name.
 *
 * `getDisplayName` runs for every read of a token or combatant name, so it leaves as early as possible.
 *
 * @introduced v14.0.0
 */
import { FLAGS, MODULE_ID, getSetting } from "./context.js";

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

/** The disposition part of the setting keys, e.g. "Hostile". Unknown values count as hostile. */
function getDispositionKey(baseActor) {
    return DISPOSITIONS[baseActor.prototypeToken?.disposition] ?? "Hostile";
}

/** Whether names of this actor's disposition are hidden by default. */
export function isHiddenByDefault(baseActor) {
    return !!getSetting(`hide${getDispositionKey(baseActor)}Names`);
}

/** The replacement name for this actor's disposition. */
export function getDefaultReplacement(baseActor) {
    const stored = getSetting(`${getDispositionKey(baseActor).toLowerCase()}NameReplacement`);
    return stored?.trim() || _loc("NHNN.defaults.replacement");
}

/** Whether the actor is marked as hidden, without looking at who owns it. */
function isMarkedHidden(baseActor) {
    const override = baseActor.flags?.[MODULE_ID]?.[FLAGS.HIDDEN];
    return typeof override === "boolean" ? override : isHiddenByDefault(baseActor);
}

/**
 * Whether an actor's name is hidden from players.
 * @param {Actor|null} actor
 * @returns {boolean}
 */
export function isNameHidden(actor) {
    const baseActor = getBaseActor(actor);
    return !!baseActor && isMarkedHidden(baseActor) && !actor.hasPlayerOwner;
}

/** The replacement name without numbering. */
export function getReplacementBase(actor) {
    const baseActor = getBaseActor(actor);
    return baseActor.flags?.[MODULE_ID]?.[FLAGS.REPLACEMENT]?.trim() || getDefaultReplacement(baseActor);
}

/** Split a name into the name itself and its numbering. */
export function stripNumbering(name) {
    return name.replace(NUMBERING, "").trim();
}

/**
 * The replacement name, with the numbering of the real name.
 * @param {Actor} actor
 * @param {string} [name]    The real name. Defaults to the token's.
 * @returns {string}
 */
export function getReplacementName(actor, name) {
    const real = name || getRealTokenName(actor.token) || "";
    return getReplacementBase(actor) + getNumbering(actor, real);
}

/**
 * The name the current user may see.
 * @param {Actor|null} actor
 * @param {string} name       The real name
 * @returns {string}
 */
export function getDisplayName(actor, name) {
    if (!name || !actor || !game.user || game.user.isGM) return name;
    return isNameHidden(actor) ? getReplacementName(actor, name) : name;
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
    if (baseActor && !isMarkedHidden(baseActor)) return name;
    return getDisplayName(token.actor, name);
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
 */
export async function toggleNameHidden(actor) {
    if (!actor) return;
    await getBaseActor(actor).setFlag(MODULE_ID, FLAGS.HIDDEN, !isNameHidden(actor));
}
