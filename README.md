# Nik's Hide NPC Names

![Foundry v14](https://img.shields.io/badge/Foundry-v14-orange)
[![Latest Downloads](https://img.shields.io/github/downloads/nschoenwald/niks-hide-npc-names/latest/module.zip?label=latest%20downloads)](https://github.com/nschoenwald/niks-hide-npc-names/releases/latest)
[![Total Downloads](https://img.shields.io/github/downloads/nschoenwald/niks-hide-npc-names/module.zip?label=total%20downloads)](https://github.com/nschoenwald/niks-hide-npc-names/releases)

**Nik's Hide NPC Names** hides the names of NPCs from players until you reveal them. Players see "Unknown Creature", or
any other name you choose, on the map, in the combat tracker and in chat. You always see the real names.

Based on [Hide NPC Names](https://github.com/ddbrown30/hide-npc-names) by Dan Brown (GPL v3), with bug fixes and better
performance. See [What's different from Hide NPC Names](#whats-different-from-hide-npc-names).

---

## Compatibility

- **Foundry VTT**: V14 (14.371 or newer)
- **Systems**: all. In D&D 5e, the target lists of attack and damage cards are covered too.
- **Languages**: English, German and Italian (by GregoryWarn). Texts which aren't translated are shown in English.
- **Hide NPC Names**: don't run both. Nik's Hide NPC Names turns itself off while the original is active.
- **[Nik's Token Tags](https://github.com/nschoenwald/niks-token-tags)**: the letters stay visible, so players see
  "Unknown Creature [A]" and "Unknown Creature [B]".
- **Token Action HUD Core**: adds an action that hides or shows the name of the selected NPC.

---

## Switching from Hide NPC Names

Deactivate Hide NPC Names and activate Nik's Hide NPC Names. When a GM logs in, the settings and the choices you made
for the actors in the world are copied over once. The data of Hide NPC Names stays untouched, so you can switch back.
Actors in compendiums aren't changed.

---

## Features

### What players see

- **Map:** the nameplate shows the replacement name. Numbers such as "(2)" stay, so several creatures can still be told
  apart.
- **Combat tracker:** the replacement name, also for combatants without a token.
- **Chat:** the name is replaced in the messages of the NPC and in messages that target it, including tooltips. With
  **Hide Parts** on, parts of the name are replaced too. Names of spells such as "Mage Armor" stay.
- **Pictures:** the window of a shown picture doesn't give away the name.

Characters and NPCs owned by a player are never hidden. An NPC that is hidden when you delete it stays hidden in old chat
messages.

**Not covered:** the Actors tab and the character sheet. Players who have at least Limited permission for an NPC see its
real name there.

### Transformations in D&D 5e

A hidden NPC stays hidden when it transforms and when it reverts, and so does the name of its form. If you hide or reveal
it during the transformation, that applies to the original too. A revealed NPC shows the name D&D 5e gives it, such as
"Old Marta (Wolf)". Hide its name first if players shouldn't know who the wolf is.

### Hiding and revealing

A mask button shows whether a name is hidden. Click it to hide or reveal the name, for everyone and at once, also in
older chat messages. It's in the combat tracker, on chat messages, in the Actors tab and on the Token HUD.

**Hide Name** in the header menu of an NPC's sheet opens the settings of that actor: always hidden, always revealed or
following the module settings, and a replacement name of its own.

A choice belongs to the actor, so it applies to all of its tokens. Without one, the disposition of each token decides.

---

## Settings

| Setting | Default | What it does |
|---|---|---|
| **Hide Hostile / Neutral / Secret Names** | On | Hides the names of NPCs whose token has this disposition |
| **Hide Friendly Names** | Off | The same for friendly NPCs |
| **Replacement Name** (one per disposition) | *empty* | What players see instead of the name. Empty shows "Unknown Creature" in the language of each player |
| **Hide Parts** | On | Also hides parts of a name in chat: "Green" and "Dragon" of an Ancient Green Dragon. Lower-case words stay |
| **Words to Keep** | of, the, a… | Words that Hide Parts doesn't hide when they stand alone |
| **Token Name Hidden Suffix** | (Hidden) | Added to hidden names on the map, only for the GM |
| **Show on Actors Tab**, **Show on Token HUD** | On | Where the mask button is shown |

Changes apply right away, without a reload.

---

## What's different from Hide NPC Names

- **Names in chat** are only replaced as whole words. Text of revealed NPCs is no longer changed.
- **Revealing an NPC** updates the combat tracker, chat, map and Actors tab right away, for everyone.
- **Combat tracker:** shows the token's name, and no longer shows the real name of combatants without a token.
- **D&D 5e attack cards** show the right target name to everyone, whoever attacked.
- **Better performance** with many tokens and long chat logs.
- Settings apply without a reload, and the German translation is complete.

The [changelog](CHANGELOG.md) has the full list.

---

## For developers

`game.modules.get("niks-hide-npc-names").api` has these functions:

- `getReplacementInfo(actor, name)` returns `{ displayName, replacementName, shouldReplace }`. `displayName` is what the
  current user may see. Also available as `game.hnn.getReplacementInfo`, like in the original.
- `isNameHidden(actor)` and `toggleNameHidden(actor)`.
- `registerTagProvider(actor => tag)` adds a tag such as "A" to the replacement names of creatures.

The hook `hideNPCNamesChatMessageUpdated(message, html)` runs after names were replaced in a chat message.

---

## Installation

In Foundry's **Add-on Modules** tab, click **Install Module** and paste this manifest URL:

```
https://github.com/nschoenwald/niks-hide-npc-names/releases/latest/download/module.json
```

---

## Credits and license

GNU General Public License v3, see [LICENSE](LICENSE). Hide NPC Names was created by
[Dan Brown](https://github.com/ddbrown30/hide-npc-names). The Italian translation is by GregoryWarn.

---

All modules by Nik, with what they do: **[nschoenwald.github.io](https://nschoenwald.github.io/)**
