/**
 * Feature: Chat Messages
 * Description: Hides the names of NPCs in the messages players see: the speaker, and every creature the message names
 * as a target. GMs get a button on the messages of NPCs.
 *
 * Creatures are found by the UUIDs a message carries in its HTML. That covers the target lists of D&D 5e, the hit and
 * save cards of midi-qol and the cards of Call of Cthulhu without knowing their layout.
 *
 * @introduced v14.0.0
 */
import { getBaseActor, getDisplayName, getRealNames, getReplacementBase, isNameHidden, stripNumbering } from "../names.js";
import { replaceNames } from "../censor.js";
import { createToggleButton } from "../toggle-button.js";

const UUID_ATTRIBUTES = ["data-uuid", "data-actor-uuid", "data-token-uuid", "data-target-uuid", "data-midi-token-uuid"];
const UUID_SELECTOR = [...UUID_ATTRIBUTES.map(name => `[${name}]`), "target-pill option"].join(", ");

/** UUIDs of actors and tokens in the world, not those of items or effects on them. */
const CREATURE_UUID = /(?:^|\.)(?:Actor|Token)\.[^.]+$/;

/** @type {WeakMap<ChatMessage, Set<string>>} The base actors in each rendered message */
const actorsByMessage = new WeakMap();

export function initChat() {
    Hooks.on("preCreateChatMessage", keepRealAlias);
    // D&D 5e changes the message after Foundry's hook
    if (game.system.id === "dnd5e") Hooks.on("dnd5e.renderChatMessage", onRenderMessage);
    else Hooks.on("renderChatMessageHTML", onRenderMessage);
}

/** Find the actor of an actor or token UUID. */
function resolveCreature(uuid) {
    if (!uuid || !CREATURE_UUID.test(uuid)) return null;
    try {
        const document = fromUuidSync(uuid, { strict: false });
        if (document instanceof TokenDocument) return { actor: document.actor, token: document };
        if (document instanceof Actor) return { actor: document, token: document.token };
    } catch { /* not a valid UUID */ }
    return null;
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
    const getActor = () => ChatMessage.getSpeakerActor(message.speaker);
    const actor = getActor();
    if (!actor) return;
    actorsByMessage.set(message, new Set([getBaseActor(actor).id]));
    if (actor.hasPlayerOwner || html.querySelector(".nhnn-chat-toggle")) return;
    const sender = html.querySelector(".message-sender") ?? html.querySelector("header")?.firstElementChild;
    sender?.prepend(createToggleButton(getActor, ["nhnn-chat-toggle"]));
}

/* -------------------------------------------- */
/*  Players                                     */
/* -------------------------------------------- */

function hideNames(message, html) {
    /** @type {Map<Actor, string[]>} Further names by actor */
    const creatures = new Map();
    const speaker = ChatMessage.getSpeakerActor(message.speaker);
    if (speaker) creatures.set(speaker, message.speaker.alias ? [stripNumbering(message.speaker.alias)] : []);
    for (const uuid of getUuids(message, html)) {
        const creature = resolveCreature(uuid);
        if (!creature?.actor) continue;
        const names = creatures.get(creature.actor) ?? [];
        // The token of a linked actor can have a name of its own
        if (creature.token) names.push(stripNumbering(creature.token.__name ?? ""));
        creatures.set(creature.actor, names);
    }

    let changed = false;
    const baseIds = new Set();
    for (const [actor, names] of creatures) {
        baseIds.add(getBaseActor(actor).id);
        if (!isNameHidden(actor)) continue;
        const replacement = getReplacementBase(actor);
        const hidden = new Set([...names, ...getRealNames(actor)]);
        hidden.delete("");
        hidden.delete(replacement);
        replaceNames(html, [...hidden], replacement);
        changed = true;
    }
    actorsByMessage.set(message, baseIds);

    // Same name as in the original module, for modules that use it
    if (changed) Hooks.callAll("hideNPCNamesChatMessageUpdated", message, html);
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
            const name = token ? token.name : getDisplayName(actor, actor.name);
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
 * @param {string} [baseActorId]
 */
export function refreshMessages(baseActorId) {
    for (const message of game.messages) {
        if (!message.logged) continue;
        if (baseActorId && !actorsByMessage.get(message)?.has(baseActorId)) continue;
        ui.chat.updateMessage(message);
        // Messages in their own window
        for (const app of Object.values(message.apps)) app.render();
    }
}
