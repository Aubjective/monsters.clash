# Character, Trait, Skill and Sprite Rules

Status: agreed design standard for the next implementation and artwork pass. This document does not imply that legacy runtime mechanics have already been migrated. Numerical balance and exact artwork frame indices remain configurable.

## 1. Character structure

- Character is the main playable unit. Dualis — Prince of Light and Darkness — is the free starter (f004). Runehoof (f003) is removed from the playable registry; its artwork and character definition remain archived for later refinement. Giant (f002) is temporarily removed from the playable registry; its assets, definition and saved skill levels are retained for later refinement. Existing profiles migrate to Dualis once, without resetting progression.
- Each Character has one innate Trait, one basic attack, two passives and three active abilities (the third may be an ultimate).
- Trait, basic attack, Passive 1 and Ability 1 are available immediately. Initial unlock schedule: Ability 2 at Player Level 5, Passive 2 at Level 10, Ability 3 at Level 15. Use Player Level until independent Character progression is implemented.
- Combat is automatic. Each active ability has its own cooldown, target rules and activation conditions. Basic attacks use attack speed.
- Shields are skill effects, not separately selectable equipment. Remove legacy shield selection, purchase and upgrades during implementation, retaining a single shared temporary shield absorption/rendering mechanic.
- Primary attributes are Constitution (CON), Strength (STR), Agility (AGI), Intelligence (INT). Derived combat stats include HP, physical/magical attack and defence, attack speed, movement speed and range; advanced stats may be enabled through skills/items. Sensitive rates must remain capped.
- SP and SP regeneration belong to the Player, not the Character or INT. Monster summoning remains independent of Traits.

## 2. Targeting

- Attacks specify ground, air, all or self targeting as appropriate. Movement type (ground, flying, floating) is independent of targeting.
- Melee may hit flying targets within its configured vertical reach. Ground shockwaves and stomps do not hit aerial enemies merely because they share horizontal coordinates.
- Every Character must have reliable anti-air capability from the start through a basic attack, default skill or Trait.
- Projectile attacks may target ground and air when configured. Validate targets at actual hit/impact.

## 3. Trait companions

- A companion is an optional Trait mechanic, not mandatory for every Character.
- Giant Kinship supplies three Small Giants automatically. They are permanent, undying companions, not undead-element monsters by implication.
- No HP, HP bars, defence, targetability, damage, crowd control, hazard damage, death, revival, healing, independent AP, equipment, BP upgrades, summoning or deployment cost.
- Always exist while their Character is active; follow across maps and continue fighting during the main Character's ultimate.
- Derive applicable combat stats from the main Character using Trait-specific inheritance. No independent levelling or primary attribute pool. Initial Small Giant inheritance: PATK 40%, attack speed 100%, movement speed target 120% for catch-up; critical and penetration inherit when those mechanics are supported. Range and attack animation are independent. No shield duplication. Temporary buffs inherit only if explicitly configured.
- Rock Throw is their only offensive action; its frequency follows the main Character's attack speed (respect animation and mechanical caps). Physical projectile, ground and air. No separate ability cooldown.
- Use one authoritative Character/Trait configuration and existing owning battle modules; no parallel overrides.

## 4. Giant skill design

| Slot | Skill | Unlock | Target / effect |
| --- | --- | --- | --- |
| Trait | Giant Kinship | Default | Three permanent Small Giants |
| Basic | Heavy Axe | Default | Physical melee; ground and air within vertical reach |
| Passive 1 | Stone Skin | Default | Increases physical and magical defence |
| Passive 2 | Mountain Blood | Level 10 | Recovery and damage resistance at low HP |
| Ability 1 | Titan Stomp | Default | Ground AoE physical damage and stun |
| Ability 2 | Earth Barrier | Level 5 | Temporary self shield scaled by max HP |
| Ability 3 | Colossal Impact | Level 15 | Jump high, hit reachable aerial enemies and land with a ground AoE shockwave |

Colossal Impact: use engine-driven upward/downward motion and landing impact. Aerial and ground hit phases are separate; do not hit enemies outside their respective reach. Small Giants stay on the ground. Damage values, cooldowns, durations and radii are tuning parameters, not fixed artwork requirements.

## 5. Universal sprite action contract

**Normal → Skill Ready → Skill Execute → Normal**

- Normal uses the existing idle/walk/default combat poses. Skill Ready is a temporary preparation pose. Skill Execute is the release/impact pose. Return directly to Normal after execution; no mandatory extra recovery pose.
- Default requirement is two dedicated skill poses per AoE or projectile ability: Ready and Execute. Reuse Normal poses. Additional frames only if explicitly needed for a particular action.
- Permanent equipment such as Giant's axe may be visible in Normal. Temporary objects such as rocks, summoned energy or shields must not be present in idle/walk poses.
- At release, remove the held projectile from the sprite and render a separate projectile. Projectile damage resolves at contact; direct AoE damage resolves at the configured impact. Prevent duplicate impacts.
- Sprite artwork depicts the unit and its pose only. Engine draws projectiles, shields, shockwaves, dust, debris, hit effects, shadows and jump displacement independently. Do not bake large AoE effects into unit artwork.
- Align poses to a consistent ground anchor, canvas size, body scale, facing and proportions. Keep entire character and permanent equipment within its cell, with transparent padding. Do not resize a body between ready and execute frames.
- Existing animation logic must be migrated alongside any new sheet mapping. No assumption that an old row index corresponds to a new skill.
- Sprite sheets should use equal cells, transparent backgrounds and no labels, grid borders or decorative panels. Keep filenames and exact row/column mappings explicit in the owning Character definition when artwork is finalized.

## 6. Artwork checklist

| Unit / action | Normal | Skill Ready | Skill Execute |
| --- | --- | --- | --- |
| Giant / Heavy Axe | Axe held naturally | Axe pulled back | Axe swung |
| Giant / Titan Stomp | Normal | Foot raised | Foot strikes ground |
| Giant / Earth Barrier | Normal | Body braced | Barrier activation pose; shield drawn by engine |
| Giant / Colossal Impact | Normal | Crouch preparing jump | Downward landing impact pose; jump motion drawn by engine |
| Small Giant / Rock Throw | Empty hands, including walk | Rock held ready to throw | Throwing arm extended, empty hands |

Passives and Trait do not require dedicated casting poses unless a future design explicitly calls for them. Normal idle/walk assets are shared by all skills. The next artwork pass will determine exact sheet packing; do not regenerate gameplay effects as part of sprite sheets.

## 7. Implementation and verification

Update original modules/configurations only; keep a restore point, preserve progress and avoid duplicate layers/helpers. Before declaring gameplay complete, verify default unlocks, ability cooldown independence, ground/air targeting, permanent companion count, inheritance, shield skill duration/absorption, and animation return to Normal. Verify that the Small Giants never carry rocks outside preparation, and that the ultimate returns the Giant to its original ground anchor.

## Runehoof test implementation

- Four-by-four WebP atlas: walking 0–3, idle 4–5, affected 6, defeat 7, Royal Arrow 8–9, Piercing Arrow 10–11, Multishot 12–13, Arrow Rain 14–15. Each frame is 320 × 320 pixels, with per-frame ground anchors. Separate arrow WebP is reused for all shots.
- Mobile Archer allows movement during normal attacks; Quick Draw and Precision improve attack speed and critical chance within caps. Royal Arrow targets ground and air. Piercing Arrow hits up to three lined-up foes (150/100/50% physical ATK), Multishot fires at three distinct targets (100% each), Arrow Rain applies 40% physical ATK each second for five ticks. Base cooldowns 6/10/30 seconds. Effects and damage use live character stats; no companion.

## Dualis test implementation

- 4×4 WebP atlas, 320×320 cells with shared ground anchor (300 px). Rows: hop 0–3; idle 4–5, hit 6, defeat 7; tongue 8–9, Devour 10–11; leap 12–13, forward casting 14, upward casting 15. Canvas draws a retractable tongue, two cached orb graphics and impact effects. One shared HP bar.
- Toxic Skin: physical contact applies a non-stacking, four-second poison, refreshed on contact. Twin Orbs: independently attack ground/air at longer range than the tongue; INT and AGI scale damage and interval. Devour executes an in-range ground/low-air enemy at 15% HP or below and heals 8% max HP at base, with an 8-second cooldown; ordinary death/rebirth hooks remain intact.
- Leaping Slam: visual forward-and-return jump, physical impact at landing, 9s cooldown. Twin Comets: full forward battlefield sweep, each orb damages once per enemy, return without damage, 14s cooldown. Celestial Descent: targeted dual magical impact, both spheres expand, descend and return, 32s cooldown. Normal progression gates and test mode apply.

## Shared combat stat catalogue

The same ordered combat stat definitions are used in character profiles, battle detail, and BP upgrades. Missing or non-applicable mechanics always appear as N/A; unsupported upgrades are disabled. Physical and magical attack are independent scaling channels. The shared attack-speed and penetration upgrades apply to both attacks, with their existing caps; secondary attack range is independently upgradeable where configured. Movement speed is upgradeable within the existing 50% combined AGI/gear/BP bonus cap. Active skill cooldown reduction is separately upgradeable (3 percentage points per level, 30% cap, and each ability's minimum cooldown remains enforced). Passive cooldowns are unaffected. Crit, extra projectiles and stun values/grades only apply where supported by the character. Existing primary attack upgrade keys migrate to the appropriate typed stat.

### Dualis animation pacing

Regular hops use a 1.30-second crouch/launch/air/landing cycle with eased ground distance and a short rest, at 8 world units/second before movement upgrades. Leaping Slam uses a 1.8-second animation. Light/Dark orbs launch alternately at half the effective per-orb interval; base interval 2.6 seconds per orb, hard minimum 1.4 seconds, 0.55 seconds each way, and slower orbit speed. AGI and attack-speed upgrades still apply; their damage is unchanged.

### Dualis targeted and sequential abilities

Leaping Slam now uses the shared aim UI: the cast range is shown as a ground-projected circle, the landing radius follows the pointer, and a valid click launches the jump even without an enemy at its center. Invalid clicks keep aiming and do not spend cooldown. Twin Comets launches Light first and Dark after Light reaches the edge; each has its own hit set and return path. Celestial Descent charges both orbs above/behind the frog, then arcs Light and Dark into the selected area one at a time, each with its own elemental ring impact and return. Damage multipliers, target radius, and cooldowns remain unchanged; cast durations are extended for the sequential animation (3.35s comets, 3.2s ultimate).

Celestial Descent visual refinement: both enlarged spheres line up horizontally above/behind the prince, separated by roughly one sphere diameter. Light and Dark travel in the same elevated lane one after the other, stop directly over the selected center, then accelerate vertically downward. Each impact is synchronized to ground contact; damage, radius and cooldown are unchanged. Cast duration 3.58 seconds.

Latest orb timing refinement: Twin Comets now launches the second sphere 0.24s after the first, with visible horizontal spacing and offset return paths. Celestial Descent charges in a staggered line above/behind Dualis, then dives along diagonal paths into the same target. The impacts are 0.31s apart. The first sphere shrinks promptly and returns on a lower path so it does not hide the second. Damage and cooldown values are unchanged; total cast durations 2.55s and 2.75s respectively.

Twin Comets targeting and impact refinement: choose the nearest forward living foe when casting, track it during charge, then lock the shared horizontal trajectory through its body/flight height on first launch. Both orbs pierce foes overlapping the same visual line, with separate hit sets. If no forward foe exists, casting is rejected without spending cooldown. Celestial Descent reuses the shared procedural ground_thump (Giant-style crushed ground, rocks and debris) on each impact rather than an oversized purple/gold outline. No extra image sheet; damage multipliers, timings and cooldowns remain unchanged.


### Dualis — Celestial Guard
Replaces Twin Comets (existing saved skill levels migrate). Instant cast: the Light and Dark orbs enlarge, rotate in opposite positions around Dualis for three full revolutions over 3 seconds, then return to their passive orbit. Each orb deals 40% magical ATK per enemy per rotation before skill-level scaling; during rotation, incoming non-true damage is reduced by 25%. Base cooldown: 14s. Entry and return are 0.2s each. The HP bar and status icons are placed above the orbs and follow the body during leaps.

Celestial Guard visual depth: draw the far half of the orbit before the frog sprite, then the near half after it. Orbs retain the same collision path and gain a subtle perspective size change; attack damage, timing and mitigation remain unchanged.

Twin Orbs artwork: Light and Dark are shaded spheres with independently rotating celestial surface patterns, opposite spin directions (2.0s and 2.5s per turn), fixed highlights, rim lighting and a soft glow. Two compact 40-frame procedural atlases are built once during startup; passive strikes, Celestial Guard and Celestial Descent reuse the same cached frames. No combat statistics or collision geometry change.

Twin Orbs palette refinement: both use identical spherical shading, texture geometry and size. Light is luminous pearl-white with warm gold shadows; Dark is obsidian-black with violet highlights. Spin, cached frame count and combat behavior remain unchanged.

Dualis artwork pass v2: Mossguard is the style reference for clean hand-painted fantasy contours, broad highlights and consistent anatomy. The revised transparent 4×4 WebP retains the existing pose order and 320px cells; all 16 poses align to local ground y=298. Tongue-mouth anchors are recalibrated for frames 9 and 10. The original sheet remains available in repository history. Orb, tongue, and impact effects remain separately rendered; combat stats and skill timing unchanged.

Dualis minor art refinement v3: use thinner, locally coloured contours while retaining V2's character identity, pose mapping, 320px cells, ground anchor and tongue-mouth anchors. V2 stays available for comparison. Slimes retain their soft material-coloured boundaries under the shared artwork standard.

Giant is unmapped pending artwork refinement. Dualis is the only playable character; existing Giant selections migrate to Dualis without resetting other progress.

### Dualis — Energy Orbs and Celestial Ricochet

Supersedes planet surface artwork and Celestial Descent behavior above. Light is white-gold energy; Dark is violet/black energy. Both reuse compact cached emissive textures at normal size. Celestial Guard sweeps a wider orbit (0.90 body-height horizontal radius, 0.39 vertical depth), with the same duration, contact damage and 25% mitigation. Celestial Ricochet is an instant ultimate (existing `celestial_descent` skill ID and levels retained): two staggered orbs independently pick nearby enemies, each striking at most four distinct targets within 550 world units of Dualis (maximum 320 between bounces), 150% magical ATK per hit before skill scaling, then return. No enlargement, ground impact or target cursor. Base cooldown 32s; no valid enemy means no cast or cooldown.

### Universal character statistics (current)

CSAI primary attributes and conversion coefficients remain shared. Secondary stats use one catalogue across the character profile, base character information and BP upgrades; non-applicable fields show N/A. Attack Speed reports the normal attack only. Twin Orbs has its own rate, interval, damage and range in the ability details, with its existing capped BP Orb Range upgrade there during battle. Skill-specific cast range, radius, knockback, orbit radius, hit count and healing values remain separate. Physical and Magical ATK scale their matching abilities, skill levels multiply damage, and penetration applies where specified. Attack speed affects normal attacks and periodic attack passives, not active skill animations. Cooldown Reduction uses the shared capped calculation for active abilities and Devour. Max HP scales Devour healing. Toxic Skin now deals 37.5% Magical ATK per second for four seconds (9 DPS at 24 base Magical ATK), non-stacking, refreshed on melee contact; poison has no penetration. Critical/projectile/stun stats are N/A for Dualis.


## Aerion — The Skyborn (f007)

- Weapon: Galewing Sceptre. Free selectable character; existing default and archived characters remain unchanged.
- Preserve the uploaded 4×4 WebP at its supplied 1254×1254 pixel dimensions. The original sixteen logical cells are retained, but each pose has independently calibrated source rectangles, ground anchors and neighbour-excluding clip polygons. The source WebP never changes. Row 1: flight poses 0–3. Row 2: idle/hover 4–5, damaged 6, defeated 7. Row 3: claw ready 8, rush 9, shared claw impact for dash and dive 10; **11 is reserved and intentionally not used**. Row 4: staff ready/release/recovery in frames 12–15, with the existing wing flight frames reused for the ultimate. No pose or artwork modification.
- **Skyborn:** high-air elevation; immune to Wind status, 50% reduced Wind damage; ground-only attacks cannot hit him. Attack from the air and return to hover after a dive.
- **Predator's Assault:** Physical ATK claw rush against close air enemies (temporarily grounds survivors; instant KO at ≤15% HP), or claw dive and return against ground targets. Both physical attacks knock surviving targets away (respecting immunity). Mid-range Galewing Sceptre uses Magical ATK and three curling wind trails. Echoing Gale repeats the relevant normal attack effect. Both physical and magical damage scale independently through the shared stat system.
- **Swift Current:** periodic, upgradeable movement/rush/dive/return speed burst; **Echoing Gale:** periodically performs two consecutive adaptive normal attacks. Each has independent timing and uses the same read-only AUTO indicators beneath the three manual skills. Swift Current displays time to activation and ON while active; Echoing Gale displays remaining charge, READY and ×2 while performing the pair.
- **Wind Barrier:** temporary HP-scaled shield and nearby repel pulses that follow his flight. May be cast during a normal attack without interrupting it. **Feather Shower:** seven forward/downward feathers in a fixed triangle, with a single magical damage hit per enemy per cast. No tracking. **Tempest Wings:** wing flaps summon a single travelling charcoal-green tornado with seven periodic damage ticks over 3 seconds. The taller vortex uses the same smooth funnel renderer as Whisper Meadow; only Tempest Wings refreshes Wind lift on consecutive hits while targets remain in range (respecting immunity). Whisper Meadow retains its original single damage hit and one-time airborne effect per unit per tornado, followed by landing Dizzy. Flight animation is slowed without changing movement stats.
- Progression: Swift Current increases from +30% to +55% speed by 1 percentage point per level (Lv 26 cap); Echoing Gale interval falls from 9s to 5.5s by 0.1s per level (Lv 36 cap); Wind Barrier scales from 20% to 37.5% Max HP by 0.5 percentage points per level (Lv 36 cap). Damage skills remain uncapped in practical play. Initial tuning (editable in `equipment/characters/f007.json`): Swift Current every 8s for 3s; Echoing Gale initially every 9s; active cooldowns 12s / 10s / 30s. Unlock gates follow the recent character implementation (1 / 3 / 4 / 5). All wind effects are procedural battle visuals, not baked into the atlas.


## Battle AUTO indicators and Ophiron Primal Rage

- Display manual abilities first, followed by hybrid automatic skills in passive-slot order. Do not add battle icons for unconditional passives, Traits or Normal attacks.
- Dualis: Devour and Celestial Surge. Gemina: Carrot Recovery and Twin Barrage. Ophiron: Primal Rage and Ground Slam. Aerion: Swift Current and Echoing Gale.
- Conditional AUTO tiles show READY while awaiting their actual trigger, CAST during animation, and a countdown during cooldown. Primal Rage shows accumulated damage as a percentage of max HP, then the remaining rage time.
- Primal Rage activates on cumulative actual HP loss of 30% of max HP (including environmental damage, excluding shields). It lasts 8 seconds, grows Ophiron to 130% size, increases both DEF stats and normal attack speed by 30% at Lv1 (+0.5 percentage points per level, capped at 50% at Lv41), and reflects 30% of actual direct HP loss to the attacker as true damage. No reflection of periodic, environmental or curse/reflection damage. The triggering hit is not reflected; active rage damage does not recharge it. Reset at each stage. Python Scales remains independent.
