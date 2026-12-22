import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
    MODULE_ID, addActor, addToken, deleteActor, deleteToken, renderChat, setSetting
} from "./environment.js";
import { getParts } from "../scripts/censor.js";
import { getDeletedActor, initDeletedCreatures } from "../scripts/deleted-creatures.js";
import { defineDocumentNames } from "../scripts/document-names.js";
import { initChat } from "../scripts/features/chat.js";
import { initImagePopout } from "../scripts/features/image-popout.js";
import { getReplacementInfo, isNameHidden } from "../scripts/names.js";
import { migrateDefaults, registerSettings } from "../scripts/settings.js";

registerSettings();
defineDocumentNames();
initDeletedCreatures();
initChat();
initImagePopout();

beforeEach(async () => {
    game.actors.clear();
    game.scenes.clear();
    game.user.isGM = false;
    await setSetting("hideParts", true);
});

const text = (html, speaker, message) => renderChat(html, speaker, message).textContent;

test("a replacement name isn't replaced again", () => {
    addActor({ id: "a", name: "Cultist Leader", flags: { replacementNameOverride: "Masked Cultist" } });
    const speaker = { actor: "a", alias: "Cultist Leader" };
    assert.equal(text("Masked Cultist hits. Cultist Leader, the Leader", speaker),
        "Masked Cultist hits. Masked Cultist, the Masked Cultist");
});

test("several creatures are replaced in one pass", () => {
    addActor({ id: "a", name: "Goblin" });
    addActor({ id: "b", name: "Creature Keeper" });
    assert.equal(text('<p data-uuid="Actor.a">Goblin</p>, <p data-uuid="Actor.b">Creature Keeper</p>'),
        "Unknown Creature, Unknown Creature");
});

test("a real name is hidden even if it is another creature's replacement name", () => {
    addActor({ id: "a", name: "Goblin Boss", flags: { replacementNameOverride: "Goblin" } });
    addActor({ id: "b", name: "Goblin" });
    assert.equal(text('<p data-uuid="Actor.a">Goblin Boss</p>, <p data-uuid="Actor.b">Goblin</p>'),
        "Goblin, Unknown Creature");
});

test("parts of names keep their case, full names match in any case", () => {
    addActor({ id: "a", name: "Fire Elemental" });
    assert.equal(text("8 fire damage. FIRE ELEMENTAL! Elementals, fire elemental", { actor: "a", alias: "Fire Elemental" }),
        "8 fire damage. Unknown Creature! Unknown Creatures, Unknown Creature");
});

test("lower-case names are hidden at the start of a sentence too", () => {
    addActor({ id: "a", name: "goblin boss" });
    assert.equal(text("Goblin and goblin", { actor: "a", alias: "goblin boss" }), "Unknown Creature and Unknown Creature");
});

test("only whole words are replaced, and Hide Parts can be off", async () => {
    addActor({ id: "a", name: "Red Ant" });
    const speaker = { actor: "a", alias: "Red Ant" };
    assert.equal(text("A giant Ant", speaker), "A giant Unknown Creature");
    await setSetting("hideParts", false);
    assert.equal(text("Red Ant, an Ant", speaker), "Unknown Creature, an Ant");
});

test("names of spells stay, unless they are possessive", () => {
    const spell = (name) => ({ type: "spell", name });
    addActor({ id: "a", name: "Mage", items: [spell("Mage Armor"), spell("Mage's Ruin"), { type: "weapon", name: "Mage Staff" }] });
    assert.equal(text("Mage casts Mage Armor, Mage's Ruin with Mage Staff", { actor: "a", alias: "Mage" }),
        "Unknown Creature casts Mage Armor, Unknown Creature's Ruin with Unknown Creature Staff");
});

test("an error in a system's message doesn't show the name", () => {
    addActor({ id: "a", name: "Mage" });
    const message = { getAssociatedItem: () => { throw new Error("broken"); } };
    assert.equal(text("Mage", { actor: "a", alias: "Mage" }, message), "Unknown Creature");
});

test("tags in tooltips stay intact", () => {
    addActor({ id: "a", name: "Strong Dragon", flags: { replacementNameOverride: "A <b> & $&" } });
    const tooltip = '<strong>Strong Dragon</strong> <i class="fa-solid fa-Dragon"></i>';
    const element = document.createElement("div");
    element.innerHTML = "<p>x</p>";
    element.firstChild.dataset.tooltip = tooltip;
    const rendered = renderChat(element.innerHTML, { actor: "a", alias: "Strong Dragon" });
    assert.equal(rendered.firstChild.dataset.tooltip,
        '<strong>A &lt;b&gt; &amp; $&amp;</strong> <i class="fa-solid fa-Dragon"></i>');
});

test("plain tooltips are escaped, and untouched ones aren't rewritten", () => {
    addActor({ id: "a", name: "Vecna", flags: { replacementNameOverride: "<b>" } });
    const html = renderChat('<p data-tooltip="Vecna" title="Vecna"></p><p data-tooltip="a & b"></p>', { actor: "a", alias: "Vecna" });
    assert.equal(html.children[0].dataset.tooltip, "&lt;b&gt;");
    assert.equal(html.children[0].title, "<b>");
    assert.equal(html.children[1].dataset.tooltip, "a & b");
});

test("deleted NPCs stay hidden, revealed ones stay revealed", async () => {
    const hidden = addActor({ id: "a", name: "Vecna" });
    const shown = addActor({ id: "b", name: "Bob", flags: { nameHiddenOverride: false } });
    const token = addToken({ id: "t", actorId: "a", name: "Vecna (2)", disposition: -1 });
    deleteActor(hidden);
    deleteActor(shown);
    assert.equal(text("Vecna", { actor: "a", alias: "Vecna" }), "Unknown Creature");
    assert.equal(text("Bob", { actor: "b", alias: "Bob" }), "Bob");
    assert.equal(token.name, "Unknown Creature (2)");
    game.user.isGM = true;
    assert.equal(token.name, "Vecna (2)");
    assert.ok(game.settings.get(MODULE_ID, "deletedCreatures").actors.a);
    assert.equal(getDeletedActor("b"), null);
});

test("targets stay hidden after their token was deleted", () => {
    addActor({ id: "a", name: "Goblin" });
    const token = addToken({ id: "t2", actorId: "a", name: "Snarl", disposition: -1 });
    deleteToken(token);
    assert.equal(text('<p data-uuid="Scene.s.Token.t2">Snarl</p>'), "Unknown Creature");
    assert.equal(text('<p data-uuid="Scene.s.Token.gone.Actor.a">Goblin</p>'), "Unknown Creature");
    assert.equal(text('<p data-uuid="Compendium.x.y.Actor.a">Goblin</p>'), "Goblin");
});

test("the disposition of a deleted token still counts", () => {
    addActor({ id: "a", name: "Guard", disposition: 1 });
    const speaker = { scene: "s", token: "t3", actor: "a", alias: "Guard" };
    assert.equal(text("Guard", speaker), "Guard");
    deleteToken(addToken({ id: "t3", actorId: "a", name: "Guard", disposition: -1 }));
    assert.equal(text("Guard", speaker), "Unknown Creature");
});

test("the disposition of the token counts, the choice of the GM comes first", () => {
    const actor = addActor({ id: "a", name: "Guard" });
    const token = addToken({ id: "t", actorId: "a", name: "Guard", disposition: 1 });
    assert.equal(token.name, "Guard");
    assert.equal(isNameHidden(actor), true);
    assert.equal(isNameHidden(actor, token), false);
    assert.equal(text("Guard", { scene: "s", token: "t", actor: "a", alias: "Guard" }), "Guard");
    actor.flags[MODULE_ID].nameHiddenOverride = true;
    assert.equal(token.name, "Unknown Creature");
});

test("stored replacement names become real ones for those who may see them", () => {
    const actor = addActor({ id: "a", name: "Goblin" });
    addToken({ id: "t", actorId: "a", name: "Goblin (3)", disposition: -1 });
    const card = '<div class="chat-card" data-uuid="Scene.s.Token.t">Unknown Creature'
        + '<b data-uuid="Scene.s.Token.t"> Unknown Creature (3) </b></div>';
    assert.equal(text(card), "Unknown Creature Unknown Creature (3) ");
    game.user.isGM = true;
    assert.equal(text(card), "Unknown Creature Goblin (3) ");
    game.user.isGM = false;
    actor.flags[MODULE_ID].nameHiddenOverride = false;
    assert.equal(text(card), "Unknown Creature Goblin (3) ");
});

test("characters of players are never hidden", () => {
    const actor = addActor({ id: "p", name: "Hero", playerOwned: true });
    assert.equal(getReplacementInfo(actor).displayName, "Hero");
    deleteActor(actor);
    assert.equal(getDeletedActor("p"), null);
});

test("picture windows hide the name, and show it after revealing", () => {
    const actor = addActor({ id: "a", name: "Cultist Leader", flags: { replacementNameOverride: "Masked Cultist" } });
    const element = document.createElement("div");
    const app = { options: { uuid: "Actor.a" }, element, title: "Cultist Leader" };
    element.innerHTML = '<h1 class="window-title">Cultist Leader</h1><img alt="Cultist Leader">';
    Hooks.callAll("renderImagePopout", app);
    Hooks.callAll("renderImagePopout", app);
    assert.equal(element.querySelector("h1").textContent, "Masked Cultist");
    assert.equal(element.querySelector("img").alt, "Masked Cultist");
    actor.flags[MODULE_ID].nameHiddenOverride = false;
    Hooks.callAll("renderImagePopout", app);
    assert.equal(element.querySelector("h1").textContent, "Cultist Leader");
});

test("a stored default replacement name is emptied once", async () => {
    game.user.isActiveGM = true;
    await setSetting("hostileNameReplacement", "Unknown Creature");
    await setSetting("secretNameReplacement", "Shadow");
    await migrateDefaults();
    assert.equal(game.settings.get(MODULE_ID, "hostileNameReplacement"), "");
    assert.equal(game.settings.get(MODULE_ID, "secretNameReplacement"), "Shadow");
    await setSetting("hostileNameReplacement", "Unknown Creature");
    await migrateDefaults();
    assert.equal(game.settings.get(MODULE_ID, "hostileNameReplacement"), "Unknown Creature");
    await setSetting("hostileNameReplacement", "");
});

test("small words don't count as parts of a name", () => {
    assert.deepEqual(getParts("Strahd von Zarovich", new Set()), ["Strahd", "Strahd von", "von Zarovich", "Zarovich"]);
});
