/** Transformations of D&D 5e, with the names and flags `Actor5e#transformInto` and `#revertOriginalForm` write. */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { MODULE_ID, addActor, addToken, deleteActor, deleteToken, renderChat, setSetting } from "./environment.js";
import { initDeletedCreatures } from "../scripts/deleted-creatures.js";
import { defineDocumentNames } from "../scripts/document-names.js";
import { initChat } from "../scripts/features/chat.js";
import { parseTransformedName } from "../scripts/forms.js";
import { getCreatureId, isNameHidden, toggleNameHidden, updateOverrides } from "../scripts/names.js";
import { registerSettings } from "../scripts/settings.js";

registerSettings();
defineDocumentNames();
initDeletedCreatures();
initChat(); // Before the system is set, for the hook of the tests
game.system.id = "dnd5e";

beforeEach(async () => {
    game.actors.clear();
    game.scenes.clear();
    game.user.isGM = false;
    await setSetting("hideParts", false);
});

const text = (html, speaker) => renderChat(html, speaker).textContent;
const target = (id, name) => text(`<p data-uuid="Scene.s.Token.${id}">${name}</p>`);

/** The actor ids differ per test, because deleted actors are remembered. */
function addForm(original, id, name, keep = []) {
    const form = addActor({ id, name, flags: { ...original.flags[MODULE_ID] } });
    form.flags.dnd5e = { isPolymorphed: true, originalActor: original.id, transformOptions: { keep } };
    return form;
}

const previous = (name) => ({ flags: { dnd5e: { previousTokenData: { name } } } });

test("names of transformed creatures are taken apart", () => {
    const parse = (name) => parseTransformedName(name, "Goblin");
    assert.deepEqual(parse("Goblin (2) (Dire Wolf)"), { numbering: " (2)", suffix: " (Dire Wolf)", forms: ["Dire Wolf"] });
    assert.deepEqual(parse("Goblin (Wolf) (Bat)").forms, ["Wolf", "Bat"]);
    assert.deepEqual(parse("Goblin (Wolf (Summoned))").forms, ["Wolf (Summoned)"]);
    assert.equal(parse("Goblin [A] (Wolf) [B]").numbering, " [B]");
    assert.equal(parse("Goblin (2)"), null);
    assert.equal(parse("Goblin Boss (Wolf)"), null);
});

test("numbers and letters stay after a transformation", () => {
    addActor({ id: "n", name: "Goblin" });
    const name = (before, now) => addToken({ id: "n1", actorId: "n", name: now, disposition: -1, ...previous(before) }).name;
    assert.equal(name("Goblin (2)", "Goblin (2) (Dire Wolf)"), "Unknown Creature (2)");
    assert.equal(name("Goblin [A]", "Goblin [A] (Dire Wolf)"), "Unknown Creature [A]");
    assert.equal(name("Goblin", "Goblin (Dire Wolf) [A]"), "Unknown Creature [A]");
    assert.equal(name("Goblin", "Goblin (Dire Wolf)"), "Unknown Creature");
});

for (const hideParts of [false, true]) {
    test(`chat hides the names before and after, Hide Parts ${hideParts ? "on" : "off"}`, async () => {
        await setSetting("hideParts", hideParts);
        addActor({ id: "c", name: "Goblin" });
        const token = addToken({ id: "c1", actorId: "c", name: "Grik (2) (Dire Wolf)", disposition: -1, ...previous("Grik (2)") });
        const expected = "Unknown Creature (2), Unknown Creature (2), Unknown Creature, a dire wolf, Unknown Creature";
        const sentence = "Grik (2) (Dire Wolf), Grik (2), Dire Wolf, a dire wolf, Goblin";
        assert.equal(target("c1", sentence), expected);
        assert.equal(text(sentence, { scene: "s", token: "c1", actor: "c", alias: "Grik (2)" }), expected);
        // D&D 5e replaces the token when the creature reverts
        deleteToken(token);
        assert.equal(target("c1", sentence), expected);
    });
}

test("the word for a changed appearance isn't a name", () => {
    const actor = addActor({ id: "l", name: "Goblin" });
    actor.flags.dnd5e = { transformOptions: { keep: ["self"] } };
    addToken({ id: "l1", actorId: "l", name: "Goblin (Appearance)", disposition: -1, ...previous("Goblin") });
    assert.equal(target("l1", "Goblin (Appearance) changes. Appearance"), "Unknown Creature changes. Appearance");
});

test("a name with brackets is no transformation", () => {
    addActor({ id: "b", name: "Guard" });
    addToken({ id: "b1", actorId: "b", name: "Guard (Captain)", disposition: -1 });
    assert.equal(target("b1", "Guard (Captain), Captain"), "Unknown Creature, Captain");
});

test("the GM's choice applies to the original and its forms", async () => {
    const original = addActor({ id: "o", name: "Strahd", flags: { nameHiddenOverride: false } });
    const other = addActor({ id: "x", name: "Rahadin" });
    const form = addForm(original, "f", "Strahd (Bat)");
    const second = addForm(original, "f2", "Strahd (Bat) (Wolf)");
    assert.equal(getCreatureId(form), "o");
    await toggleNameHidden(form);
    for (const actor of [original, form, second]) assert.equal(isNameHidden(actor), true);
    assert.deepEqual(other.flags[MODULE_ID], {});
    await toggleNameHidden(original);
    for (const actor of [original, form, second]) assert.equal(isNameHidden(actor), false);
    await updateOverrides(second, { nameHiddenOverride: _del, replacementNameOverride: "Count" });
    assert.deepEqual(original.flags[MODULE_ID], { replacementNameOverride: "Count" });
});

test("a linked creature stays hidden in chat during and after its form", () => {
    const original = addActor({ id: "r", name: "Strahd" });
    const form = addForm(original, "rf", "Strahd (Bat)");
    const token = addToken({ id: "r1", actorId: "rf", name: "Count (Bat)", disposition: -1, ...previous("Count") });
    const sentence = "Strahd (Bat), Count (Bat), Strahd, Count, Bat";
    const expected = Array(5).fill("Unknown Creature").join(", ");
    assert.equal(target("r1", sentence), expected);

    Object.assign(token, { actorId: "r", name: "Count", flags: {} });
    deleteActor(form);
    assert.equal(target("r1", sentence), expected);
    // Messages without a token follow the original
    const speaker = { actor: "rf", alias: "Strahd (Bat)" };
    assert.equal(text("Strahd (Bat)", speaker), "Unknown Creature");
    original.flags[MODULE_ID].nameHiddenOverride = false;
    assert.equal(text("Strahd (Bat)", speaker), "Strahd (Bat)");
});

test("the form of a revealed creature is hidden if the creature is hidden later", () => {
    const original = addActor({ id: "v", name: "Strahd", flags: { nameHiddenOverride: false } });
    deleteActor(addForm(original, "vf", "Strahd (Bat)"));
    addToken({ id: "v1", actorId: "v", name: "Strahd", disposition: -1 });
    assert.equal(target("v1", "Strahd (Bat)"), "Strahd (Bat)");
    original.flags[MODULE_ID].nameHiddenOverride = true;
    assert.equal(target("v1", "Strahd (Bat)"), "Unknown Creature");
});

test("forms of players' characters are never hidden or remembered", () => {
    const original = addActor({ id: "h", name: "Lia", playerOwned: true });
    const form = addForm(original, "hf", "Lia (Wolf)");
    form.hasPlayerOwner = true;
    addToken({ id: "h1", actorId: "hf", name: "Lia (Wolf)", disposition: 1, ...previous("Lia") });
    assert.equal(target("h1", "Lia (Wolf)"), "Lia (Wolf)");
    deleteActor(form);
    assert.equal(game.settings.get(MODULE_ID, "deletedCreatures").actors.hf, undefined);
});
