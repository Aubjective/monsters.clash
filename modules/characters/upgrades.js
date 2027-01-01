/* Authoritative tower upgrade rules, shield lifecycle and shield rendering. */
(function(global){
'use strict';
// Shared character-wide combat statistics; skill-specific mechanics are shown in skill information.
const combatDefinitions=Object.freeze([
 ['character_hp','Maximum HP','maxHp'],['character_physical_attack','Physical ATK','physicalAttack'],['character_magical_attack','Magical ATK','magicalAttack'],
 ['character_def','Physical DEF','characterDef'],['character_res','Magical DEF','characterRes'],['character_speed','Attack speed','attackSpeed','rate'],
 ['character_movement','Movement speed','moveSpeed','decimal'],
 ['character_penetration','Penetration','penetration','pct'],['character_cooldown','Cooldown reduction','cooldownReduction','pct'],
 ['character_critical_chance','Critical chance','criticalChancePct','pct'],['character_critical_damage','Critical damage','criticalDamagePct','pct'],
 ['character_lifesteal','Lifesteal','lifestealPct','pct'],['character_spell_vamp','Spell Vamp','spellVampPct','pct']
].map(([key,label,stat,format='integer'])=>Object.freeze({key,label,stat,format})));
function formatCombatStat(def,stats){const v=stats?.[def.stat];if(v==null||!Number.isFinite(v))return 'N/A';if(def.format==='rate')return Number(v.toFixed(2))+'/s';if(def.format==='decimal')return String(Number(v.toFixed(2)));if(def.format==='pct')return Number(v.toFixed(2))+'%';if(def.format==='seconds')return Number(v.toFixed(2))+'s';return String(Math.round(v));}
// Character cards use the same stat catalogue and show unallocated, unupgraded values.
function baseCombatStats(tower){
 const a=tower.basic_attack||{},orb=tower.skill_progression?.twin_orbs,magic=['magic','magical'].includes(a.damage_type),critical=Number.isFinite(a.critical_chance);
 return {maxHp:tower.max_hp,physicalAttack:magic?null:a.damage,magicalAttack:orb?.damage??a.magical_damage??(magic?a.damage:null),characterDef:tower.def,characterRes:tower.res,attackSpeed:a.cooldown_seconds>0?1/a.cooldown_seconds:null,range:a.range,moveSpeed:tower.move_speed,penetration:0,cooldownReduction:(tower.skill_catalog||[]).some(s=>s.cast)||tower.skill_progression?.devour?0:null,criticalChancePct:critical?a.critical_chance*100:null,criticalDamagePct:critical?(a.critical_multiplier||1.5)*100:null,lifestealPct:0,spellVampPct:0,projectileCount:tower.upgrades?.character_projectiles?1:null,stunDuration:tower.upgrades?.character_stun?0:null};
}
function selectEquipment(registry,profile,base){
 const pick=(group,key,def)=>{const list=registry[group];const entry=list.find(x=>x.available!==false&&x.id===profile[key]&&profile[group].includes(x.id))||list.find(x=>x.available!==false&&x.id===def);if(!entry)throw Error('No default '+key);profile[key]=entry.id;return entry;};
 const tower=pick('characters','character',registry.default_characters.ally),shield=pick('shields','shield',registry.default_shield),drone=registry.drones.find(x=>x.series===tower.series)||pick('drones','drone',registry.default_drone);
 const required=registry.generators.find(x=>x.required_tower===tower.id);if(required){profile.generator=required.id;if(!profile.generators.includes(required.id))profile.generators.push(required.id);}else if(registry.generators.find(x=>x.id===profile.generator)?.required_tower)profile.generator=registry.default_generator;const generator=pick('generators','generator',registry.default_generator);
 const rules=base.character_attributes,allocated=base.allocated_attributes||{},bonus=Object.fromEntries(rules.primary.map(k=>[k,Math.max(0,Number(allocated[k])||0)])),c=rules.conversion,inherit=rules.companion_inheritance;
 const primary=Object.fromEntries(rules.primary.map(k=>[k,(tower.attributes?.[k]||0)+bonus[k]])),companionPrimary=Object.fromEntries(rules.primary.map(k=>[k,(drone.attributes?.[k]||0)+bonus[k]*inherit]));
 const g=base.gear_bonus||{},hpBonus=bonus.con*c.hp_per_con+(g.max_hp||0),physicalBonus=bonus.str*c.physical_attack_per_str+(g.physical_attack||0),magicalBonus=bonus.int*c.magical_attack_per_int+(g.magical_attack||0),defBonus=bonus.con*c.physical_defence_per_con+bonus.str*c.physical_defence_per_str+(g.physical_defence||0),resBonus=bonus.con*c.magical_defence_per_con+bonus.int*c.magical_defence_per_int+(g.magical_defence||0),speedBonus=(bonus.agi*c.attack_speed_pct_per_agi+(g.attack_speed_pct||0))/100,moveBonus=Math.min(rules.limits.movement_bonus_pct,bonus.agi*c.movement_speed_pct_per_agi+(g.movement_speed_pct||0))/100;
 const skillLevels=Object.fromEntries((tower.skill_catalog||[]).filter(s=>s.id).map(s=>[s.id,(base.player_level??1)<s.unlock_level?0:Math.max(0,Math.min(s.max_level,Number(base.skill_levels?.[tower.id]?.[s.id]??s.default_level)||0))])),skin=tower.skill_progression?.stone_skin,skinLv=skillLevels.stone_skin||0;const quick=tower.skill_progression?.quick_draw,quickLv=skillLevels.quick_draw||0,precision=tower.skill_progression?.precision,precisionLv=skillLevels.precision||0,quickBonus=quick&&quickLv?Math.min(quick.cap,quick.bonus+(quickLv-1)*quick.per_level):0,criticalChance=Math.min(.75,(tower.basic_attack?.critical_chance||0)+(Number.isFinite(tower.basic_attack?.critical_chance)?bonus.agi*.001:0)+(precision&&precisionLv?Math.min(precision.cap,precision.bonus+(precisionLv-1)*precision.per_level):0));const attackUpgrades={...tower.upgrades};const primaryAttackKey=['magic','magical'].includes(tower.basic_attack?.damage_type)?'character_magical_attack':'character_physical_attack';if(attackUpgrades.attack){attackUpgrades[primaryAttackKey]??=attackUpgrades.attack;delete attackUpgrades.attack;}const towerWeapon=registry.weapons?.find(w=>w.id===tower.basic_attack?.weapon_id),droneWeapon=registry.weapons?.find(w=>w.id===drone.weapon_id);return {character:tower,shield,drone,generator,config:{...base,mechanical_limits:registry.mechanical_limits,skillLevels,towerWeapon,droneWeapon,primary,companionPrimary,physicalBonus,magicalBonus,speedBonus:speedBonus+quickBonus,criticalChance,baseMoveSpeed:tower.move_speed||base.character_move_speed,moveBonus,moveSpeed:(tower.move_speed||base.character_move_speed)*(1+moveBonus),primaryAttackKey,secondaryAttack:tower.skill_progression?.twin_orbs,character_max_hp:tower.max_hp+hpBonus,character_def:((tower.def||0)+defBonus)*(skin&&skinLv?1+Math.min(skin.cap,skin.physical+(skinLv-1)*skin.per_level):1),character_res:((tower.res||0)+resBonus)*(skin&&skinLv?1+Math.min(skin.cap,skin.magical+(skinLv-1)*skin.per_level):1),shield_orbit:tower.shield_orbit,character_basic_attack:tower.basic_attack,character_skill:tower.skill,upgrade_groups:{attack:attackUpgrades,shield:shield.upgrades||{},drone:drone.upgrades||{},generator:generator.upgrades||{}},shield_healing_range:shield.healing_range||0,shield_healing_max_targets:shield.healing_max_targets||0,shield_def:shield.def||0,shield_res:shield.res||0,shield_attack:shield.attack||{},shield_recovery_delay:shield.recovery_delay_seconds??6,shield_cost:shield.upgrade_cost,shield_hp:shield.hp_per_level,shield_plate_min:shield.plate_min,shield_plate_max:shield.plate_max,shield_orbit_speed:shield.orbit_speed,shield_render_mode:shield.render_mode||'sprite',shield_sprite:shield.sprite,recovery:{attack:{action:tower.recovery_action||'Repair',hpPerBP:tower.recovery_hp_per_bp||20},shield:{action:shield.recovery_action||'Repair',hpPerBP:shield.recovery_hp_per_bp||20},drone:{action:drone.recovery_action||'Repair',hpPerBP:drone.recovery_hp_per_bp||20}},drone_base_hp:drone.permanent?0:(drone.max_hp||240)+hpBonus*inherit,drone_def:(drone.def||0)+defBonus*inherit,drone_res:(drone.res||0)+resBonus*inherit,drone_cost:drone.deploy_cost||0,drone_max:drone.max_active,drone_damage:drone.damage+(drone.damage_type==='magical'?magicalBonus:physicalBonus)*inherit,drone_damage_type:drone.damage_type,drone_projectile_type:drone.projectile_type||'arrow',drone_projectile_length:drone.projectile_length,drone_projectile_speed:drone.projectile_speed,drone_interval:drone.interval_seconds/(1+speedBonus*inherit),drone_range:drone.range,drone_variants:drone.variants||[],drone_frames:drone.frames,drone_projectile_frames:drone.projectile_frames,drone_projectile_columns:drone.projectile_columns,drone_projectile_rows:drone.projectile_rows,drone_sheet_columns:drone.sheet_columns,drone_sheet_rows:drone.sheet_rows||1,drone_lighting:drone.lighting,generator_lighting:generator.lighting,drone_patrol:drone.patrol,drone_locomotion:drone.locomotion||'air',drone_visual_width:drone.visual_width,generator_render_mode:generator.render_mode,generator_cost:generator.upgrade_cost,generator_income:generator.income_per_level,generator_interval:generator.interval_seconds}};
}
function equip(registry,profile,group,id){
 if(!['characters','shields','drones','generators'].includes(group))return false;const key=group.slice(0,-1),item=registry[group].find(x=>x.id===id);if(!item||item.available===false)return false;
 if(!profile[group].includes(id)){const price=Number(item.unlock_cost);if(!Number.isFinite(price)||price<0||profile.coins<price)return false;profile.coins-=price;profile[group].push(id);}
 profile[key]=id;return true;
}
function quote(run,cfg,kind){
 kind=kind==='attack'?(cfg.primaryAttackKey||'character_physical_attack'):kind;
 const entry=Object.values(cfg.upgrade_groups||{}).map(g=>g[kind]).find(Boolean);if(!entry)return null;
 const group=Object.keys(cfg.upgrade_groups).find(g=>cfg.upgrade_groups[g][kind]);const key={attack:'attackLevel',shield:'shieldLevel',drone:'droneLevel',generator:'generatorLevel'}[group];
 const level=group==='attack'&&cfg.allowCharacterBP===false?0:group==='attack'?(Number(run.characterUpgradeLevels?.[kind]??(kind===cfg.primaryAttackKey?run.characterUpgradeLevels?.attack:0))||0):Number(run[key])||0;
 let max=Infinity;
 if(group==='attack'&&entry.step>0){const a=cfg.character_basic_attack||{},limits=cfg.mechanical_limits||{};const caps={character_speed:Math.max((a.cooldown_seconds||0)/(a.minimum_interval_seconds||limits.minimum_attack_interval_seconds||.35)-1-(cfg.speedBonus||0),cfg.secondaryAttack?cfg.secondaryAttack.interval/cfg.secondaryAttack.min_interval-1-(cfg.speedBonus||0):0),character_secondary_range:(cfg.secondaryAttack?.maximum_range||cfg.secondaryAttack?.range||0)-(cfg.secondaryAttack?.range||0),character_movement:(cfg.character_attributes.limits.movement_bonus_pct/100)-(cfg.moveBonus||0),character_cooldown:limits.maximum_character_cooldown_reduction_pct??30,character_critical_chance:(limits.maximum_character_critical_chance_pct??75)-(cfg.criticalChance||0)*100,character_critical_damage:(limits.maximum_character_critical_damage_pct??250)-(a.critical_multiplier||1.5)*100,character_penetration:(limits.maximum_penetration_pct||50)-(Number(cfg.towerWeapon?.penetration_bonus)||0),character_range:(a.maximum_range||cfg.tower_range_cap||425)-(Number(a.range)||190),character_projectiles:(limits.maximum_character_projectiles||5)-1,character_stun:limits.maximum_stun_seconds||1};if(Number.isFinite(caps[kind]))max=Math.max(0,Math.ceil(caps[kind]/entry.step-1e-9));}
 if(group==='attack'&&cfg.allowCharacterBP===false)max=0;
 return {kind,key,level,statLevel:key==='droneLevel'?(run.droneStatLevel??level):level,max,cost:Math.round((group==='attack'?entry.cost:(cfg.upgrade_groups[group][group]?.cost||entry.cost))*(1+level*.5)),label:entry.label,step:entry.step};
}
function equipmentStats(run,cfg){
 const combatScale=Math.pow(1+cfg.equipment_round_growth_pct/100,Math.max(0,run.battle-1));
 const value=k=>{const q=quote(run,cfg,k);return q?q.statLevel*q.step:0;};
 return {combatScale,moveSpeed:(cfg.baseMoveSpeed||cfg.moveSpeed)*(1+Math.min(cfg.character_attributes.limits.movement_bonus_pct/100,(cfg.moveBonus||0)+value('character_movement'))),characterDef:cfg.character_def+value('character_def'),characterRes:cfg.character_res+value('character_res'),maxHp:Math.round((cfg.character_max_hp+value('character_hp'))*combatScale),shieldMax:Math.round(value('shield')*combatScale),shieldRegen:Math.round(value('shield_regen')*combatScale*100)/100,shieldDelay:Math.max(cfg.mechanical_limits.minimum_shield_recovery_seconds,(cfg.shield_recovery_delay??6)-value('shield_recovery')),shieldHealing:Math.round(value('shield_healing')*combatScale*100)/100,shieldHealingRange:cfg.shield_healing_range,shieldHealingTargets:cfg.shield_healing_max_targets,shieldDef:cfg.shield_def+value('shield_def'),shieldRes:cfg.shield_res+value('shield_res'),shieldPhysical:run.shieldLevel>0?(cfg.shield_attack.physical_damage||0)*(1+value('shield_physical_damage'))*combatScale:0,shieldMagical:run.shieldLevel>0?(cfg.shield_attack.magical_damage||0)*(1+value('shield_magical_damage'))*combatScale:0,shieldInterval:Math.max(cfg.mechanical_limits.minimum_attack_interval_seconds,(cfg.shield_attack.interval_seconds||1)/(1+value('shield_speed'))),shieldRange:Math.min(cfg.mechanical_limits.maximum_shield_attack_range||180,(cfg.shield_attack.range||0)+value('shield_range')),shieldPenetration:Math.min(cfg.mechanical_limits.maximum_penetration_pct,(cfg.shield_attack.penetration_pct||0)+value('shield_penetration')),droneMaxHp:Math.round((cfg.drone_base_hp+value('drone_hp'))*combatScale),droneDef:cfg.drone_def,droneRes:cfg.drone_res,droneDamageType:cfg.drone_damage_type,droneDamage:cfg.drone_damage*(1+value('drone_damage'))*combatScale+(Number(cfg.droneWeapon?.damage_bonus)||0),droneInterval:Math.max(cfg.mechanical_limits.minimum_attack_interval_seconds,cfg.drone_interval/(1+value('drone_speed'))),droneRange:Math.min(cfg.tower_range_cap||425,cfg.drone_range+value('drone_range')),dronePenetration:Math.min(cfg.mechanical_limits.maximum_penetration_pct,value('drone_penetration')+(Number(cfg.droneWeapon?.penetration_bonus)||0)),generatorIncome:value('generator'),generatorInterval:Math.max(cfg.mechanical_limits.minimum_generator_interval_seconds,cfg.generator_interval/(1+value('generator_speed')))};
}
function createShield(run,cfg){const hp=equipmentStats(run,cfg).shieldMax;return {hp,max:hp,phase:0,flash:0,broken:0,hitAngle:0,recovery:0};}
function purchase(run,shield,cfg,kind){
 const q=quote(run,cfg,kind);if(!q||q.level>=q.max||run.wallet<q.cost)return false;
 if(kind.startsWith('shield_')&&!run.shieldLevel||kind.startsWith('drone_')&&!run.drones||kind==='generator_speed'&&!run.generatorLevel)return false;
 if(q.key==='attackLevel'){run.wallet-=q.cost;run.characterUpgradeLevels={...run.characterUpgradeLevels,[q.kind]:q.level+1};if(q.kind===cfg.primaryAttackKey)delete run.characterUpgradeLevels.attack;run.attackLevel=Object.values(run.characterUpgradeLevels).reduce((sum,n)=>sum+n,0);return true;}const oldStats=equipmentStats(run,cfg);run.wallet-=q.cost;run[q.key]=q.level+1;if(q.key==='droneLevel'){const add=false;run.droneStatLevel=(run.droneStatLevel??q.level)+1;const newMax=equipmentStats(run,cfg).droneMaxHp;run.droneHp=(run.droneHp||[]).map(h=>Math.min(newMax,h+newMax-oldStats.droneMaxHp));if(add&&run.drones<cfg.drone_max){run.droneHp.push(newMax);run.drones++;}run.dronePending=run.drones<Math.min(cfg.drone_max,run.droneLevel)?'replace':run.drones<cfg.drone_max?'grow':'stats';}
 if(q.key==='shieldLevel'){const old=shield.max;shield.max=equipmentStats(run,cfg).shieldMax;shield.hp=Math.min(shield.max,shield.hp+shield.max-old);shield.flash=.35;shield.broken=0;shield.recovery=0;}
 return true;
}
function skillCooldown(tower,run,cfg,id){
 const lv=Math.max(0,(cfg.skillLevels?.[id]||1)-1),q=tower.skill_progression?.[id],s=id==='stomp'?tower.skill:null;
 const base=s?.cooldown_seconds??q?.cooldown??tower.skill_catalog?.find(x=>x.id===id)?.cooldown;
 if(!Number.isFinite(base))return null;
 const minimum=s?.minimum_cooldown_seconds??q?.minimum_cooldown??base;
 const cd=quote(run,cfg,'character_cooldown'),cdr=Math.min(cfg.mechanical_limits.maximum_character_cooldown_reduction_pct??30,(cd?.level||0)*(cd?.step||0)+(cfg.gear_bonus?.cooldown_reduction_pct||0));
 return Math.max(minimum,(base-lv*(q?.cooldown_reduction_per_level||0))*(1-cdr/100));
}
// Guardian orb reach belongs to Celestial Surge, not independent BP purchases.
function orbRange(tower,cfg,level=cfg.skillLevels?.celestial_surge||1){
 const orb=tower.skill_progression?.twin_orbs;if(!orb)return null;
 const perLevel=tower.skill_progression?.celestial_surge?.orb_range_per_level||0;
 return Math.min(orb.maximum_range??orb.range,orb.range+Math.max(0,level-1)*perLevel+(cfg.gear_bonus?.attack_range||0));
}
function attackStats(tower,run,cfg){
 const a=tower?.basic_attack;if(!a)return null;const stats=equipmentStats(run,cfg);const value=k=>{const q=quote(run,cfg,k);return q?q.statLevel*q.step:0;};
 const physicalFactor=1+value('character_physical_attack'),magicFactor=1+value('character_magical_attack'),s=tower.skill,skillBonus=s?.damage_type==='magical'?cfg.magicalBonus:cfg.physicalBonus,lv=Math.max(0,(cfg.skillLevels?.stomp||1)-1),growth=tower.skill_progression,stomp=growth?.stomp,damageFactor=1+lv*(growth?.damage_per_level||0),skill=s?{...s,range:Math.min(s.maximum_range??s.range,s.range+lv*(stomp?.range_per_level||0)),cooldown_seconds:skillCooldown(tower,run,cfg,'stomp')??s.cooldown_seconds,damage:((s.damage||0)+(s.damage?skillBonus:0))*damageFactor*stats.combatScale*(s.damage_type==='magical'?magicFactor:physicalFactor),damage_per_second:((s.damage_per_second||0)+(s.damage_per_second?skillBonus:0))*damageFactor*stats.combatScale*(s.damage_type==='magical'?magicFactor:physicalFactor),burn_damage_per_second:(s.burn_damage_per_second||0)*damageFactor*stats.combatScale*magicFactor}:null;
 const orb=tower.skill_progression?.twin_orbs,orbLevel=tower.trait?.type==='twin_guardians'?1:cfg.skillLevels?.twin_orbs||0,magicalBasic=['magic','magical'].includes(a.damage_type),damage=((Number(a.damage)||15)+(magicalBasic?cfg.magicalBonus:cfg.physicalBonus))*(magicalBasic?magicFactor:physicalFactor)*stats.combatScale+(Number(cfg.towerWeapon?.damage_bonus)||0);
 const physicalAttack=magicalBasic?null:damage,magicalAttack=orb?(orb.damage+cfg.magicalBonus)*stats.combatScale*magicFactor:Number.isFinite(a.magical_damage)?(a.magical_damage+cfg.magicalBonus)*stats.combatScale*magicFactor:magicalBasic?damage:null;
 const speed=1+value('character_speed')+cfg.speedBonus,interval=Math.max(cfg.mechanical_limits.minimum_attack_interval_seconds,a.minimum_interval_seconds||0,a.cooldown_seconds/speed),orbInterval=orb?Math.max(cfg.mechanical_limits.minimum_attack_interval_seconds,orb.min_interval,orb.interval/speed):null,secondaryRange=orbRange(tower,cfg);
 const cooldownReduction=Math.min(cfg.mechanical_limits.maximum_character_cooldown_reduction_pct??30,value('character_cooldown')+(cfg.gear_bonus?.cooldown_reduction_pct||0)),criticalEnabled=Number.isFinite(a.critical_chance),criticalChance=Math.min((cfg.mechanical_limits.maximum_character_critical_chance_pct??75)/100,(cfg.criticalChance||0)+(value('character_critical_chance')+(cfg.gear_bonus?.critical_chance_pct||0))/100),criticalMultiplier=Math.min((cfg.mechanical_limits.maximum_character_critical_damage_pct??250)/100,(a.critical_multiplier||1.5)+(value('character_critical_damage')+(cfg.gear_bonus?.critical_damage_pct||0))/100),arrows=Math.min(cfg.mechanical_limits.maximum_character_projectiles,1+value('character_projectiles')),stun=Math.min(cfg.mechanical_limits.maximum_stun_seconds,value('character_stun')),penetration=Math.min(cfg.mechanical_limits.maximum_penetration_pct,value('character_penetration')+(Number(cfg.towerWeapon?.penetration_bonus)||0)+(cfg.gear_bonus?.penetration_pct||0));
 const toxicDps=tower.trait?.type==='toxic_skin'?(magicalAttack??0)*(tower.trait.magical_attack_coefficient??.375):null;
 return {skill,lifestealPct:Math.min(cfg.mechanical_limits.maximum_lifesteal_pct??20,cfg.gear_bonus?.lifesteal_pct||0),spellVampPct:Math.min(cfg.mechanical_limits.maximum_spell_vamp_pct??20,cfg.gear_bonus?.spell_vamp_pct||0),magicalAttack,physicalAttack,physicalFactor,magicFactor,toxicDps,orbDamage:orbLevel?magicalAttack*(1+(orbLevel-1)*(growth.damage_per_level||0)):0,orbInterval,secondaryRange,secondaryAttackSpeed:orbInterval?1/orbInterval:null,criticalChance,criticalMultiplier,criticalChancePct:criticalEnabled?criticalChance*100:null,criticalDamagePct:criticalEnabled?criticalMultiplier*100:null,type:a.type,damageType:a.damage_type,range:Math.min(a.maximum_range||cfg.tower_range_cap||425,(Number(a.range)||190)+value('character_range')+(cfg.gear_bonus?.attack_range||0)),damage,interval,attackSpeed:1/interval,cooldownReduction,arrows,projectileCount:cfg.upgrade_groups.attack.character_projectiles?arrows:null,penetration,stun,stunDuration:cfg.upgrade_groups.attack.character_stun?stun:null,waveWidth:5+value('character_range')*.04,...stats};
}
function update(shield,dt,cfg,run){shield.phase=(shield.phase+dt*(cfg.shield_orbit_speed??.85))%(Math.PI*2);shield.flash=Math.max(0,shield.flash-dt);shield.broken=Math.max(0,shield.broken-dt);if(run){const stats=equipmentStats(run,cfg);shield.recovery=Math.max(0,(shield.recovery||0)-dt);if(shield.hp>0&&shield.recovery<=0)shield.hp=Math.min(shield.max,shield.hp+stats.shieldRegen*dt);}}
function absorb(shield,damage,delay=6,run,defence=0){const factor=100/(100+Math.max(0,defence));const used=Math.min(shield.hp,Math.max(0,damage)*factor);shield.hp-=used;if(used){shield.recovery=delay;shield.flash=.35;shield.hitAngle=shield.phase;if(shield.hp===0){shield.broken=.65;shield.max=0;if(run)run.shieldLevel=0;}}return Math.max(0,damage-used/factor);}
function damageDrone(run,index,damage){if(!run.droneHp||index<0||index>=run.droneHp.length)return;run.droneHp[index]=Math.max(0,run.droneHp[index]-Math.max(0,damage));if(run.droneHp[index]===0){run.droneHp.splice(index,1);run.drones=run.droneHp.length;}}
const shieldImages=new Map();
function renderShield(ctx,s,level,cfg,x,y,front){
 if(!s)return;
 level=Math.max(0,Number(level)||0);
 const condition=Math.max(0,Math.min(1,s.hp/Math.max(1,s.max))),power=(1-Math.exp(-Math.log2(1+level)/5))*(.3+.7*condition),tier=Math.min(6,Math.floor(Math.log2(1+level))),visualLevel=Math.min(10,level);
 const rx=cfg.shield_orbit?.rx||76,orbitY=cfg.shield_orbit?.ry||32.16,plateScale=cfg.shield_orbit?.plate_scale||1,flash=Math.max(0,Math.min(1,s.flash/.35));
 if(cfg.shield_render_mode==='front_plate'){
 if(!front)return;
 const facing=cfg.shield_facing===-1?-1:1,ratio=Math.max(0,Math.min(1,s.hp/Math.max(1,s.max)));
 ctx.save();ctx.translate(x,y);ctx.scale(facing,1);
 if(s.hp>0){
 const distance=rx*.93,r=13*plateScale,dy=Math.sqrt(3)*r,h=dy*2+r;
 ctx.translate(distance,0);
 // Project the honeycomb onto a narrow, forward-convex side-view surface.
 for(let rim=0;rim<2;rim++){
 ctx.save();ctx.translate(rim*11*plateScale,0);ctx.globalAlpha=(rim?.85:.45)*(.65+.35*condition);ctx.shadowColor='#59d6ff';ctx.shadowBlur=4+power*14+flash*10;
 ctx.beginPath();ctx.moveTo(-18*plateScale,-h);ctx.bezierCurveTo(18*plateScale,-h*.75,18*plateScale,h*.75,-18*plateScale,h);
 ctx.bezierCurveTo(29*plateScale,h*.75,29*plateScale,-h*.75,-18*plateScale,-h);ctx.closePath();
 ctx.fillStyle='rgba(75,174,238,'+(.13+power*.18)+')';ctx.fill();ctx.strokeStyle=rim?'#a4edff':'#4aa1d8';ctx.lineWidth=1.4+power*1.6;ctx.stroke();ctx.restore();
 }
 for(let col=-1;col<=1;col++)for(let row=-2;row<=2;row++){
 if(col!==0&&row===2)continue;
 const py=(row+(col===0?0:.5))*dy,px=col*r*.56+21*plateScale*(1-(py/h)**2)-12*plateScale;
 ctx.save();ctx.translate(px,py);ctx.scale(.39,1);ctx.globalAlpha=.55+.24*condition;
 const glass=ctx.createLinearGradient(-r,-r,r,r);glass.addColorStop(0,'rgba(202,247,255,'+(.17+power*.28)+')');glass.addColorStop(.55,'rgba(42,120,205,.09)');glass.addColorStop(1,'rgba(135,220,255,.32)');
 ctx.beginPath();for(let k=0;k<6;k++){const a=k*Math.PI/3;if(k===0)ctx.moveTo(r*Math.cos(a),r*Math.sin(a));else ctx.lineTo(r*Math.cos(a),r*Math.sin(a));}ctx.closePath();ctx.fillStyle=glass;ctx.fill();ctx.strokeStyle=flash>.2?'#f1ffff':'#8bdfff';ctx.lineWidth=1.5+power;ctx.stroke();ctx.restore();
 }
 if(tier>=2){ctx.globalAlpha=.25+power*.5;ctx.strokeStyle='#d5faff';ctx.shadowColor='#4acaff';ctx.shadowBlur=8+power*10;ctx.lineWidth=1+power*2;ctx.beginPath();ctx.moveTo(-4*plateScale,-h);ctx.bezierCurveTo(37*plateScale,-h*.75,37*plateScale,h*.75,-4*plateScale,h);ctx.stroke();}
 if(tier>=4){ctx.globalAlpha=power*.4;ctx.lineWidth=1;for(let k=0;k<5;k++){const yy=(k-2)*dy*.85;ctx.beginPath();ctx.moveTo(22*plateScale,yy);ctx.lineTo(33*plateScale,yy*.9);ctx.stroke();}}

 }else if(s.broken>0){const q=1-s.broken/.65;ctx.globalAlpha=1-q;ctx.fillStyle='#a9caff';for(let i=0;i<18;i++){const a=i*2.399963;ctx.save();ctx.translate(rx*.93+Math.cos(a)*q*42,(i%3-1)*39+Math.sin(a)*q*35);ctx.rotate(a+q*4);ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(4,3);ctx.lineTo(-4,3);ctx.closePath();ctx.fill();ctx.restore();}}
 ctx.restore();return;
 }
 if(s.hp>0){
 const ratio=s.hp/Math.max(1,s.max),max=Math.min(cfg.shield_plate_max||6,(cfg.shield_plate_min||3)+Math.floor(Math.max(0,visualLevel-1)/3)),count=Math.max(1,Math.ceil(max*(.55+.45*ratio)));
 const healing=cfg.shield_render_mode==='healing_cross';
 // Render the rear and front halves on their corresponding sides of the tower.
 ctx.save();
 const intensity=(.18+.45*power)*(.6+.4*ratio);
 ctx.globalAlpha=Math.min(.85,intensity*(front?1:.65)+flash*.30);
 ctx.strokeStyle=healing?'#8df5b2':flash>.2?'#dcfbff':'#64d9ff';
 ctx.shadowColor=healing?'#4bfa8f':'#38cfff';ctx.shadowBlur=4+power*15+flash*12;
 ctx.lineWidth=1.4+power*2+flash*1.5;
 ctx.beginPath();ctx.ellipse(x,y,rx,orbitY,0,front?0:Math.PI,front?Math.PI:Math.PI*2);ctx.stroke();
 // Secondary fine energy line, kept transparent to preserve the tower silhouette.
 ctx.globalAlpha*=.55;ctx.lineWidth=.8;ctx.shadowBlur=2;
 ctx.beginPath();ctx.ellipse(x,y,rx+4,orbitY+3,0,front?0:Math.PI,front?Math.PI:Math.PI*2);ctx.stroke();
 if(flash>0){const expand=(1-flash)*12;ctx.globalAlpha=flash*.65;ctx.strokeStyle=healing?'#ddffcb':'#d7faff';ctx.lineWidth=2;ctx.shadowBlur=10;ctx.beginPath();ctx.ellipse(x,y,rx+expand,orbitY+expand*.45,0,front?0:Math.PI,front?Math.PI:Math.PI*2);ctx.stroke();}
 if(tier>=3){ctx.globalAlpha=power*.35;ctx.lineWidth=.9+power;ctx.strokeStyle=healing?'#baffc6':'#b8eeff';ctx.beginPath();ctx.ellipse(x,y,rx+8,orbitY+6,0,front?0:Math.PI,front?Math.PI:Math.PI*2);ctx.stroke();}
 if(tier>=4){ctx.globalAlpha=power*.32;ctx.strokeStyle=healing?'#caffaa':'#b2eaff';ctx.lineWidth=1;for(let k=0;k<6;k++){const a=s.phase+k*Math.PI/3;if((Math.sin(a)>=0)!==front)continue;ctx.beginPath();ctx.moveTo(x+Math.cos(a)*(rx+3),y+Math.sin(a)*(orbitY+3));ctx.lineTo(x+Math.cos(a)*(rx+12),y+Math.sin(a)*(orbitY+11));ctx.stroke();}}
 ctx.restore();
 for(let i=0;i<count;i++){
 const a=s.phase+i*Math.PI*2/count,depth=Math.sin(a);if((depth>=0)!==front)continue;
 const px=x+Math.cos(a)*rx,py=y+depth*orbitY;
 const depthScale=.85+.15*depth,width=19.4*depthScale*plateScale,height=24*depthScale*plateScale;
 const glow=Math.max(0,flash*Math.cos(a-s.hitAngle));
 ctx.save();ctx.translate(px,py);
 ctx.globalAlpha=(front?.98:.70)*(.8+.2*ratio);ctx.shadowColor='#72dfff';ctx.shadowBlur=4+power*17+glow*18;
 if(healing){
 ctx.scale(plateScale,plateScale);ctx.shadowColor='#54f7a2';ctx.shadowBlur=5+power*15+glow*12;
 const emerald=ctx.createLinearGradient(-18,-22,18,22);emerald.addColorStop(0,'#d8ffb3');emerald.addColorStop(.28,'#54e49b');emerald.addColorStop(.57,'#168b62');emerald.addColorStop(1,'#0b503d');
 ctx.beginPath();ctx.moveTo(0,-23);ctx.lineTo(8,-15);ctx.lineTo(7,-7);ctx.lineTo(15,-8);ctx.lineTo(23,0);ctx.lineTo(15,8);ctx.lineTo(7,7);ctx.lineTo(8,15);ctx.lineTo(0,23);ctx.lineTo(-8,15);ctx.lineTo(-7,7);ctx.lineTo(-15,8);ctx.lineTo(-23,0);ctx.lineTo(-15,-8);ctx.lineTo(-7,-7);ctx.lineTo(-8,-15);ctx.closePath();ctx.fillStyle=emerald;ctx.fill();ctx.strokeStyle='#b2f6c5';ctx.lineWidth=1.6+power*1.3;ctx.stroke();
 ctx.shadowBlur=0;ctx.strokeStyle='#e3f7b1';ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(0,18);ctx.moveTo(-18,0);ctx.lineTo(18,0);ctx.stroke();
 ctx.fillStyle='#edffe3';ctx.shadowColor='#b5ffb2';ctx.shadowBlur=4+power*16;ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(5,0);ctx.lineTo(0,6);ctx.lineTo(-5,0);ctx.closePath();ctx.fill();ctx.restore();continue;
 }
 if(cfg.shield_render_mode!=='procedural'&&cfg.shield_sprite){let img=shieldImages.get(cfg.shield_sprite);if(!img){img=new Image();img.src=cfg.shield_sprite;shieldImages.set(cfg.shield_sprite,img);}if(img.complete&&img.naturalWidth>0){const hh=height*2,ww=hh*img.naturalWidth/img.naturalHeight;ctx.drawImage(img,-ww/2,-hh/2,ww,hh);if(glow>.08){ctx.globalAlpha=glow*.8;ctx.strokeStyle='#d9faff';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(0,0,ww*.55+(1-flash)*8,hh*.52+(1-flash)*8,0,0,Math.PI*2);ctx.stroke();}ctx.restore();continue;}}
 const g=ctx.createLinearGradient(-width,-height,width,height);g.addColorStop(0,'rgba(219,250,255,.82)');g.addColorStop(.35,'rgba(77,160,218,.35)');g.addColorStop(.55,'rgba(186,239,255,'+(.42+power*.4)+')');g.addColorStop(1,'rgba(39,93,152,.68)');
 ctx.beginPath();ctx.moveTo(0,-height);ctx.lineTo(width,-height*.52);ctx.lineTo(width*.8,height*.47);ctx.lineTo(0,height);ctx.lineTo(-width*.8,height*.47);ctx.lineTo(-width,-height*.52);ctx.closePath();ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=glow>.2?'#efffff':'#8adcf6';ctx.lineWidth=1.6+power*1.7+glow*2;ctx.stroke();ctx.shadowBlur=0;
 ctx.strokeStyle='rgba(236,253,255,.8)';ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(-width*.7,-height*.44);ctx.lineTo(0,-height*.8);ctx.lineTo(width*.6,-height*.48);ctx.stroke();
 ctx.strokeStyle='rgba(142,221,255,.45)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,-height*.8);ctx.lineTo(0,height*.76);ctx.moveTo(-width*.7,height*.35);ctx.lineTo(width*.65,-height*.42);ctx.stroke();
 ctx.restore();
 }
 }
 if(front&&s.broken>0){const q=1-s.broken/.65;ctx.save();ctx.globalAlpha=1-q;ctx.fillStyle=cfg.shield_render_mode==='healing_cross'?'#a6f8ba':'#a9eaff';for(let i=0;i<22;i++){const a=i*2.399963+s.hitAngle;const px=x+Math.cos(a)*(rx+45*q),py=y+Math.sin(a)*(orbitY*.7+45*q);ctx.save();ctx.translate(px,py);ctx.rotate(a+q*5);ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,1);ctx.lineTo(-3,5);ctx.closePath();ctx.fill();ctx.restore();}ctx.restore();}
}
function renderHealth(ctx,x,y,hp,maxHp,shield,art,fillBounds,subject='CHARACTER'){
 const ratio=Math.max(0,Math.min(1,hp/Math.max(1,maxHp))),breached=hp<=0;
 const sr=shield?.max>0?Math.max(0,Math.min(1,shield.hp/shield.max)):0;
 if(art?.complete&&art.naturalWidth>0){
 const w=148,h=w*art.naturalHeight/art.naturalWidth;
 ctx.save();ctx.translate(x,y);ctx.drawImage(art,-w/2,-h/2,w,h);
 const b=fillBounds||[.225,.415,.85,.60],left=-w/2+w*b[0],right=-w/2+w*b[2],top=-h/2+h*b[1],bottom=-h/2+h*b[3];
 ctx.save();ctx.beginPath();ctx.moveTo(left+3,top);ctx.lineTo(right-4,top);ctx.lineTo(right,(top+bottom)/2);ctx.lineTo(right-4,bottom);ctx.lineTo(left+3,bottom);ctx.lineTo(left,(top+bottom)/2);ctx.closePath();ctx.clip();ctx.fillStyle='#131c2a';ctx.fillRect(left,top,right-left,bottom-top);
 const fill=ctx.createLinearGradient(0,top,0,bottom);fill.addColorStop(0,ratio<=.3?'#ffac72':ratio<=.7?'#ffe098':'#a0eaff');fill.addColorStop(1,ratio<=.3?'#b83136':ratio<=.7?'#bb7728':'#216ab3');ctx.fillStyle=fill;ctx.fillRect(left,top,(right-left)*ratio,bottom-top);ctx.restore();
 ctx.font='bold 9px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=2.8;ctx.strokeStyle='#10202f';ctx.fillStyle='#fff6dd';const label=breached?'BREACHED':Math.ceil(hp)+' / '+Math.ceil(maxHp);ctx.strokeText(label,(left+right)/2,(top+bottom)/2);ctx.fillText(label,(left+right)/2,(top+bottom)/2);
 if(shield?.max>0){ctx.fillStyle='#081421';ctx.fillRect(left,bottom+7,right-left,4);ctx.fillStyle='#78e4fc';ctx.fillRect(left,bottom+7,(right-left)*sr,4);ctx.fillStyle='#b0ebff';ctx.strokeStyle='#14283e';ctx.lineWidth=3;const shieldLabel='Shield '+Math.ceil(shield.hp)+' / '+Math.ceil(shield.max);ctx.strokeText(shieldLabel,(left+right)/2,bottom+18);ctx.fillText(shieldLabel,(left+right)/2,bottom+18);}
 ctx.restore();return;
 }
 const metal=ctx.createLinearGradient(0,y-16,0,y+26);metal.addColorStop(0,'#f6d99a');metal.addColorStop(.32,'#ac8548');metal.addColorStop(.65,'#78582f');metal.addColorStop(1,'#d0a75d');
 ctx.save();ctx.translate(x,y);ctx.shadowColor='#07111b';ctx.shadowBlur=5;
 // Symmetrical battlement crest, bevelled gold frame, tapered character ends.
 ctx.beginPath();ctx.moveTo(-65,-10);ctx.lineTo(-59,-16);ctx.lineTo(-49,-16);ctx.lineTo(-49,-11);ctx.lineTo(-39,-11);ctx.lineTo(-39,-16);ctx.lineTo(39,-16);ctx.lineTo(39,-11);ctx.lineTo(49,-11);ctx.lineTo(49,-16);ctx.lineTo(59,-16);ctx.lineTo(65,-10);ctx.lineTo(65,14);ctx.lineTo(56,22);ctx.lineTo(-56,22);ctx.lineTo(-65,14);ctx.closePath();ctx.fillStyle=metal;ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#382c24';ctx.lineWidth=2;ctx.stroke();
 ctx.fillStyle='#15283b';ctx.fillRect(-59,-8,118,23);
 ctx.strokeStyle='#d1aa62';ctx.lineWidth=.8;ctx.strokeRect(-59,-8,118,23);
 const grad=ctx.createLinearGradient(0,-6,0,8);
 grad.addColorStop(0,ratio<=.3?'#ffac72':ratio<=.7?'#ffe098':'#a0eaff');grad.addColorStop(1,ratio<=.3?'#b83136':ratio<=.7?'#bb7728':'#216ab3');
 ctx.fillStyle='#081421';ctx.fillRect(-55,-5,110,13);ctx.fillStyle=grad;ctx.fillRect(-55,-5,110*ratio,13);
 for(let i=1;i<5;i++){ctx.fillStyle='rgba(6,20,33,.48)';ctx.fillRect(-55+i*22,-5,1,13);}
 ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=2.6;ctx.strokeStyle='#10202f';ctx.fillStyle='#fff6dd';
 const label=breached?'BREACHED':Math.ceil(hp)+' / '+Math.ceil(maxHp);ctx.strokeText(label,0,1.5);ctx.fillText(label,0,1.5);
 ctx.fillStyle='#0a1927';ctx.fillRect(-55,11,110,4);if(sr>0){ctx.fillStyle='#78e4fc';ctx.fillRect(-55,11,110*sr,4);}
 // Tiny blue crystal crest and metal rivets.
 ctx.fillStyle='#e8c681';for(const px of [-61,61]){ctx.beginPath();ctx.arc(px,3,1.6,0,Math.PI*2);ctx.fill();}
 ctx.beginPath();ctx.moveTo(0,-25);ctx.lineTo(8,-16);ctx.lineTo(0,-8);ctx.lineTo(-8,-16);ctx.closePath();ctx.fillStyle=metal;ctx.fill();ctx.strokeStyle='#4d3924';ctx.stroke();
 ctx.beginPath();ctx.moveTo(0,-22);ctx.lineTo(5,-16);ctx.lineTo(0,-11);ctx.lineTo(-5,-16);ctx.closePath();ctx.fillStyle=breached?'#a74742':'#5dc8ff';ctx.fill();
 ctx.font='bold 9px sans-serif';ctx.fillStyle=breached?'#ff9b82':ratio<=.3?'#ffc095':'#e8c984';ctx.textBaseline='bottom';ctx.strokeStyle='#10202f';ctx.lineWidth=2;const title=breached?subject+' BREACHED':ratio<=.3?(subject==='CHARACTER'?'CRITICAL':subject+' · CRITICAL'):subject;ctx.strokeText(title,0,-27);ctx.fillText(title,0,-27);
 if(shield?.max>0){ctx.font='bold 9px sans-serif';ctx.textBaseline='top';ctx.fillStyle='#b0ebff';ctx.strokeText('Shield '+Math.ceil(shield.hp)+' / '+Math.ceil(shield.max),0,24);ctx.fillText('Shield '+Math.ceil(shield.hp)+' / '+Math.ceil(shield.max),0,24);}
 ctx.restore();
}
global.MonstersClashCharacterUpgrades=Object.freeze({combatDefinitions,formatCombatStat,baseCombatStats,orbRange,skillCooldown,selectEquipment,equip,quote,equipmentStats,createShield,purchase,attackStats,update,absorb,damageDrone,renderShield,renderHealth});
})(window);
