/**
 * Feature: Chat Messages
 * Description: Hides the names of NPCs in the messages players see: the speaker, and every creature the message names
 * as a target. GMs get a button on the messages of NPCs.
 *
 * Creatures are found by the UUIDs a message carries in its HTML. That covers the target lists of D&D 5e, the hit and
 * save cards of midi-qol and the cards of Call of Cthulhu without knowing their layout.
 *
 * @introduced v14.0.0
 * @updated v14.1.0 - All names are replaced in one pass; deleted NPCs stay hidden; names of spells stay; names stored by
 *                    a player's client are shown correctly to the GM and after revealing
 * @updated v14.1.1 - Names of transformed creatures (D&D 5e)
 */
import {
    findActor, getCreatureId, getCreatureNames, getDisplayName, getReplacementBase, isNameHidden
} from "../names.js";
import { splitNumbering } from "../forms.js";
import { replaceNames } from "../censor.js";
import { getDeletedToken } from "../deleted-creatures.js";
import { createToggleButton } from "../toggle-button.js";

const UUID_ATTRIBUTES = ["data-uuid", "data-actor-uuid", "data-token-uuid", "data-target-uuid", "data-midi-token-uuid"];
const UUID_ELEMENTS = UUID_ATTRIBUTES.map(name => `[${name}]`).join(", ");
const UUID_SELECTOR = `${UUID_ELEMENTS}, target-pill option`;

/** Elements around the text of a whole message. Their UUID is the speaker's, but other creatures appear in them. */
const MESSAGE_CONTAINERS = ".message, .message-content, .chat-card";

/** UUIDs of actors and tokens in the world, not those of items or effects on them. */
const CREATURE_UUID = /(?:^|\.)(?:Actor|Token)\.[^.]+$/;

/** @type {WeakMap<ChatMessage, Set<string>>} The creatures in each rendered message (`getCreatureId`) */
const actorsByMessage = new WeakMap();

export function initChat() {
    Hooks.on("preCreateChatMessage", keepRealAlias);
    // D&D 5e changes the message after Foundry's hook
    if (game.system.id === "dnd5e") Hooks.on("dnd5e.renderChatMessage", onRenderMessage);
    else Hooks.on("renderChatMessageHTML", onRenderMessage);
}

/**
 * @typedef {object} Creature
 * @property {Actor} actor              Or the stand-in for a deleted one
 * @property {TokenDocument|object} [token]   Or what is known about a deleted one
 * @property {string} [name]            The real name of the token
 */

/**
 * Find the creature of an actor or token UUID.
 * @returns {Creature|null}
 */
function resolveCreature(uuid) {
    if (!uuid || !CREATURE_UUID.test(uuid)) return null;
    try {
        const document = fromUuidSync(uuid, { strict: false });
        if (document instanceof TokenDocument) {
            const actor = document.actor ?? findActor(document.actorId);
            return actor ? { actor, token: document, name: document.__name } : null;
        }
        if (document instanceof Actor) return { actor: document, token: document.token, name: document.token?.__name };
    } catch { /* not a valid UUID */ }
    return resolveDeleted(uuid);
}

/** The creature of a UUID whose token or actor was deleted. */
function resolveDeleted(uuid) {
    if (uuid.startsWith("Compendium.")) return null;
    const token = getDeletedToken(uuid.match(/(?:^|\.)Token\.([^.]+)/)?.[1]);
    const actor = findActor(uuid.match(/(?:^|\.)Actor\.([^.]+)$/)?.[1] ?? token?.actorId);
    return actor ? { actor, token, name: token?.name } : null;
}

/** @returns {Creature|null} */
function getSpeaker({ speaker }) {
    const actor = ChatMessage.getSpeakerActor(speaker) ?? findActor(speaker.actor);
    if (!actor) return null;
    const token = game.scenes.get(speaker.scene)?.tokens.get(speaker.token) ?? getDeletedToken(speaker.token);
    return { actor, token, name: speaker.alias };
}

/**
 * Messages created by a player would store the replacement name of an NPC as the speaker, also for the GM and after the
 * name is revealed. Store the real one, it is hidden when the message is shown.
 */
function keepRealAlias(message) {
    if (game.user.isGM) return;
    const { scene, token: tokenId, alias } = message.speaker;
    const token = game.scenes.get(scene)?.tokens.get(tokenId);
    if (!token?.__name || (token.__name === alias) || (token.name !== alias)) return;
    message.updateSource({ speaker: { alias: token.__name } });
}

/**
 * @param {ChatMessage} message
 * @param {HTMLElement} html
 */
function onRenderMessage(message, html) {
    restoreNames(html);
    updateTargetNames(html);
    for (const element of html.querySelectorAll("recorded-targets")) {
        // D&D 5e fills this list later, when the message comes into view
        element.addEventListener("recorded-targets:build", () => updateTargetNames(element));
    }

    if (game.user.isGM) addButton(message, html);
    else hideNames(message, html);
}

/* -------------------------------------------- */
/*  GM                                          */
/* -------------------------------------------- */

function addButton(message, html) {
    const getCreature = () => {
        const actor = ChatMessage.getSpeakerActor(message.speaker);
        return actor ? { actor, token: getSpeaker(message).token } : null;
    };
    const actor = getCreature()?.actor;
    if (!actor) return;
    actorsByMessage.set(message, new Set([getCreatureId(actor)]));
    if (actor.hasPlayerOwner || html.querySelector(".nhnn-chat-toggle")) return;
    const sender = html.querySelector(".message-sender") ?? html.querySelector("header")?.firstElementChild;
    sender?.prepend(createToggleButton(getCreature, ["nhnn-chat-toggle"]));
}

/* -------------------------------------------- */
/*  Players                                     */
/* -------------------------------------------- */

function hideNames(message, html) {
    const creatures = [getSpeaker(message), ...Array.from(getUuids(message, html), resolveCreature)].filter(Boolean);
    actorsByMessage.set(message, new Set(creatures.map(({ actor }) => getCreatureId(actor))));

    /** @type {Map<Actor, import("../censor.js").HiddenName>} */
    const hidden = new Map();
    for (const { actor, token, name } of creatures) {
        if (!isNameHidden(actor, token)) continue;
        // The tokens of a linked actor can have names of their own
        const found = getCreatureNames(actor, token, name);
        const known = hidden.get(actor);
        if (!known) hidden.set(actor, { ...found, replacement: getReplacementBase(actor, token) });
        else for (const key of ["names", "suffixes", "forms"]) known[key] = [...new Set([...known[key], ...found[key]])];
    }
    if (!hidden.size) return;

    const hiddenNames = [...hidden.values()];
    replaceNames(html, hiddenNames, getSpellNames(message, creatures, hiddenNames));

    // Same name as in the original module, for modules that use it
    Hooks.callAll("hideNPCNamesChatMessageUpdated", message, html);
}

/**
 * The names of the spells in a message that share a word with a hidden name, e.g. "Mage Armor" for a Mage. Only spells:
 * their names are common, while the name of an item or a feature can belong to its owner ("Blade of Strahd"). The same
 * goes for a spell with the whole name or a genitive of it ("Strahd's Curse").
 */
function getSpellNames(message, creatures, hiddenNames) {
    const getWords = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
    const allNames = hiddenNames.flatMap(({ names, forms }) => [...names, ...forms]);
    const words = new Set(allNames.flatMap(getWords));
    const longNames = allNames.filter(name => /\s/.test(name))
        .map(name => name.toLowerCase());
    const givesAwayName = (spell) => longNames.some(name => spell.includes(name))
        || [...spell.matchAll(/([\p{L}\p{N}]+)['’]/gu)].some(([, word]) => words.has(word));
    const spells = new Set();
    const add = (item) => {
        if ((item?.type !== "spell") || !getWords(item.name).some(word => words.has(word))) return;
        if (!givesAwayName(item.name.toLowerCase())) spells.add(item.name);
    };
    for (const { actor } of creatures) {
        for (const item of actor.items ?? []) add(item);
    }
    // D&D 5e: also scrolls and spells that were removed from the actor
    try {
        add(message.getAssociatedItem?.());
    } catch { /* The names have to be hidden anyway */ }
    return [...spells].sort();
}

/** The UUIDs of all creatures in a message. */
function getUuids(message, html) {
    const uuids = new Set();
    for (const element of html.querySelectorAll(UUID_SELECTOR)) {
        if (element.tagName === "OPTION") uuids.add(element.value);
        for (const attribute of UUID_ATTRIBUTES) uuids.add(element.getAttribute(attribute));
    }

    // Savage Worlds
    const { swade, "betterrolls-swade2": betterRolls } = message.flags;
    for (const target of Array.isArray(swade?.targets) ? swade.targets : []) uuids.add(target?.uuid);
    for (const id of betterRolls?.br_data?.target_ids ?? []) {
        uuids.add(id);
        uuids.add(canvas.tokens?.get(id)?.document.uuid);
    }
    return uuids;
}

/* -------------------------------------------- */
/*  Everyone                                    */
/* -------------------------------------------- */

/**
 * A message created by a player's client can contain replacement names in its stored text. Show the real name to those
 * who may see it: GMs, and everyone after the name was revealed. Only for elements that belong to one creature and only
 * show its name, because the same replacement name in a sentence can mean another creature.
 */
function restoreNames(html) {
    for (const element of html.querySelectorAll(UUID_ELEMENTS)) {
        if (element.matches(MESSAGE_CONTAINERS) || element.querySelector(UUID_SELECTOR)) continue;
        const uuid = UUID_ATTRIBUTES.map(name => element.getAttribute(name)).find(value => CREATURE_UUID.test(value ?? ""));
        const creature = resolveCreature(uuid);
        if (!creature) continue;
        const { actor, token } = creature;
        if (!game.user.isGM && isNameHidden(actor, token)) continue;
        const realName = creature.name || actor.name;
        const replacement = getReplacementBase(actor, token);
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode;
            const text = node.data.trim();
            if (!text || (text === realName) || (splitNumbering(text)[0] !== replacement)) continue;
            node.data = node.data.replace(text, () => realName);
        }
    }
}

/* -------------------------------------------- */
/*  D&D 5e                                      */
/* -------------------------------------------- */

/**
 * D&D 5e stores the target names the attacker saw: a GM would read "Unknown Creature", and players the real name if a
 * GM attacked. Show the name the current user may see instead.
 */
function updateTargetNames(root) {
    for (const pill of root.querySelectorAll("target-pill")) {
        const label = pill.querySelector("label");
        const options = pill.querySelectorAll("option");
        for (const option of options) {
            const creature = resolveCreature(option.value);
            if (!creature) continue;
            const { actor, token } = creature;
            const name = (token instanceof TokenDocument) ? token.name : getDisplayName(actor, creature.name || actor.name, token);
            const stored = option.textContent;
            if (!name || (name === stored)) continue;
            option.textContent = name;
            if (!label) continue;
            // Grouped targets: "Goblin × 3"
            if (options.length === 1) label.textContent = name;
            else if (stored) label.textContent = label.textContent.replace(stored, () => name);
        }
    }
}

/* -------------------------------------------- */
/*  Updates                                     */
/* -------------------------------------------- */

/**
 * Render the messages in the chat log again, all of them or those with one actor.
 * @param {string} [creatureId]     See `getCreatureId`
 */
export function refreshMessages(creatureId) {
    for (const message of game.messages) {
        if (!message.logged) continue;
        const actorIds = actorsByMessage.get(message);
        if (creatureId ? !actorIds?.has(creatureId) : !hasNPC(actorIds)) continue;
        ui.chat.updateMessage(message);
        // Messages in their own window
        for (const app of Object.values(message.apps)) app.render();
    }
}

/** Whether one of the actors isn't owned by a player. Other messages never change. */
function hasNPC(actorIds) {
    return !!actorIds && [...actorIds].some(id => !game.actors.get(id)?.hasPlayerOwner);
}
