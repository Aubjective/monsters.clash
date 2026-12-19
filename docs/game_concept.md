# Monsters Clash — Game Concept & Design Standards

Version 2.0 | Modular Sprite System (MSS) v1.0

Status: target design specification, not an assertion of current implementation. Supersedes conflicting older design rules. No specific Character or Monster is prescribed.

## 1. Game concept
A 2D adventure auto-battle RPG combining Character progression, monster collection, team building, strategic summoning and continuous battlefield combat. Players select a main Character, build a Monster Team, travel through environments, fight enemies and develop combat strength. Combat is primarily automatic; strategic decisions include team composition, summoning, attribute allocation and battle upgrades. The Player manages permanent progression and summoning; the Character is the main combat entity; Traits are innate mechanics; Companions are Trait-owned supporting entities; Monsters are collectible summonable units; enemies oppose the team; environments supply hazards and elemental interactions. Optional equipment may provide additional attributes or effects. No separate Fortress, Summoner, independently equipped drone or permanent shield equipment.

## 2. Character system
Each Character has independent identity, artwork, attributes, combat properties and skills. Standard slots: Trait(s), one Normal Attack, two Passives and three Abilities (third may be Ultimate). Default: Trait, Normal Attack, Passive 1 and Ability 1. Suggested configurable unlocks: Ability 2 level 5, Passive 2 level 10, Ability 3 level 15. Player Level may govern unlocks until independent Character progression exists. Unneeded slots remain unused. Traits are innate; Passives permanent or conditional; Abilities automatically activate when conditions permit, with independent cooldowns and execution timing. Traits and Passives need not have unique body poses.

## 3. Player progression
Permanent Player Level, EXP, AP, Character unlocks, Monster collection, team slots and Gold survive Character switching and new runs. AP allocation uses CSAI. SP (Summoning Power) and regeneration belong to Player, not Character Intelligence. BP (Battle Points) fund individual temporary upgrades. In-run upgrades carry between stages and reset at new run. Battle-specific SP upgrades and journey progress are separate from permanent progression.

## 4. CSAI
Constitution: HP, physical and magical defence. Strength: physical attack and physical defence. Agility: attack speed and movement speed. Intelligence: magical attack and magical defence. Each entity has configurable base attributes. Centralize contribution formulas; primary attributes may grow indefinitely while derived mechanics obey caps.

## 5. Combat attributes and upgrades
HP, physical/magical attack and physical/magical defence support unlimited growth with balanced mitigation. Attack speed, movement speed, penetration, cooldown reduction, critical rate, life steal, evasion, damage reduction and status resistance require caps; range has configurable limits; critical damage and regeneration require controlled growth. Advanced attributes remain inactive until implemented. No zero attack interval or uncontrolled continuous abilities. Individual BP purchases show level, current and next values, cost and maximum; no compulsory bundled upgrades. Costs, increments and caps are data-driven.

**Sustain:** Lifesteal restores a percentage of actual HP damage dealt by physical attacks or skills; spellvamp does the same for magical attacks or skills. True damage grants neither. Calculate recovery per successful hit after defence, reductions, and shields; cap by missing HP. Combine innate and rank bonuses before enforcing the independent configurable lifesteal and spellvamp caps in `progression.json`. Blighted bonuses are 30% lifesteal and 50% spellvamp; initial independent caps are 50% each.

## 6. Combat
Configure locomotion (ground, flying, floating, slithering, other), style (melee, ranged, hybrid), damage (physical, magical, mixed), affiliation (enemy, ally, self), elevation (ground, air, all), target count (single, multiple, AoE), direction (forward, surrounding, targeted), range, vertical reach, projectile count, activation, cooldown and duration. Every playable Character needs reliable anti-air from the beginning through available attacks or skills. Ground-only shockwaves do not hit airborne targets; validate position and elevation at impact. Melee damage occurs at weapon impact; projectiles on contact; ground AoE on impact; charge on valid contact; jump on aerial contact or landing; continuous damage at configured intervals. Prevent unintended duplicate hits; explicit multi-hit allowed. Shields are temporary Trait/Passive/Ability effects with absorption, duration and conditions, never separate equipment purchases.

## 7. Traits and companions
Traits provide unique innate mechanics. Permanent Trait companions have no independent HP, defence, HP bar, enemy targeting, death, healing, revival, environmental damage, crowd control, deployment cost, AP/BP upgrades or equipment selection. Active while owner is active; disappear on owner's defeat. Inherit applicable attack, speed, movement, critical and penetration attributes via configurable percentages; no automatic shield/healing inheritance unless specified. Companions may differ in appearance, size, role, attack, abilities and cooldowns. Scale relative to owner. Follow with compact, role-based formation spacing, leave formation for actions and return after execution. Frontline companions may lead; ranged companions stay within useful attack distance. After a leap or charge, land or stop at the actual impact position, recover briefly, turn toward formation and walk back at a natural pace, interrupting the return for available normal attacks after short walking intervals. Never snap, slide or rush back. Apply the same recovery principle to main Character leap/charge skills. Render and combat positions must match.

## 8. Monsters
Collectible, summonable units use the same combat and animation standards. Independent JSON defines element, species, role, locomotion, attributes, growth, skills, SP cost, cooldown, targeting, sprites and scale. Ranks: Normal, Elite, Boss. Higher ranks scale durability, damage, speed, cooldown and visual size; separate rank effects. Initial balancing targets: Elite can fight about 3–4 comparable Normal units, Boss about 6–8; not guaranteed outcomes. Remain defeatable and balanced for future player ownership.

## 9. Summoning
Validate SP, cooldown, team membership and total allied Monster capacity. No individual species or tier deployment cap applies. Start with eight simultaneous summoned monsters, equal to default team carry slots; team selection capacity and battlefield capacity remain separately configurable. Each stage starts with 1 SP and regenerates normally up to the Player's current maximum. Trait companions consume neither SP nor Monster slots. Enemy spawning and growth are automatic; enemy active capacity is also eight.

## 10. Battlefield and adventure
Character travels through stages with companions and summoned units. Configure speed, collision size, engagement distance and formation spacing. Use a compact ground depth band (approximately one and a half lanes); retain collision spacing and account for visual size and rank. Flying elevation remains independent. Ground units prefer valid enemies within their current depth lane; change depth only to engage an alternative or pass an occupied route. Ranged and flying targeting respects configured reach and elevation. All actors use one ground-shadow rendering pass, sized by body scale and adjusted for light and elevation. Leap and dash skills resolve a bounded impact destination with clearance from the target, apply damage at contact or landing, apply configured knockback/stagger respecting immunity, and retain the actual impact position. Companion recovery routes pass the main Character on an alternate depth line and alternate normal walking and basic attacks. Never use the skill execution pose during recovery. Flying units use elevation and ground shadows. Camera must accommodate companions and journey without clipping. After the final enemy group is defeated, the journey is complete. Stop the Character in place and open the exit portal at the Character’s ground anchor. No actor rushes or converges on a fixed portal location. End combat, finish existing visual effects without new damage, lower airborne companions naturally, idle at actual positions, then fade the team together and advance the stage. Keep the pre-exit journey and final encounter distances independent of the visual portal location. Environments may include affinities, traps, hazards, weather and day/night; initial phase length 30 seconds, configurable. Separate visual and gameplay effects. Not all attacks require elemental effects.

## 11. Modular Sprite System (MSS v1.0)
Universal cell: **352 × 352 px**, RGBA PNG. Independent sheets:

| Type | Columns × rows | Dimensions |
| --- | --- | --- |
| Movement | 4 × 1 | 1408 × 352 |
| Combat | 4 × 4 | 1408 × 1408 |
| Effects | 4 × 4 | 1408 × 1408 |
| Projectile | 4 × 4 | 1408 × 1408 |

Use zero-based row-major indexes. Unused cells fully transparent; omit irrelevant sheets. Exceptional extra sheets retain fixed cell size. Movement, combat, effects and projectiles are independent.

## 12. Movement sheet
Filename: `<unit-name>-movement.png`.

| Frame | State | X | Y |
| --- | --- | ---: | ---: |
| 00 | Idle 1 | 0 | 0 |
| 01 | Movement 1 — right leg forward | 352 | 0 |
| 02 | Movement 2 — left leg forward | 704 | 0 |
| 03 | Idle 2 | 1056 | 0 |

Exactly two opposite movement phases. Bipedal: alternate anatomical legs; quadrupedal: opposite gait phases; flying: wings raised/lowered; floating: hover phases; slithering: opposite body curves. Idle loops 00,03; movement loops 01,02. Timing follows configurable movement speed. Return to appropriate movement state after combat. Default facing right; engine controls facing. Do not mirror whole artwork to fake alternating limbs.

## 13. Combat sheet
Filename: `<unit-name>-combat.png`. Reserved fixed mapping:

| Category | Ready | Execute |
| --- | ---: | ---: |
| Trait | 00 | 01 |
| Normal Attack | 02 | 03 |
| Passive 1 | 04 | 05 |
| Passive 2 | 06 | 07 |
| Ability 1 | 08 | 09 |
| Ability 2 | 10 | 11 |
| Ability 3 | 12 | 13 |
| Reserved | 14 | 15 |

Cell origin = (index modulo 4 × 352, floor(index / 4) × 352). Never shift indexes for unused skills. Traits/Passives without dedicated body poses reuse normal states; corresponding cells stay empty. Universal sequence: **Normal → Ready → Execute → Normal**. Recovery reuses movement poses unless explicitly needed. Body artwork includes permanent equipment and held preparation objects only; released projectiles and independent FX are excluded.

## 14. Effects sheet
Filename: `<unit-name>-effects.png`. Same exact mapping as Combat sheet, including reserved and unused cells. Effects include weapon sweeps, elemental energy, shockwaves, barriers, healing, enhancements, explosions and impact. Configure position, attachment anchor, width/height, scale, duration, animation timing, facing, rotation, opacity, front/rear rendering order and whether attached to ground/body/target or independently positioned. Effects communicate impact coverage naturally; avoid unnecessary outlines and hit-count labels. Visual scale and actual damage coverage are independently configurable but reasonably representative.

## 15. Projectile system
Filename: `<projectile-name>-projectile.png`. Flight and impact frames are independently mapped in JSON. Configure release anchor, target, speed, trajectory (straight, curved, homing, other), rotation, quantity, spread, damage type, radius, flight and impact frames, lifetime. Engine determines direction, elevation, rotation, contact and damage. Multiple projectiles may independently target enemies at different elevations. Neutral release body pose; **draw the action, not the trajectory**.

## 16. Artwork production
352 × 352 cell, horizontal anchor x=176, ground anchor y=328, genuine alpha transparency, no labels, numbers, borders, grid lines or stray pixels. Default right-facing. Ground anchors apply to grounded poses; engine controls airborne displacement. Preserve identity, anatomy, proportions, equipment and clothing. Shared fantasy visual language: outline, shading, lighting, texture, colours, perspective and detail. Outline treatment follows the material: thin, selectively applied, material-coloured contours on solid creatures, characters and equipment; gelatinous/translucent creatures such as slimes use a fine material-coloured edge with reflected light and shading, never a heavy black ink outline. Preserve readability at gameplay scale, and avoid thick uniform black strokes. Distinct facial models and silhouettes where appropriate. Avoid clipped body parts or equipment.

Workflow: finalize design; define all skills and required poses; generate artwork; visually verify anatomy and alternating limbs; extract and clean poses; programmatically normalize size and anchors; assemble exact cells; validate alpha, bounds and dimensions; test animation. Generation alone is not verification. Preserve usable art and correct only deficient poses.

## 17. Naming and assets
Lowercase, hyphenated filenames. Generic layout:

```text
assets/
  characters/cNNN/
    character-movement.png
    character-combat.png
    character-effects.png
    companion-a-movement.png
    companion-a-combat.png
    companion-effects.png
    projectile-name-projectile.png
  monsters/mNNN/
    monster-movement.png
    monster-combat.png
    monster-effects.png
    projectile-name-projectile.png
  environments/
  interfaces/
  audio/
```

Trait companions belong to their owning Character folder. Reuse shared effects/projectiles where suitable. Only relevant sheets required.

## 18. Independent JSON architecture
One authoritative definition per entity: identity, attributes, locomotion, targeting, traits/companions, skills, progression, rendering, animation, effects and projectiles. Data-driven common mechanics instead of hardcoded entity-specific cases. Validate frames, dimensions and availability. Optional poses may reuse normal states; missing required poses block skill release. Proposed schema (not current runtime contract):

```json
{
  "sprites": {
    "movement": {
      "sheet": "unit-movement.png",
      "columns": 4, "rows": 1, "cellSize": 352,
      "frames": {"idle": [0, 3], "move": [1, 2]}
    },
    "combat": {
      "sheet": "unit-combat.png",
      "columns": 4, "rows": 4, "cellSize": 352,
      "frames": {
        "basic": [2, 3], "ability1": [8, 9],
        "ability2": [10, 11], "ability3": [12, 13]
      }
    },
    "effects": {
      "sheet": "unit-effects.png",
      "columns": 4, "rows": 4, "cellSize": 352
    },
    "anchor": {"x": 176, "y": 328}
  }
}
```

## 19. Interface
Main menu: animated readable scene, no accidental floating, clipping or excessive overlap. Navigation: Battle, My Team, Characters, Bestiary, Player, Settings. My Team: selected Character and configurable Monster Team; companions within Trait, no separate drone/shield/Summoner cards. Character information: CSAI, combat stats, Trait, attack, Passives and Abilities, with descriptions, targeting, effects, cooldowns, durations and unlocks; distinguish locked, available and unimplemented. No meaningless buttons. Battle: SP, HP, stats, individual upgrades, journey, resources, environment and summon controls. Scrollable panels without unnecessary nested scrolling; responsive desktop/mobile.

## 20. Development principles
Modify original modules directly; no unnecessary layers, helpers or overrides. Single source of truth; shared modules only for common mechanics. Separate rendering and combat. Do not change standard to accommodate bad artwork. Preserve saved progress, create restore points for major changes, remove obsolete mappings once replacements are ready, verify before claiming completion.

## 21. Release checklist
- [ ] Appearance, identity, full skill list and attributes finalized.
- [ ] Ground/air targeting validated.
- [ ] Movement phases genuinely distinct.
- [ ] All required combat poses, effects and projectiles covered.
- [ ] Exact dimensions, transparent unused cells, bounds, anchors and style verified.
- [ ] Independent JSON mapping and animation transitions validated.
- [ ] Damage timing, cooldowns and inheritance tested.
- [ ] Formation, collision, camera and legacy dependency cleanup verified.
- [ ] Main menu, info pages, summoning and upgrades tested.
- [ ] Desktop/mobile gameplay and balance reviewed.

## 22. Specification status
Adventure auto-battle RPG; Character-centric combat; permanent Player progression; CSAI; individual BP upgrades; Trait companions; skill-based shields; collectible Monsters; Normal/Elite/Boss ranks; MSS; independent JSON; consistent fantasy art; direct modular data-driven development. This specification supersedes earlier combined body sheets and conflicting variable dimensions. The separated sheet engine migration and unimplemented mechanics are outstanding until verified. Generic schema and folder examples are proposed implementation standards.


## Asset mapping update
Per-entity JSON defines actual sheet rows, columns, source rectangles, source anchors and reference height. Uniform pixel dimensions are not mandatory. Frame semantics are configured independently of sheet layout. Giant Kinship now supplies exactly one permanent Young Giant with Triple Rock Throw and Leaping Slam; the former three companion variants are retired. Giant movement is 4×1 and combat 4×3; Young Giant movement is 4×1 and combat 2×2. Existing effect/projectile sheets retain their own mapping.

Map hazards affect all battlefield actors including the main Character and permanent companions. Main Character takes configured hazard damage; immortal companions ignore HP damage but receive slow, freeze, root, stagger and visual statuses. Ground hazards use actual ground positions and do not hit airborne companions while elevated. Movement restrictions apply to formation recovery and normal travel; frozen or staggered actors cannot initiate attacks. Map affinity remains data-driven.

Slime form eligibility: Normal, Evolved and Mutant are available. Blighted excludes the slime family, including enemy rolls, previews, Bestiary, transformation and summoning, even in Test Mode. Saved Blighted selections fall back to Normal; historical ownership is retained. Elemental slime sheets have their fine material-coloured contours baked into the artwork and are used directly for every sprite and preview.

Performance refinement: all ten elemental slime WebP atlases are pre-coloured and have baked-in fine contours. Load the uploaded atlases directly; no runtime outline generation, intermediate canvases, or generated outline cache is needed. The obsolete outline cache is cleared on startup. Rank fog textures remain shared; combat HUD updates use the existing UI refresh cadence, and auxiliary preview canvases refresh at a reduced rate during active battle. Combat simulation and damage timing are unchanged.

Character stat system: keep CSAI and a single shared secondary combat-stat catalogue; show N/A for irrelevant stats. Character-specific and skill-specific values belong inside the corresponding ability, including its own BP upgrades where applicable. Normal Attack Speed is separated from periodic passive attack rates. Shared Cooldown Reduction applies to active abilities and cooldown-based passives, not attack intervals. Physical/Magical ATK scale matching damage, max HP scales HP-based recovery and shields, and mechanical caps remain in force.

### Stage enemy progression and mobile orientation

Enemy spawn forms use battle stage, not player level or Test Mode. Stages 1–2 use slimes only. Spawn odds (Normal / Evolved / Mutant / Blighted) are 95/5/0/0 at stage 1, 88/12/0/0 at stage 3, 75/20/5/0 at stage 6, 61/25/10/4 at stage 10, 52/25/15/8 at stage 15 and 45/25/18/12 at stage 20 onward. Form eligibility still excludes Blighted slimes. Map-themed and visiting species are fixed for the stage and shown in Expected Enemies. The form is rolled first; 85% of eligible spawns favor map-themed species when both groups are available. Up to two visiting species diversify the stage. All phone views use landscape, including loading, settings, profiles and battle preparation; portrait phones receive a rotated fallback and inverse-mapped battle taps. Native landscape is retained across pages where supported.

### Special map conditions

From stage 5, a stage may roll one temporary condition: Giant Slime Infestation (15%), Elemental Twist (15%), or neither (70%). The condition is announced in battle preparation and map/enemy information. The first special encounter is guaranteed from the third successful enemy spawn if it has not appeared yet. Permanent forms, discoveries, crafting, summoning and Bestiary categories remain unchanged.

Giant Slime Infestation applies only to Normal enemy slimes. At most one Giant can be alive at once; subsequent eligible Normal slime rolls have a 20% chance to become Giant. Giant stats: 3x size, 6x HP, 2x DEF/RES and attack/skill power, 75% attack speed, 60% movement/animation speed and double bounce reach. The projectile scales with sprite size but remains single-target. Giant rewards are 3x BP/XP and 2 Gold. Giant slimes occupy one enemy slot.

Elemental Twist temporarily replaces one roster slime species' element, elemental resistances, art and Spit skill with those of a different existing slime. The original species ID, family, traits, passive, base stats, movement and encounter rewards remain unchanged. Map bonuses and status effects follow the new element. This condition applies to eligible forms of that species and never enables Blighted slimes. No runtime image generation or additional atlases are required.
