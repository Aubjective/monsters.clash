# Monsters Clash

An adventure auto-battle RPG. Select a Character, travel with automatic companions, summon Monsters using Player SP, and advance through increasingly difficult maps.

## Structure
- `characters.json`: Character and associated equipment catalog.
- `equipment/characters/`: individual Character definitions.
- `assets/characters/`: Character artwork and HP bars.
- `modules/characters/upgrades.js`: authoritative Character and companion battle attributes and in-run upgrades.
- `progression.json`: Player EXP, AP, CSAI conversion and journey rules.
- `monsters/`: summonable and enemy monster definitions.

Player AP is shared across Characters. Existing character IDs are preserved for save compatibility. Giant is the default Character; its Small Giants accompany it automatically.

## Design standards
- [Character, Trait, Skill and Sprite Rules](docs/character_rules.md): agreed design for the next gameplay and artwork migration.

- [Game Concept & Design Standards v2.0 (MSS)](docs/game_concept.md): current overarching design specification; supersedes conflicting older rules.
