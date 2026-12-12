# Changelog

All notable changes to this project will be documented in this file.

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
