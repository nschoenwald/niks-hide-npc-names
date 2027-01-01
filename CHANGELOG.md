# Changelog

All notable changes to this project will be documented in this file.

## [14.1.1] - 2027-01-01

### Fixed
- **Transformations (D&D 5e):** if you hide or reveal an NPC while it is transformed, your choice stays when it reverts. Before, NPCs with linked tokens went back to the earlier choice, which could show a hidden name.
- **Transformations (D&D 5e):** chat no longer shows the name of a hidden NPC's form, or its name from before the transformation, in messages that target it.
- **Transformations (D&D 5e):** numbers and letters stay visible on transformed NPCs, as in "Unknown Creature (2)".

## [14.1.0] - 2026-12-22

### Added
- **Deleted NPCs:** an NPC that was hidden when you deleted it stays hidden in old chat messages and on tokens that are left. NPCs you had revealed stay revealed. This works for NPCs deleted from this version on.

### Changed
- **Disposition:** the disposition of the token on the map now counts, not only that of the prototype token. If you turn a hostile token friendly, its name follows the setting for friendly NPCs. NPCs you hid or revealed yourself stay that way.
- **Hide Parts** leaves lower-case words alone, so "8 fire damage" by a Fire Elemental stays readable.
- **Spell names** stay in chat: a hidden Mage still casts "Mage Armor".
- **Replacement Name** settings are empty by default, and each player sees the default text in their own language.

### Fixed
- **Chat and pictures:** a replacement name that shares a word with the real name no longer appears twice, as in "Masked Masked Cultist".
- **Chat:** messages with several hidden NPCs no longer mix up their names.
- **Tooltips** with formatted text no longer break when a tag or an icon has the same name as an NPC.
- **Chat:** GMs see the real name of an NPC in target lists created by a player, and so does everyone after you reveal it.
- **Pictures:** open picture windows change right away when you hide or reveal a name.

## [14.0.0] - 2026-12-12

First release of Nik's Hide NPC Names, a fork of Hide NPC Names 1.4.2 by Dan Brown.

### Added
- **Switching from Hide NPC Names:** settings and the choices made for actors are copied over once. The data of Hide NPC Names stays as it was.
- **Words to Keep:** choose which small words "Hide Parts" leaves alone, for example "the" and "of".
- **Nik's Token Tags:** the letters stay visible, so players see "Unknown Creature [A]".
- Complete German translation.

### Changed
- **Better performance:** hidden names no longer slow down moving tokens and changes of vision, and chat messages are only changed where a name appears.
- **Settings** apply right away, without a reload.
- **Hide Name window:** "Default" and an empty replacement name now follow the module settings, also when you change them later.

### Fixed
- **Chat:** names are only replaced as whole words, so a hidden "Ant" no longer changes "giant". Text of revealed NPCs stays as it is.
- **Chat:** hidden names are also replaced in messages that target the NPC.
- **Combat tracker:** names no longer disappear after you reveal an NPC, and the tracker shows the token's name instead of the actor's.
- **Combat tracker:** combatants without a token no longer show players their real name.
- **D&D 5e attack cards:** GMs see the real name of a target and players the replacement, whoever attacked.
- **Revealing or hiding an NPC**, changing its disposition or its owner now updates the map, chat, tracker and Actors tab for everyone.
- **Actors tab:** the mask button is always up to date, also in a pop-out window, and no longer appears twice.
- **Replacement names** can contain any characters, including "$".
- **Token Action HUD:** no more errors when no token or several tokens are selected, and the icon is no longer missing.
