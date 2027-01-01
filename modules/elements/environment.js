/* Monsters Clash - single authoritative environmental map engine.
   Owns ambient weather and combat/map statuses; map data comes from stage JSON. */
(function(global){
'use strict';
const W=960,H=480,rand=(a,b)=>a+Math.random()*(b-a);
const palettes={
 leaves:['#b3e87b','#75b951','#d6d77c','#edf2a9'],
 wind:['#dce9b3','#d8e3a1','#c1d78e'],
 embers:['#ffe18c','#ff9c35','#ff692e','#f7c35a'],
 snow:['#ffffff','#e5f8ff','#c0e9f8'],
 dust:['#d9c9a5','#b6a68c','#f1e3bf'],
 spores:['#a4e8a0','#72c4a8','#c9e7a5'],
 rain:['#b7def1','#8cc6d9'],
 metal:['#d7e5f2','#9aaec4','#fff1b8']
};
let stage=null,ambient=null,hazard=null,particles=[],hazardZones=[],elapsed=0,hazardIn=Infinity,gustClock=0,heavyRainTime=0,shoreClock=0,shoreStorm=0,enabled=true,hazardsEnabled=true;
function matchesElement(unitOrMonster){
 const m=unitOrMonster?.m||unitOrMonster;
 const element=String(m?.elemental?.primary||m?.element||'neutral').toLowerCase();
 const mapElement=String(stage?.element||stage?.affinity||'neutral').toLowerCase();
 return m?.elemental?.stage_affinity_enabled!==false&&element!=='neutral'&&element===mapElement;
}
function seed(initial=false){
 const k=ambient.type,up=k==='embers'||k==='spores';
 if(k==='wind')return {x:initial?rand(-30,W+30):-25,y:rand(105,H-25),size:rand(.45,1.1)*ambient.size,speed:rand(.65,1.35)*ambient.speed,phase:rand(0,7),rotation:0,color:palettes.wind[Math.floor(rand(0,palettes.wind.length))]};
 if(k==='dust'&&ambient.sand_wind?.enabled){
   const near=Math.random()<.72;
   return {x:initial?rand(-30,W+30):rand(-65,-8),y:near?rand(275,465):rand(110,290),size:rand(.45,1.1)*ambient.size,speed:rand(.55,1.45)*ambient.speed,phase:rand(0,7),rotation:rand(0,7),near,color:palettes.dust[Math.floor(rand(0,palettes.dust.length))]};
 }
 return {x:rand(-30,W+30),y:initial?rand(-20,H+20):(up?H+25:-25),size:rand(.55,1.35)*ambient.size,
 speed:rand(.7,1.3)*ambient.speed,phase:rand(0,7),rotation:rand(0,7),
 color:palettes[k][Math.floor(rand(0,palettes[k].length))]};
}
function configure(map,round=1,growth={}){
 stage=map?.enabled===false?null:(map||null);
 const a=stage?.ambient;
 ambient=a?.enabled!==false&&a&&palettes[a.type]?{
   type:a.type,count:Math.max(0,Math.min(130,Math.round(Number(a.count)||0))),
   speed:Math.max(0,Math.min(250,Number(a.speed)||20)),drift:Number(a.drift)||0,
   opacity:Math.min(1,Math.max(0,Number(a.opacity)||.6)),
   size:Math.min(12,Math.max(.5,Number(a.size)||3)),
   layer:a.layer==='foreground'?'foreground':'background',
   heavy_count:Math.max(0,Math.min(140,Math.round(Number(a.heavy_count)||Number(a.count)||0))),
   ground_splashes:!!a.ground_splashes,
   icy_wind:a.icy_wind||null,
   sand_wind:a.sand_wind||null,
   sand_devils:a.sand_devils||null
 }:null;
 hazard=stage?.hazard?.enabled?{...stage.hazard}:null;
 // Max-HP damage already grows with round HP; only flat damage needs explicit multiplication.
 if(hazard){growth={...growth,...(hazard.growth||{})};const n=Math.max(0,round-1),factor=(pct,cap)=>Math.min(cap,1+n*(pct||0)/100),radius=factor(growth.radius_pct,growth.max_radius_factor||1),push=factor(growth.knockback_pct,growth.max_knockback_factor||1),frequency=factor(growth.frequency_pct,growth.max_frequency_factor||1),duration=factor(growth.duration_pct,growth.max_duration_factor||1);
 if(Number.isFinite(hazard.damage))hazard.damage*=Math.min(growth.max_damage_factor||4,Math.pow(1+(growth.damage_pct||0)/100,n));
 for(const k of ['damage_max_hp_pct','damage_max_hp_pct_per_second','bleed_max_hp_pct_per_second','bleed_pct_per_second'])if(Number.isFinite(hazard[k]))hazard[k]=Math.min(1,hazard[k]*factor(growth.percent_damage_growth_pct,growth.max_percent_damage_factor||1));
 if(Number.isFinite(hazard.zone_radius))hazard.zone_radius*=radius;
 if(Number.isFinite(hazard.knockback_distance))hazard.knockback_distance=Math.round(hazard.knockback_distance*push*100)/100;
 if(Array.isArray(hazard.interval_seconds))hazard.interval_seconds=hazard.interval_seconds.map(v=>Math.max(growth.min_interval_seconds||1,Math.round(v/frequency*100)/100));
 for(const k of ['active_seconds','bleed_duration_seconds','burn_visual_seconds','visual_duration_seconds','slow_duration_seconds','freeze_duration_seconds','stagger_duration_seconds','root_duration_seconds','dizzy_seconds','airborne_seconds'])if(Number.isFinite(hazard[k]))hazard[k]=Math.round(hazard[k]*duration*100)/100;
 hazard.max_zone_count=Math.max(1,Math.min(2,Math.floor(growth.max_zone_count||2)));hazard.warning_seconds=Math.max(growth.min_warning_seconds||.3,Number(hazard.warning_seconds)||1);hazard.visual_thickness=growth.visual_thickness||1;}
 elapsed=0;gustClock=0;heavyRainTime=0;shoreClock=0;shoreStorm=0;particles=[];hazardZones=[];
 if(ambient)for(let i=0;i<(ambient.type==='rain'?Math.max(ambient.count,ambient.heavy_count):ambient.count);i++)particles.push(seed(true));
 hazardIn=hazard?Math.max(1,Number(hazard.first_trigger_seconds)||10):Infinity;
}
function status(u){
 if(!u.environmentStatus)u.environmentStatus={slowTime:0,slowPct:0,freezeTime:0,lastTick:-1,source:null,fireVisual:0,shatterTime:0,rootTime:0,rootRelease:0,staggerTime:0,bleedTime:0,bleedRate:0,bleedTick:0,feedback:{}};
 return u.environmentStatus;
}
// Timed self-protection removes current ailments and blocks newly applied ones.
function setStatusImmunity(u,enabled){
 if(!u)return;enabled=!!enabled;
 if(enabled&&!u.statusImmune){u.environmentStatus=null;status(u);}
 u.statusImmune=enabled;
}
function immuneToStatus(u){return !!u?.statusImmune;}
// Combat ailments are independent of map hazards. Refresh the strongest wound rather than stack it.
function applyWindLift(u,duration,height,dizzy=0,source='combat',sustain=false){
 if(!(u?.hp>0&&duration>0)||immuneToStatus(u)||u.m?.elemental?.status_immunities?.includes('wind'))return false;
 const st=status(u),active=st.airborneTime>0;if(active&&!sustain)return false;
 // Refresh time without resetting the monster's current height; smoothly hover until the final hit expires.
 st.airborneDuration=Math.max(active?st.airborneDuration||0:0,duration);st.airborneTime=Math.max(active?st.airborneTime:0,duration);st.liftHeight=Math.max(active?st.liftHeight||0:0,height);st.landingDizzy=Math.max(active?st.landingDizzy||0:0,dizzy);st.windSource=active&&st.windSource==='combat'?'combat':source;st.windSustained=sustain;
 if(!active)st.windLift=0;
 u.charge=null;u.walking=false;u.anim=null;u.projectileAction=null;return true;
}
function applyCombatBleed(u,totalDamage,duration){
 if(immuneToStatus(u))return false;if(!(u?.hp>0&&totalDamage>0&&duration>0))return false;
 const s=status(u),dps=totalDamage/duration;
 s.combatBleedDps=Math.max(s.combatBleedTime>0?s.combatBleedDps||0:0,dps);
 s.combatBleedTime=Math.max(s.combatBleedTime||0,duration);return true;
}
function applyParalysis(u,duration,maxDuration,immunitySeconds){
 if(immuneToStatus(u))return false;if(!(u?.hp>0&&duration>0))return false;
 const s=status(u);if(s.paralysisTime>0||s.paralysisImmunity>0)return false;
 s.paralysisTime=Math.min(duration,Math.max(0,maxDuration));
 s.paralysisImmunity=s.paralysisTime+Math.max(0,immunitySeconds);
 return s.paralysisTime>0;
}
function applyCombatSlow(u,pct,duration){
 if(immuneToStatus(u))return false;if(!(u?.hp>0&&pct>0&&duration>0)||u.m?.elemental?.status_immunities?.includes('slow'))return false;
 const s=status(u),strength=Math.min(.9,pct),effects=s.combatSlows||=( {} );
 effects[strength]=Math.max(effects[strength]||0,duration);
 s.combatSlowPct=Math.max(s.combatSlowPct||0,strength);return true;
}
function applyCombatBurn(u,dps,duration,source){
 if(immuneToStatus(u))return false;if(!(u?.hp>0&&dps>0&&duration>0)||u.m?.elemental?.status_immunities?.includes('burn'))return false;
 const s=status(u);if(!(s.combatBurnTime>0)||dps>=s.combatBurnDps){s.combatBurnDps=dps;s.combatBurnSource=source;}
 s.combatBurnTime=Math.max(s.combatBurnTime||0,duration);return true;
}
// Common combat statuses. Each source supplies its own strength and duration.
function applyWet(u,value,duration){if(immuneToStatus(u))return false;if(!(u?.hp>0&&duration>0&&value>0)||u.m?.elemental?.status_immunities?.includes('wet'))return false;const s=status(u);s.wetPct=Math.max(s.wetTime>0?s.wetPct||0:0,Math.min(.5,value));s.wetTime=Math.max(s.wetTime||0,duration);return true;}
// Dark curses share a registry, coexist by ID, and refresh rather than stack.
const curseRules=Object.freeze({
 agony:{strength:.25,cap:.30,duration:4,maxDuration:8,radius:75,maxRadius:120,maxTargets:3},
 decay:{duration:5,maxDuration:8},siphoning:{duration:5,maxDuration:8,healRatio:.30},
 ruin:{strength:.15,cap:.40,duration:4,maxDuration:8},
 weakness:{strength:.20,cap:.40,duration:4,maxDuration:8},
 suppression:{strength:.20,cap:.40,duration:4,maxDuration:8},
 wasting:{strength:.15,cap:.40,duration:4,maxDuration:8},
 despair:{strength:.20,cap:.80,duration:4,maxDuration:8},
 doom:{duration:4,maxDuration:6,radius:75,maxRadius:120,maxTargets:3},
 silence:{duration:2,maxDuration:3}
});
function curseOf(u,id){const c=u?.environmentStatus?.curses?.[id];return !immuneToStatus(u)&&c?.remaining>0?c:null;}
function hasCurse(u){return !immuneToStatus(u)&&Object.values(u?.environmentStatus?.curses||{}).some(c=>c.remaining>0);}
function applyNamedCurse(u,id,options={}){
 const q=Object.hasOwn(curseRules,id)?curseRules[id]:null;if(!q||immuneToStatus(u)||!(u?.hp>0)||u.m?.elemental?.status_immunities?.some(x=>x==='curse'||x===id))return false;
 const duration=Math.min(q.maxDuration,Math.max(0,Number(options.duration??q.duration)||0));if(!duration)return false;
 const strength=Math.min(q.cap??1,Math.max(0,Number(options.strength??q.strength??0)||0)),dps=Math.max(0,Number(options.damagePerSecond)||0),damage=Math.max(0,Number(options.damage)||0);
 if((q.cap&&strength<=0)||(['decay','siphoning'].includes(id)&&!dps)||(id==='doom'&&!damage))return false;
 const radius=Math.min(q.maxRadius??0,Math.max(0,Number(options.radius??q.radius??0)||0)),healRatio=Math.min(.50,Math.max(0,Number(options.healRatio??q.healRatio??0)||0));
 const list=status(u).curses||=(Object.create(null)),old=list[id],metric=damage||dps||strength;
 if(old?.remaining>0){
  const oldMetric=old.damage||old.dps||old.strength;
  if(metric>=oldMetric)Object.assign(old,{strength,dps,damage,radius,healRatio,source:options.source??null});
  // Doom keeps its first countdown; silence cannot be refreshed mid-disable.
  if(id!=='doom'&&id!=='silence')old.remaining=Math.max(old.remaining,duration);
 }else list[id]={remaining:duration,strength,dps,damage,radius,healRatio,source:options.source??null,tick:0,pending:0};
 return true;
}
function applyCurse(u,value,duration){return applyNamedCurse(u,'despair',{strength:value,duration});}
function outgoingCurseMultiplier(u,type){if(type==='true')return 1;const physical=type==='physical',magical=type==='magical'||type==='magic';return 1-Math.min(.40,(curseOf(u,'wasting')?.strength||0)+(physical?curseOf(u,'weakness')?.strength||0:magical?curseOf(u,'suppression')?.strength||0:0));}
function defenceCurseMultiplier(u){return 1-(curseOf(u,'ruin')?.strength||0);}
function canUseSkill(u){return !curseOf(u,'silence');}
function curseNearby(victim,units,radius,maxTargets){return units.filter(u=>u!==victim&&u.hp>0&&u.side===victim.side&&Math.hypot(u.x-victim.x,(u.y-victim.y)*1.45)<=radius).sort((a,b)=>Math.hypot(a.x-victim.x,(a.y-victim.y)*1.45)-Math.hypot(b.x-victim.x,(b.y-victim.y)*1.45)).slice(0,maxTargets);}
function tickCurses(u,dt,units,applyDamage){
 const list=u.environmentStatus?.curses;if(!list)return;
 for(const [id,c] of Object.entries(list)){
  if(u.hp<=0)break;const span=Math.min(c.remaining,dt);c.remaining=Math.max(0,c.remaining-span);if(c.remaining<1e-8)c.remaining=0;
  if(id==='decay'||id==='siphoning'){
   c.pending+=c.dps*span;c.tick+=span;if(c.tick>=.5-1e-8||!c.remaining){if(c.pending>0)applyDamage?.(u,c.pending,'magical','dark',null,{curse:true,healSource:id==='siphoning'?c.source:null,healRatio:c.healRatio});c.pending=0;c.tick=0;}
  }else if(id==='doom'&&!c.remaining){
   for(const v of [u,...curseNearby(u,units,c.radius,curseRules.doom.maxTargets)])if(v.hp>0)applyDamage?.(v,c.damage,'magical','dark',null,{curse:true});
  }
  if(!c.remaining)delete list[id];
 }
}
function applySeed(u,damage,duration,source){if(immuneToStatus(u))return false;if(!(u?.hp>0&&damage>0&&duration>0)||u.m?.elemental?.status_immunities?.includes('seeded'))return false;const s=status(u);if(s.seedTime>0)return false;s.seedTime=duration;s.seedDuration=duration;s.seedDamage=damage;s.seedSource=source;return true;}
function lightningMultiplier(u,element){const s=u?.environmentStatus;return element==='lightning'&&s?.wetTime>0?1+(s.wetPct||0):1;}
function healingMultiplier(u){return 1-(curseOf(u,'despair')?.strength||0);}
function movementMultiplier(u){if(immuneToStatus(u))return 1;const s=u?.environmentStatus;return (s?.paralysisTime>0||s?.freezeTime>0||s?.rootTime>0||s?.staggerTime>0||s?.airborneTime>0||s?.dizzyTime>0)?0:(1-Math.max(s?.slowTime>0?s.slowPct||0:0,s?.combatSlowPct||0))}
function canAct(u){if(immuneToStatus(u))return true;return !(u?.environmentStatus?.paralysisTime>0||u?.environmentStatus?.freezeTime>0||u?.environmentStatus?.staggerTime>0||u?.environmentStatus?.airborneTime>0||u?.environmentStatus?.dizzyTime>0)}
function update(dt,units,applyDamage,playSound,frontline=236,worldRight=925,groundMin=343,groundMax=429){
 const mapActive=!!stage&&enabled;
 dt=Math.max(0,Math.min(.06,Number(dt)||0));if(!dt)return;
 elapsed+=dt;gustClock+=dt;
 heavyRainTime=Math.max(0,heavyRainTime-dt);
 const shoreline=stage?.water_animation?.shoreline;
 if(shoreline?.enabled){
   // Blend the storm in and out; integrate the wave clock rather than jump phase.
   shoreStorm+=((heavyRainTime>0?1:0)-shoreStorm)*(1-Math.exp(-dt*3));
   shoreClock+=dt*(1+((shoreline.storm_speed_multiplier||1.8)-1)*shoreStorm);
 }
 if(mapActive&&ambient){
   const up=ambient.type==='embers'||ambient.type==='spores';
   // Wind is expressed by gently varied particle motion, never by drawn lines.
   // Two overlapping smooth pulses prevent a synchronized, mechanical gust.
   const wind=ambient.icy_wind?.enabled?ambient.icy_wind:null;
   const period=Math.max(3,Number(wind?.gust_period_seconds)||8);
   const phase=gustClock/period;
   const gust=wind?Math.max(0,Math.sin(phase*Math.PI*2)*.65+Math.sin(phase*Math.PI*3.41+.8)*.35):0;
   const gustPower=wind?Math.max(0,Number(wind.gust_strength)||16):0;
   const visibleCount=ambient.type==='rain'&&heavyRainTime<=0?ambient.count:particles.length;
   for(let i=0;i<visibleCount;i++){
     const p=particles[i];
     if(ambient.type==='wind'){
       const pulse=.6+.4*Math.sin(gustClock*.8+p.phase*.4);
       p.x+=(ambient.drift+p.speed*(.7+pulse))*dt;
       p.y+=Math.sin(elapsed*1.3+p.phase)*6*dt;
       if(p.x>W+30)particles[i]=seed(false);
       continue;
     }
     if(ambient?.type==='dust'&&ambient.sand_wind?.enabled){
       const sw=ambient.sand_wind,period=Math.max(3,Number(sw.gust_period_seconds)||9),strength=Math.max(0,Number(sw.gust_strength)||48);
       const pulse=Math.pow(Math.max(0,Math.sin(gustClock*Math.PI*2/period)),3);
       p.x+=(ambient.drift+p.speed+pulse*strength)*(p.near?1:.65)*dt;
       p.y+=(Math.sin(elapsed*1.6+p.phase)*8+Math.sin(elapsed*.65+p.phase*2)*4-pulse*5)*dt;
       if(p.x>W+65||p.y>H+25||p.y<90)particles[i]=seed(false);
       continue;
     }
     const flutter=Math.sin(elapsed*.85+p.phase)*4+Math.sin(elapsed*1.8+p.phase*.72)*2.4;
     const isEmber=ambient.type==='embers';
     // Rising ash follows its own soft air currents; each mote sways at a different pace.
     const sway=isEmber?Math.sin(elapsed*.48+p.phase)*9+Math.sin(elapsed*.94+p.phase*1.7)*3:0;
     const drift=ambient.drift+gust*gustPower+flutter+sway;
     p.y+=(up?-1:1)*p.speed*dt*(isEmber?.65+.22*Math.sin(p.phase+elapsed*.31):1+.08*Math.sin(p.phase+elapsed));
     p.x+=drift*dt*(.7+.3*Math.sin(p.phase*.5+1)**2);
     p.rotation+=dt*.35;
     // Rain travels down and sideways at a steady angle, without artificial wind strokes.
     if(p.y < -35||p.y > H+35||p.x < -55||p.x>W+55)particles[i]=seed(false);
   }
 }
 if(!Array.isArray(units))return;
 for(const u of units){
   if(!u||u.hp<=0)continue;
   u.environmentAge=(u.environmentAge||0)+dt;
   if(immuneToStatus(u))continue;
   const s=status(u);
   const feedback=s.feedback||(s.feedback={});
   s.wetTime=Math.max(0,(s.wetTime||0)-dt);tickCurses(u,dt,units,applyDamage);if(u.hp<=0)continue;
   if(s.seedTime>0){s.seedTime=Math.max(0,s.seedTime-dt);if(s.seedTime<1e-8){s.seedTime=0;applyDamage?.(u,s.seedDamage,'magical','nature',s.seedSource);s.seedDamage=0;s.seedSource=null;}}
   if(u.hp<=0)continue;
   for(const key of Object.keys(feedback)){feedback[key]=Math.max(0,feedback[key]-dt);if(!feedback[key])delete feedback[key];}
   if(s.fireVisual>0||s.combatBurnTime>0)feedback.burning=Math.max(s.fireVisual||0,s.combatBurnTime||0);
   if(s.combatSlowPct>0)feedback.chilled=3;
   if(s.combatSlows){for(const k of Object.keys(s.combatSlows)){s.combatSlows[k]=Math.max(0,s.combatSlows[k]-dt);if(s.combatSlows[k]<1e-8)delete s.combatSlows[k];}s.combatSlowPct=Math.max(0,...Object.keys(s.combatSlows).map(Number));}
   if(s.combatBurnTime>0){const span=Math.min(dt,s.combatBurnTime);s.combatBurnTime=Math.max(0,s.combatBurnTime-span);if(s.combatBurnTime<1e-8)s.combatBurnTime=0;s.combatBurnTick=(s.combatBurnTick||0)+span;s.combatBurnPending=(s.combatBurnPending||0)+span*s.combatBurnDps;if(s.combatBurnTick>=.5-1e-8||s.combatBurnTime===0){if(typeof applyDamage==='function')applyDamage(u,s.combatBurnPending,'magical','fire',s.combatBurnSource);s.combatBurnPending=0;s.combatBurnTick=0;}}
   if(s.bleedTime>0||s.combatBleedTime>0)feedback.bleeding=3;
   if(s.paralysisTime>0)feedback.paralyzed=1;
   if(s.rootTime>0)feedback.rooted=3;
   if(s.staggerTime>0)feedback.staggered=3;
   if(s.freezeTime>0)feedback.frozen=3;
   if(s.slowTime>0)feedback[s.source==='rain'?'drenched':'chilled']=3;
   s.slowTime=Math.max(0,s.slowTime-dt);
   const wasFrozen=s.freezeTime>0;
   s.freezeTime=Math.max(0,s.freezeTime-dt);
   s.staggerTime=Math.max(0,(s.staggerTime||0)-dt);
   s.dizzyTime=Math.max(0,(s.dizzyTime||0)-dt);
   s.paralysisTime=Math.max(0,(s.paralysisTime||0)-dt);
   s.paralysisImmunity=Math.max(0,(s.paralysisImmunity||0)-dt);
   if(s.airborneTime>0){
     if(!hazardsEnabled&&s.windSource!=='combat'){s.airborneTime=0;s.windLift=0;}
     else {s.airborneTime=Math.max(0,s.airborneTime-dt);if(s.windSustained){const p=Math.min(1,s.airborneTime/.38),target=(s.liftHeight||0)*p*p*(3-2*p);s.windLift+=(target-(s.windLift||0))*(1-Math.exp(-dt*12));}else s.windLift=(s.liftHeight||0)*Math.sin(Math.PI*s.airborneTime/s.airborneDuration);
       if(!s.airborneTime){s.windLift=0;s.dizzyTime=Math.max(s.dizzyTime,s.landingDizzy||0);}
     }
   }
   // The strongest bleed wins each tick, even when a map trap and a monster overlap.
   if(!mapActive||!hazardsEnabled||hazard?.type!=='piercing_spikes')s.bleedTime=0;
   const mapSpan=Math.min(dt,Math.max(0,s.bleedTime||0)),combatSpan=Math.min(dt,Math.max(0,s.combatBleedTime||0));
   if(mapSpan||combatSpan){
     const mapDps=u.maxhp*(s.bleedRate||0),combatDps=s.combatBleedDps||0,overlap=Math.min(mapSpan,combatSpan);
     s.bleedPending=(s.bleedPending||0)+Math.max(mapDps,combatDps)*overlap+mapDps*(mapSpan-overlap)+combatDps*(combatSpan-overlap);
     s.bleedTick=(s.bleedTick||0)+Math.max(mapSpan,combatSpan);
     s.bleedTime=Math.max(0,(s.bleedTime||0)-mapSpan);s.combatBleedTime=Math.max(0,(s.combatBleedTime||0)-combatSpan);if(s.bleedTime<1e-8)s.bleedTime=0;if(s.combatBleedTime<1e-8)s.combatBleedTime=0;
   }
   if(s.bleedPending>0&&(s.bleedTick>=.5-1e-8||(!(s.bleedTime>0)&&!(s.combatBleedTime>0)))){
     if(typeof applyDamage==='function')applyDamage(u,s.bleedPending,'true','bleed');
     s.bleedPending=0;s.bleedTick=0;
   }
   const wasRooted=s.rootTime>0;
   s.rootTime=Math.max(0,(s.rootTime||0)-dt);
   s.rootRelease=Math.max(0,(s.rootRelease||0)-dt);
   if(wasRooted&&s.rootTime===0)s.rootRelease=.35;
   s.fireVisual=Math.max(0,(s.fireVisual||0)-dt);
   s.shatterTime=Math.max(0,(s.shatterTime||0)-dt);
   if(wasFrozen&&s.freezeTime===0)s.shatterTime=.38;
   if(s.slowTime===0){s.slowPct=0;if(s.freezeTime===0)s.source=null;}
 }
 if(!mapActive||!hazardsEnabled||!hazard){hazardZones=[];return;}
 if(hazard.type==='burning_areas'||hazard.type==='entangling_roots'||hazard.type==='earth_tremor'||hazard.type==='piercing_spikes'||hazard.type==='tornado'){
   // Zones are spatial hazards. They warn before igniting and damage only occupants.
   for(const zone of hazardZones){
     if(zone.warning>0){
       zone.warning=Math.max(0,zone.warning-dt);if(zone.warning===0)playSound?.(hazard.type+'_active');
     }else if(zone.remaining>0){
       zone.remaining=Math.max(0,zone.remaining-dt);
       let tornadoTick=false;
       if(hazard.type==='tornado'){const count=Math.max(1,Number(hazard.damage_ticks)||1),duration=Math.max(.5,Number(hazard.active_seconds)||3),interval=duration/count;zone.tornadoTick??=0;if(zone.tornadoTick<count&&duration-zone.remaining+1e-8>=zone.tornadoTick*interval){zone.tornadoTick++;tornadoTick=true;}}
       // Tremor is a single impact, not a repeated damage field.
       const impact=(hazard.type==='earth_tremor'||hazard.type==='piercing_spikes')&&!zone.impacted;
       if(impact)zone.impacted=true;
       for(const u of units){
         if(!u||u.hp<=0||matchesElement(u)||u.environmentAge<(Number(hazard.minimum_spawn_age_seconds)||0) )continue;
         const ai=u.m?.ai,airborne=['fly','float'].includes(ai?.locomotion)&&!((u.aerionGroundedUntil||0)>(u.aerionGroundedAt||0)),height=Math.max(0,airborne?(Number(ai.flight_height)||65)+Math.sin(u.phase||0)*6:0)+Math.max(0,Number(u.environmentLift)||0)+(hazard.type==='tornado'?0:Math.max(0,u.environmentStatus?.windLift||0));
         const reach=hazard.vertical_reach||{},ground=reach.ground_height??10,upper=reach.air_height??ground;
         const factor=height<=ground?1:height<=upper?Math.max(0,Math.min(1,reach.air_factor??0)):0;
         if(factor<=0)continue;
         const dx=(u.x-zone.x)/zone.radius,dy=(u.y-zone.y)/(zone.radius*.48);
         if(dx*dx+dy*dy<=1){
           if(hazard.type==='tornado'){
             if(!tornadoTick)continue;
             applyWindLift(u,Number(hazard.airborne_seconds)||1.4,Number(hazard.lift_height)||75,Number(hazard.dizzy_seconds)||1,'map',true);
             if(typeof applyDamage==='function')applyDamage(u,u.maxhp*(Number(hazard.damage_max_hp_pct)||.04)/Math.max(1,Number(hazard.damage_ticks)||1),'true','wind');
           }else if(hazard.type==='piercing_spikes'){
             if(!impact||zone.caught.has(u))continue;
             zone.caught.add(u);if(!immuneToStatus(u)){const st=status(u);
             st.bleedRate=Math.max(st.bleedTime>0?st.bleedRate||0:0,Math.max(0,Number(hazard.bleed_max_hp_pct_per_second)||0)*factor);
             st.bleedTime=Math.max(st.bleedTime||0,Number(hazard.bleed_duration_seconds)||4);}
             if(typeof applyDamage==='function')applyDamage(u,u.maxhp*Math.max(0,Number(hazard.damage_max_hp_pct)||0)*factor,'true','metal');
           }else if(hazard.type==='earth_tremor'){
             if(!impact||zone.caught.has(u))continue;
             zone.caught.add(u);if(!immuneToStatus(u)){const st=status(u);
             st.staggerTime=Math.max(st.staggerTime||0,Number(hazard.stagger_duration_seconds)||.8);
             u.charge=null;u.walking=false;if(u.anim)u.anim=null;
             const vx=u.x-zone.x,vy=(u.y-zone.y)*1.45,len=Math.hypot(vx,vy),push=(u.m?.trait?.type==='knockback_immunity'||u.m?.passive?.type==='knockback_immunity')?0:Math.max(0,Number(hazard.knockback_distance)||20);
             u.x=Math.max(u.environmentMinX??frontline,Math.min(worldRight,u.x+(len>.001?vx/len:(u.side>0?-1:1))*push));
             u.y=Math.max(groundMin,Math.min(groundMax,u.y+(len>.001?vy/len:0)*push/1.45));}
             if(typeof applyDamage==='function')applyDamage(u,u.maxhp*Math.max(0,Number(hazard.damage_max_hp_pct)||0)*factor,'true','earth');
           }else if(hazard.type==='entangling_roots'){
             if(!zone.caught.has(u)){zone.caught.add(u);if(immuneToStatus(u))continue;const st=status(u);st.rootTime=Math.max(st.rootTime||0,Number(hazard.root_duration_seconds)||1.8);st.rootRelease=0;}
           }else if(typeof applyDamage==='function'){if(!immuneToStatus(u))status(u).fireVisual=Math.max(.1,Number(hazard.burn_visual_seconds)||8);applyDamage(u,u.maxhp*Math.max(0,Number(hazard.damage_max_hp_pct_per_second)||0)*dt*factor,'true','fire');}
         }
       }
     }
   }
   hazardZones=hazardZones.filter(zone=>zone.warning>0||zone.remaining>0);
 }
 hazardIn-=dt;
 if(hazardIn>0)return;

 if(hazard.type==='heavy_rain'||hazard.type==='chill_freeze')playSound?.(hazard.type+'_active');
 if(hazard.type==='heavy_rain')heavyRainTime=Math.max(0,Number(hazard.visual_duration_seconds)||3.8);
 if(hazard.type==='burning_areas'||hazard.type==='entangling_roots'||hazard.type==='earth_tremor'||hazard.type==='piercing_spikes'||hazard.type==='tornado'){
   playSound?.(hazard.type+'_warning');
   const range=Array.isArray(hazard.zone_count)?hazard.zone_count:[1,2];
   const low=Math.max(1,Math.round(Number(range[0])||1)),high=Math.max(low,Math.round(Number(range[1])||low));
   const count=Math.min(hazard.max_zone_count||2,Math.floor(rand(low,high+1)));
   hazardZones=[];
   for(let i=0;i<count;i++){
     const radius=Math.max(25,Math.min(180,Number(hazard.zone_radius)||73));
     // Positions stay on the continuous battle floor, away from both towers.
     const right=Math.min(worldRight-75,frontline+614),leader=units.find(u=>u.environmentRole==='character'),left=Math.min(right,Math.max(75,leader?leader.x-160:frontline+35)),span=right-left;
     const x=count===1?rand(left,right):i===0?rand(left,left+span*.35):rand(left+span*.65,right);
     hazardZones.push({x,y:rand(groundMin,groundMax),radius,warning:Math.max(.3,Number(hazard.warning_seconds)||1),
       remaining:Math.max(.5,Number(hazard.active_seconds)||4),phase:rand(0,6),caught:new Set(),impacted:false});
   }
 }
 const limits=Array.isArray(hazard.interval_seconds)?hazard.interval_seconds:[15,22];
 hazardIn=Math.max(rand(Math.max(1,Number(limits[0])||15),Math.max(1,Number(limits[1])||22)),hazardZones.length?Math.max(.3,Number(hazard.warning_seconds)||1)+Math.max(.5,Number(hazard.active_seconds)||4)+.25:1);
 for(const u of units){
   if(!u||u.hp<=0||matchesElement(u)||u.environmentAge<(Number(hazard.minimum_spawn_age_seconds)||0))continue;
   if(hazard.type==='chill_freeze'||hazard.type==='heavy_rain'){
     if(immuneToStatus(u))continue;
     const isRain=hazard.type==='heavy_rain';
     const s=status(u);
     s.slowTime=Math.max(s.slowTime,Number(hazard.slow_duration_seconds)||3);
     s.source=isRain?'rain':'ice';if(isRain)applyWet(u,Number(hazard.wet_lightning_bonus_pct)||.15,Number(hazard.slow_duration_seconds)||3);
     s.slowPct=Math.max(s.slowPct,Math.min(.9,Math.max(0,Number(hazard.slow_pct)||.2)));
     if(!isRain&&Math.random()<Math.min(1,Math.max(0,Number(hazard.freeze_chance)||0)))
       s.freezeTime=Math.max(s.freezeTime,Number(hazard.freeze_duration_seconds)||.6);
   }else if(hazard.type==='instant_damage'&&typeof applyDamage==='function'){
     applyDamage(u,Math.max(0,Number(hazard.damage)||0),'true',hazard.element||'');
   }
 }
}
function getHazard(){return hazard;}
// One tapered, volumetric vortex for map hazards and character skills.
function renderTornado(ctx,x,y,r,h,t,{fade=1,seed=0,spin=3.2,strong=false,grass=false}={}){
 if(fade<=0||r<=0||h<=0)return;
 const radius=z=>r*(.13+.74*Math.pow(Math.max(0,z),.78)),bend=z=>r*.11*z*Math.sin(t*1.25+z*3+seed),angle=t*spin+seed;
 const rgba=(rgb,a)=>'rgba('+rgb+','+a+')',dark=strong?'9,17,18':'106,142,126',mid=strong?'39,57,55':'157,192,171',light=strong?'158,195,178':'237,250,229';
 ctx.save();ctx.translate(x,y);ctx.globalAlpha*=fade;ctx.lineCap='round';ctx.lineJoin='round';
 // Ground contact and a continuous translucent funnel core.
 ctx.save();ctx.scale(1,.25);const dust=ctx.createRadialGradient(0,0,0,0,0,r*.64);dust.addColorStop(0,rgba(dark,.35));dust.addColorStop(1,rgba(dark,0));ctx.fillStyle=dust;ctx.fillRect(-r*.64,-r*.64,r*1.28,r*1.28);ctx.restore();
 const core=ctx.createLinearGradient(-r,0,r,0);core.addColorStop(0,rgba(dark,0));core.addColorStop(.25,rgba(dark,strong?.82:.24));core.addColorStop(.52,rgba(mid,strong?.74:.30));core.addColorStop(.78,rgba(light,strong?.37:.25));core.addColorStop(1,rgba(light,0));
 ctx.fillStyle=core;ctx.beginPath();
 for(let i=0;i<=32;i++){const z=i/32,px=bend(z)-radius(z),py=-z*h;if(!i)ctx.moveTo(px,py);else ctx.lineTo(px,py);}
 for(let i=32;i>=0;i--){const z=i/32;ctx.lineTo(bend(z)+radius(z),-z*h);}ctx.closePath();ctx.fill();
 // Helical wind ribbons wrap around the same axis and rotate in one direction.
 const count=strong?5:4,turns=strong?3.1:2.7;
 // Soft, irregular mist fills the interior between the helical ribbons.
 for(let i=0;i<15;i++){
  const z=(i+.5)/15,rr=radius(z),a=angle+i*.91,px=bend(z)+Math.cos(a)*rr*.22;
  ctx.save();ctx.translate(px,-z*h);ctx.scale(rr,h*.085);const mist=ctx.createRadialGradient(0,0,0,0,0,1);
  mist.addColorStop(0,rgba(mid,strong?.34:.26));mist.addColorStop(.62,rgba(light,strong?.15:.20));mist.addColorStop(1,rgba(light,0));ctx.fillStyle=mist;ctx.fillRect(-1,-1,2,2);ctx.restore();
 }
 for(const front of [false,true]){
  for(let j=0;j<count;j++){
   const phase=angle+j*Math.PI*2/count,points=[];
   const flush=()=>{
    if(points.length<2){points.length=0;return;}
    const first=points[0],last=points[points.length-1],z=(first.z+last.z)/2;
    const grad=ctx.createLinearGradient(-r,-z*h,r,-z*h);
    grad.addColorStop(0,rgba(front?mid:dark,0));grad.addColorStop(.22,rgba(front?mid:dark,front?(strong?.84:.62):(strong?.54:.25)));grad.addColorStop(.55,rgba(front?(strong&&j%3!==0?mid:light):mid,front?(strong?.87:.74):.34));grad.addColorStop(.85,rgba(front?mid:dark,front?.56:.23));grad.addColorStop(1,rgba(front?mid:dark,0));
    ctx.fillStyle=grad;ctx.beginPath();
    for(const [i,p] of points.entries()){const q=points[Math.min(points.length-1,i+1)],prev=points[Math.max(0,i-1)],dx=q.x-prev.x,dy=q.y-prev.y,len=Math.hypot(dx,dy)||1,w=p.w*Math.min(1,(i+1)/3,(points.length-i)/3);const x=p.x-dy/len*w,y=p.y+dx/len*w;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}
    for(let i=points.length-1;i>=0;i--){const p=points[i],q=points[Math.min(points.length-1,i+1)],prev=points[Math.max(0,i-1)],dx=q.x-prev.x,dy=q.y-prev.y,len=Math.hypot(dx,dy)||1,w=p.w*Math.min(1,(i+1)/3,(points.length-i)/3);ctx.lineTo(p.x+dy/len*w,p.y-dx/len*w);}
    ctx.closePath();ctx.fill();points.length=0;
   };
   for(let i=0;i<=128;i++){
    const z=i/128,a=phase+z*Math.PI*2*turns;
    if((Math.sin(a)>0)!==front){flush();continue;}
    const rr=radius(z)*(1+.065*Math.sin(z*28+j*2+t*.7)),edge=Math.min(1,z*12,(1-z)*8),w=r*(.028+.038*z)*(strong?1.2:1)*edge*(.74+.26*Math.sin(z*19+j+t)**2);
    points.push({x:bend(z)+Math.cos(a)*rr,y:-z*h+Math.sin(a)*rr*.18,z,w});
   }
   flush();
  }
 }
 // Loose wisps and actual grass blades travel up with the same rotational direction.
 for(let i=0;i<(strong?34:24);i++){
  const z=(t*(.37+i%4*.045)+i*.173)%1,a=angle+i*2.39996+z*8,rr=radius(z)*(.8+.3*Math.sin(i*4.2));
  const px=bend(z)+Math.cos(a)*rr,py=-z*h+Math.sin(a)*rr*.18,alpha=Math.sin(z*Math.PI)*.72;
  ctx.save();ctx.translate(px,py);ctx.rotate(a);ctx.strokeStyle=rgba(i%3?light:mid,alpha);ctx.lineWidth=Math.max(.7,r*.011);
  if(grass&&i%3===0){ctx.strokeStyle=rgba(i%2?'112,143,61':'176,188,103',alpha);ctx.lineWidth=Math.max(1,r*.017);ctx.beginPath();ctx.moveTo(-r*.025,r*.035);ctx.quadraticCurveTo(r*.035,0,r*.05,-r*.04);ctx.stroke();}
  else{ctx.beginPath();ctx.moveTo(-r*.06,0);ctx.quadraticCurveTo(0,-r*.028,r*.05,0);ctx.stroke();}
  ctx.restore();
 }
 ctx.restore();
}
function render(ctx,layer='background',viewX=0,viewY=0,viewW=W,viewH=H){
 if(!stage||!enabled||layer!=='background')return;
 ctx.save();
 const heavy=ambient?.type==='rain'&&heavyRainTime>0;
 // Subtle overcast tint during heavy rain; never change permanent base-map artwork.
 if(heavy){const haze=ctx.createLinearGradient(0,viewY,0,viewY+viewH);haze.addColorStop(0,'rgba(18,40,62,.20)');haze.addColorStop(.65,'rgba(18,40,62,.12)');haze.addColorStop(1,'rgba(18,40,62,.05)');ctx.fillStyle=haze;ctx.fillRect(viewX,viewY,viewW,viewH);}
 ctx.globalAlpha=(ambient?.opacity||0)*(heavy?1.85:1);
 const visibleCount=ambient?.type==='rain'&&!heavy?ambient.count:particles.length;
 for(let i=0;i<visibleCount;i++){const p=particles[i];
   ctx.save();if(ambient.type==='rain'){ctx.translate(viewX+(p.x/W)*viewW,viewY+(p.y/H)*viewH);}else ctx.translate(viewX+p.x,p.y);ctx.fillStyle=p.color;ctx.strokeStyle=p.color;
   switch(ambient.type){
   case 'leaves':{
     ctx.rotate(p.rotation+Math.sin(elapsed+p.phase)*.6);const z=p.size;ctx.beginPath();ctx.moveTo(-z*1.6,0);ctx.quadraticCurveTo(0,-z*1.6,z*1.7,0);ctx.quadraticCurveTo(0,z*1.35,-z*1.6,0);ctx.fill();ctx.strokeStyle='#e4efab';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(-z,0);ctx.lineTo(z,0);ctx.stroke();break;
   }
   case 'wind':{
     // Tiny airborne meadow pollen, not tree leaves or baked wind streaks.
     ctx.globalAlpha*=.55+.45*Math.sin(elapsed*1.3+p.phase)**2;
     ctx.beginPath();ctx.ellipse(0,0,p.size*.86,p.size*.48,Math.sin(elapsed+p.phase)*.35,0,Math.PI*2);ctx.fill();break;
   }
   case 'snow':ctx.beginPath();ctx.arc(0,0,p.size*.65,0,Math.PI*2);ctx.fill();break;
   case 'embers':{
     // Irregular glow and fade keep the particles from resembling synchronized dots.
     const pulse=.68+.24*Math.sin(elapsed*(1.25+p.speed*.012)+p.phase);
     ctx.globalAlpha*=Math.max(.2,pulse);
     ctx.shadowBlur=p.size*2.5;ctx.shadowColor=p.color;
     ctx.beginPath();ctx.ellipse(0,0,p.size*.45,p.size*.7,p.rotation,0,Math.PI*2);ctx.fill();
     break;
   }
   case 'spores':ctx.shadowBlur=8;ctx.shadowColor=p.color;ctx.beginPath();ctx.arc(0,0,p.size*.6,0,Math.PI*2);ctx.fill();break;
   case 'dust':{
     if(ambient.sand_wind?.enabled){
       const sw=ambient.sand_wind,period=Math.max(3,Number(sw.gust_period_seconds)||9),pulse=Math.pow(Math.max(0,Math.sin(gustClock*Math.PI*2/period)),3);
       const flicker=.75+.25*Math.sin(elapsed*2+p.phase);
       ctx.globalAlpha*=(p.near?.58:.32)*flicker;
       // Fine grit, never broad leaf-like silhouettes.
       const grain=Math.max(.3,Math.min(.95,p.size*.52));
       ctx.beginPath();ctx.arc(0,0,grain,0,Math.PI*2);ctx.fill();
       if(pulse>.35&&p.near){ctx.lineWidth=.55;ctx.globalAlpha*=.65;ctx.beginPath();ctx.moveTo(-Math.min(3,grain*(1+pulse*2)),0);ctx.lineTo(0,0);ctx.stroke();}
     }else{ctx.globalAlpha*=.45;ctx.beginPath();ctx.ellipse(0,0,p.size*1.6,p.size*.65,0,0,Math.PI*2);ctx.fill();}break;
   }
   case 'rain':{
     const length=p.size*(heavy?9:4)*(.85+.2*Math.sin(p.phase));
     ctx.globalAlpha*=.45+.5*Math.sin(p.phase+1)**2;ctx.lineWidth=(heavy?1.15:.75)*(.8+.35*Math.sin(p.phase)**2);
     ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo((ambient.drift/Math.max(1,p.speed))*length,length);ctx.stroke();
     break;
   }
   case 'metal':{
     const glint=.55+.45*Math.sin(elapsed*2.3+p.phase)**6;
     ctx.globalAlpha*=glint;ctx.beginPath();ctx.arc(0,0,Math.min(1,p.size*.45),0,Math.PI*2);ctx.fill();
     if(glint>.94){ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(-2,0);ctx.lineTo(2,0);ctx.moveTo(0,-2);ctx.lineTo(0,2);ctx.stroke();}break;
   }
   }
   ctx.restore();
 }

 if(ambient?.type==='rain'&&ambient.ground_splashes){
   // Tiny water ripples on the battle floor; deterministic across frames.
   ctx.strokeStyle='#d7f7ff';ctx.lineWidth=1;
   for(let i=0;i<(heavy?42:12);i++){
     const p=particles[i*3%particles.length];
     const phase=(elapsed*(heavy?2.7:1.8)+p.phase)%1;
     const x=viewX+(((p.x+i*113)%W+W)%W)/W*viewW,y=327+(i*37)%108;
     ctx.globalAlpha=(heavy?.38:.15)*(1-phase);
     ctx.beginPath();ctx.ellipse(x,y,(3+8*phase),1+2*phase,0,0,Math.PI*2);ctx.stroke();
     if(heavy&&phase<.35){ctx.globalAlpha=.36*(1-phase/.35);ctx.beginPath();ctx.moveTo(x-3,y-4);ctx.lineTo(x,y);ctx.lineTo(x+4,y-6);ctx.stroke();}
   }
 }
 // Low, translucent sand wisps stay behind all battle sprites.
 if(ambient?.type==='dust'&&ambient.sand_wind?.enabled){
   const sw=ambient.sand_wind,period=Math.max(3,Number(sw.gust_period_seconds)||9),pulse=Math.pow(Math.max(0,Math.sin(gustClock*Math.PI*2/period)),3);
   for(let i=0;i<5;i++){
     const x=viewX+((elapsed*(32+i*4)+i*223)%(W+240))-120,y=315+i*29+Math.sin(elapsed*.7+i)*5;
     const rx=70+i*9+35*pulse;
     ctx.save();ctx.translate(x,y);ctx.scale(1,.11);const haze=ctx.createRadialGradient(0,0,0,0,0,rx);haze.addColorStop(0,'rgba(235,188,121,.32)');haze.addColorStop(.5,'rgba(224,174,106,.14)');haze.addColorStop(1,'rgba(224,174,106,0)');ctx.globalAlpha=.18+.35*pulse;ctx.fillStyle=haze;ctx.fillRect(-rx,-rx,rx*2,rx*2);ctx.restore();
   }
 }
 // Small ambient dust devils: loose spiralling grit, no solid funnel or combat effect.
 if(ambient?.type==='dust'&&ambient.sand_devils?.enabled){
   const sd=ambient.sand_devils,sw=ambient.sand_wind||{},period=Math.max(3,Number(sw.gust_period_seconds)||9),pulse=Math.pow(Math.max(0,Math.sin(gustClock*Math.PI*2/period)),3);
   const count=Math.max(0,Math.min(3,Math.round(Number(sd.count)||2))),maxCount=Math.min(3,Math.max(count,Math.round(Number(sd.max_count)||count)));
   const r=Math.max(5,Math.min(16,Number(sd.radius)||12)),height=Math.max(15,Math.min(45,Number(sd.height)||34)),speed=Math.max(1,Math.min(30,Number(sd.speed)||10)),opacity=Math.max(0,Math.min(.5,Number(sd.opacity)||.28));
   for(let i=0;i<maxCount;i++){
     const cycle=(elapsed/(12+i*2)+i*.37)%1,fade=Math.min(1,cycle*7,(1-cycle)*7)*(i<count?1:pulse*pulse);
     const x=viewX+220+((elapsed*speed*(1+i*.16)+i*193)%520),y=365+i*24+Math.sin(elapsed*.45+i*2)*8;
     ctx.save();ctx.translate(x,y);
     const dust=ctx.createRadialGradient(0,0,0,0,0,r*1.5);dust.addColorStop(0,'rgba(213,164,98,.38)');dust.addColorStop(1,'rgba(213,164,98,0)');ctx.save();ctx.scale(1,.23);ctx.globalAlpha=fade*opacity;ctx.fillStyle=dust;ctx.fillRect(-r*1.5,-r*1.5,r*3,r*3);ctx.restore();
     for(let n=0;n<48;n++){
       const z=(elapsed*(.65+(n%4)*.09)+n*.137+i*.31)%1;
       const a=elapsed*(8+(n%3)*.7)+n*2.399963+i*2;
       const width=r*(.26+.68*Math.sin(z*Math.PI*.83)),lean=z*5+Math.sin(elapsed*1.4+z*4+i)*z*3;
       const px=Math.cos(a)*width+lean,py=-z*height+Math.sin(a)*width*.18;
       ctx.globalAlpha=opacity*fade*Math.sin(z*Math.PI)*(.55+.45*(1+Math.sin(a))/2);
       ctx.fillStyle=n%3===0?'#a76e42':n%3===1?'#f1d1a0':'#d9b17a';ctx.beginPath();ctx.arc(px,py,.4+(n%4)*.15,0,Math.PI*2);ctx.fill();
     }
     ctx.restore();
   }
 }
 if(hazardsEnabled&&hazard?.type==='tornado')for(const zone of hazardZones){
   const warning=zone.warning>0,wt=Math.max(.3,Number(hazard.warning_seconds)||1),dur=Math.max(.5,Number(hazard.active_seconds)||3);
   const progress=warning?Math.max(0,Math.min(1,1-zone.warning/wt)):Math.max(0,Math.min(1,(dur-zone.remaining)/.45));
   const smooth=progress*progress*(3-2*progress),grow=warning?.18+.42*smooth:.60+.40*smooth;
   renderTornado(ctx,zone.x,zone.y,zone.radius*grow,160*grow,elapsed,{fade:warning?.35+.5*smooth:Math.min(1,zone.remaining/.35),seed:zone.phase||0,spin:hazard.swirl_visual?.spin||3.2,grass:true});
 }
 // Metal trap: floor warning, solid faceted steel cones, then retraction.
 if(hazardsEnabled&&hazard?.type==='piercing_spikes')for(const zone of hazardZones){
   const warning=zone.warning>0,wt=Math.max(.3,Number(hazard.warning_seconds)||1),dur=Math.max(.5,Number(hazard.active_seconds)||1.2);
   const age=warning?wt-zone.warning:dur-zone.remaining,p=Math.max(0,Math.min(1,age/(warning?wt:dur))),r=zone.radius;
   const rise=warning?.04+.07*p:Math.min(1,age/.12,zone.remaining/.32);
   ctx.save();ctx.translate(zone.x,zone.y);ctx.save();ctx.scale(1,.48);
   const glow=ctx.createRadialGradient(0,0,0,0,0,r);glow.addColorStop(0,'rgba(214,159,67,.37)');glow.addColorStop(.65,'rgba(161,114,49,.23)');glow.addColorStop(1,'rgba(161,114,49,0)');ctx.globalAlpha=warning?.65+.35*Math.sin(p*9)**2:.7*(1-p);ctx.fillStyle=glow;ctx.fillRect(-r,-r,2*r,2*r);
   for(let row=-2;row<=2;row++){const yy=row*r*.34,span=Math.sqrt(Math.max(0,r*r-yy*yy))*.9;ctx.strokeStyle='#36404a';ctx.lineWidth=5*(hazard.visual_thickness||1);ctx.beginPath();ctx.moveTo(-span,yy);ctx.lineTo(span,yy);ctx.stroke();ctx.strokeStyle=warning?'#ffd48a':'#bd8950';ctx.lineWidth=1.6*(hazard.visual_thickness||1);ctx.setLineDash([12,5]);ctx.stroke();ctx.setLineDash([]);}ctx.restore();
   for(let row=0;row<3;row++)for(let col=0;col<6;col++){
     const i=row*6+col,x=(col-2.5)*r*.28+Math.sin(i*2+zone.phase)*4,y=(row-1)*r*.28;
     const w=(6+i%3*1.5)*(hazard.visual_thickness||1),height=(25+i%4*8)*rise;
     ctx.globalAlpha=warning?.75:Math.min(1,zone.remaining/.18);ctx.fillStyle='#303844';ctx.beginPath();ctx.ellipse(x,y,w*1.2,w*.42,0,0,Math.PI*2);ctx.fill();
     const steel=ctx.createLinearGradient(x-w,y,x+w,y);steel.addColorStop(0,'#48515f');steel.addColorStop(.46,'#c8d3db');steel.addColorStop(.5,'#f3f8fc');steel.addColorStop(.72,'#8797a7');steel.addColorStop(1,'#414a56');
     ctx.fillStyle=steel;ctx.strokeStyle='#414a56';ctx.lineWidth=.85*(hazard.visual_thickness||1);ctx.beginPath();ctx.moveTo(x-w,y);ctx.lineTo(x,y-height);ctx.lineTo(x+w,y);ctx.quadraticCurveTo(x,y+w*.7,x-w,y);ctx.closePath();ctx.fill();ctx.stroke();
     if(!warning){ctx.globalAlpha=Math.max(0,1-age/.45);ctx.fillStyle='#ffe0a4';for(let n=0;n<3;n++){const a=i*2.4+n*2,dist=age*48;ctx.beginPath();ctx.arc(x+Math.cos(a)*dist,y-4-age*24+Math.sin(a)*dist*.4,.8,0,Math.PI*2);ctx.fill();}}
   }ctx.restore();
 }
 // Earth tremor: cracked ground telegraph, one expanding impact, then falling debris.
 if(hazardsEnabled&&hazard?.type==='earth_tremor')for(const zone of hazardZones){
   const warning=zone.warning>0,wt=Math.max(.3,Number(hazard.warning_seconds)||1),dur=Math.max(.5,Number(hazard.active_seconds)||1);
   const p=warning?Math.max(0,1-zone.warning/wt):Math.min(1,1-zone.remaining/dur),r=zone.radius;
   ctx.save();ctx.translate(zone.x,zone.y);
   if(warning){
     // Dry soil trembles and fractures locally before the impact; no glowing target.
     ctx.save();ctx.scale(1,.48);
     const soil=ctx.createRadialGradient(0,0,0,0,0,r);soil.addColorStop(0,'rgba(112,73,44,.28)');soil.addColorStop(.7,'rgba(146,105,69,.13)');soil.addColorStop(1,'rgba(146,105,69,0)');
     ctx.globalAlpha=.4+.6*p;ctx.fillStyle=soil;ctx.fillRect(-r,-r,2*r,2*r);
     for(let i=0;i<13;i++){
       const a=i*2.399963+zone.phase,d=r*Math.sqrt((i+.5)/13)*.73,x=Math.cos(a)*d,y=Math.sin(a)*d,len=r*(.12+.08*(i%3))*Math.min(1,.2+p);
       ctx.beginPath();ctx.moveTo(x-Math.cos(a)*len,y-Math.sin(a)*len);ctx.lineTo(x,y);ctx.lineTo(x+Math.cos(a+.65)*len,y+Math.sin(a+.65)*len);
       ctx.globalAlpha=.35+.5*p;ctx.strokeStyle='#68442e';ctx.lineWidth=2.5*(hazard.visual_thickness||1);ctx.stroke();ctx.strokeStyle='#b38b60';ctx.lineWidth=.75*(hazard.visual_thickness||1);ctx.stroke();
     }
     ctx.restore();
     for(let i=0;i<18;i++){
       const a=i*2.399963+zone.phase,d=r*Math.sqrt((i+.5)/18)*.88,x=Math.cos(a)*d,y=Math.sin(a)*d*.44;
       const shake=Math.sin(elapsed*29+i*3)*p*1.5,lift=Math.abs(Math.sin(elapsed*24+i))*p*4;
       ctx.globalAlpha=.48+.42*p;ctx.fillStyle=i%2?'#9d7350':'#c39e75';ctx.strokeStyle='#77543a';ctx.lineWidth=.8*(hazard.visual_thickness||1);
       ctx.beginPath();ctx.moveTo(x+shake-3,y-lift+1);ctx.lineTo(x+shake-1,y-lift-3);ctx.lineTo(x+shake+4,y-lift-1);ctx.lineTo(x+shake+3,y-lift+2);ctx.closePath();ctx.fill();ctx.stroke();
       const q=(elapsed*1.4+i*.173)%1,rx=5+q*11,ry=2+q*5;
       ctx.save();ctx.translate(x+q*8,y-q*(6+8*p));ctx.scale(rx,ry);const dust=ctx.createRadialGradient(0,0,0,0,0,1);dust.addColorStop(0,'rgba(194,159,119,.48)');dust.addColorStop(1,'rgba(194,159,119,0)');ctx.globalAlpha=Math.sin(q*Math.PI)*p*.65;ctx.fillStyle=dust;ctx.fillRect(-1,-1,2,2);ctx.restore();
     }
     ctx.restore();continue;
   }
   ctx.save();ctx.scale(1,.48);
   const g=ctx.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'rgba(238,187,102,.45)');g.addColorStop(1,'rgba(156,96,44,0)');ctx.fillStyle=g;ctx.globalAlpha=warning?.5+p*.5:1-p;ctx.fillRect(-r,-r,2*r,2*r);
   // Broken sandstone plates and fissures communicate the affected ground without a target ring.
   for(let k=0;k<18;k++){const a=k*2.399963+zone.phase,dist=r*Math.sqrt((k+.5)/18)*.87,xx=Math.cos(a)*dist,yy=Math.sin(a)*dist;
     ctx.globalAlpha=(warning?.65:.8*(1-p));ctx.fillStyle=k%2?'#966342':'#c49363';ctx.beginPath();ctx.moveTo(xx-8,yy+3);ctx.lineTo(xx-4,yy-5);ctx.lineTo(xx+7,yy-3);ctx.lineTo(xx+10,yy+5);ctx.closePath();ctx.fill();}
   ctx.globalAlpha=warning?1:Math.max(.15,1-p);
   for(let i=0;i<8;i++){const a=i*Math.PI/4+zone.phase,rr=r*(.65+.2*Math.sin(i*3));ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a+.2)*rr*.36,Math.sin(a+.2)*rr*.36);ctx.lineTo(Math.cos(a-.12)*rr*.7,Math.sin(a-.12)*rr*.7);ctx.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);ctx.strokeStyle='#643b25';ctx.lineWidth=3*(hazard.visual_thickness||1);ctx.stroke();ctx.strokeStyle='#d79d62';ctx.lineWidth=1*(hazard.visual_thickness||1);ctx.stroke();}ctx.restore();
   for(let i=0;i<16;i++){const a=i*2.399963+zone.phase,dist=r*(warning?.3+.5*(i%5)/5:.15+.75*p),x=Math.cos(a)*dist,y=Math.sin(a)*dist*.48;
     const lift=warning?Math.abs(Math.sin(elapsed*28+i))*3:Math.sin(Math.PI*p)*(16+i%5*6);
     ctx.globalAlpha=warning?.8:1-p;ctx.save();ctx.translate(x,y-lift);ctx.rotate(a+p*5);ctx.fillStyle=i%2?'#bc8250':'#e3b17d';ctx.strokeStyle='#71492e';ctx.lineWidth=1*(hazard.visual_thickness||1);ctx.beginPath();ctx.moveTo(-4,2);ctx.lineTo(-2,-4);ctx.lineTo(4,-2);ctx.lineTo(5,3);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
     if(!warning){ctx.globalAlpha=(1-p)*.25;ctx.fillStyle='#e6bd83';ctx.beginPath();ctx.ellipse(x,y,8+p*11,4+p*5,0,0,Math.PI*2);ctx.fill();}
   }ctx.restore();
 }
 // Nature warning and eruption: bounded ground growth, never an obstacle.
 if(hazardsEnabled&&hazard?.type==='entangling_roots')for(const zone of hazardZones){
   const warning=zone.warning>0, wt=Math.max(.3,Number(hazard.warning_seconds)||1), duration=Math.max(.5,Number(hazard.active_seconds)||3);
   const age=warning?wt-zone.warning:duration-zone.remaining;
   const grow=warning?.12+.2*Math.max(0,age/wt):Math.min(1,.2+age*4);
   const fade=warning?1:Math.min(1,zone.remaining/.45);
   ctx.save();ctx.translate(zone.x,zone.y);
   const r=zone.radius;ctx.save();ctx.scale(1,.48);
   const glow=ctx.createRadialGradient(0,0,2,0,0,r);glow.addColorStop(0,'rgba(155,211,65,.38)');glow.addColorStop(1,'rgba(92,132,37,0)');ctx.fillStyle=glow;ctx.globalAlpha=fade;ctx.fillRect(-r,-r,2*r,2*r);
   for(let i=0;i<14;i++){const a=i*2.399963+zone.phase,rr=r*(.6+.28*Math.sin(i*3)**2);ctx.globalAlpha=(warning?.75:.9)*fade;ctx.strokeStyle='#3e4926';ctx.lineWidth=5*(hazard.visual_thickness||1);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.08,Math.sin(a)*r*.08);ctx.quadraticCurveTo(Math.cos(a+.36)*rr*.62,Math.sin(a+.36)*rr*.62,Math.cos(a)*rr,Math.sin(a)*rr);ctx.stroke();ctx.strokeStyle='#8da94c';ctx.lineWidth=2*(hazard.visual_thickness||1);ctx.stroke();}ctx.restore();
   for(let i=0;i<20;i++){
     const a=i*2.399963+zone.phase,d=r*Math.sqrt((i+.5)/20)*.91,x=Math.cos(a)*d,y=Math.sin(a)*d*.45;
     const height=(12+i%4*5)*grow, sway=Math.sin(elapsed*3+i)*4;
     ctx.globalAlpha=fade;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x-8,y+3);ctx.quadraticCurveTo(x+8,y-3,x,y-height*.55);ctx.quadraticCurveTo(x-8,y-height,x+sway,y-height);ctx.strokeStyle='#354824';ctx.lineWidth=(warning?3:6)*(hazard.visual_thickness||1);ctx.stroke();ctx.strokeStyle='#8db64b';ctx.lineWidth=(warning?1.5:3)*(hazard.visual_thickness||1);ctx.stroke();
     ctx.fillStyle='#b5db65';ctx.save();ctx.translate(x+sway,y-height);ctx.rotate(a);ctx.beginPath();ctx.ellipse(3,0,5*grow+1,2.6*grow+1,0,0,Math.PI*2);ctx.fill();ctx.restore();
     const p=(elapsed*1.4+i*.17)%1;ctx.globalAlpha=fade*(1-p)*.7;ctx.fillStyle=warning?'#d6e6a1':'#a48350';ctx.beginPath();ctx.arc(x+sway*p,y-p*17,1.5,0,Math.PI*2);ctx.fill();
   }ctx.restore();
 }
 // Volcanic hazard: localized heating, glowing fissures and soft rising fire.
 if(hazardsEnabled&&hazard?.type==='burning_areas')for(const zone of hazardZones){
   const warning=zone.warning>0,wt=Math.max(.3,Number(hazard.warning_seconds)||1),dur=Math.max(.5,Number(hazard.active_seconds)||4);
   const age=warning?wt-zone.warning:dur-zone.remaining,r=zone.radius;
   const warm=warning?Math.max(0,Math.min(1,age/wt)):1;
   const fade=warning?1:Math.min(1,zone.remaining/.65);
   const fire=warning?0:Math.min(1,age/.32)*fade;
   ctx.save();ctx.translate(zone.x,zone.y);
   // A diffuse red-orange patch leaves the painted rock texture visible.
   ctx.save();ctx.scale(1,.48);
   const heat=ctx.createRadialGradient(0,0,r*.08,0,0,r);
   heat.addColorStop(0,'rgba(219,64,9,.48)');heat.addColorStop(.55,'rgba(194,45,7,.28)');heat.addColorStop(1,'rgba(194,45,7,0)');
   ctx.globalAlpha=(.24+.56*warm)*fade;ctx.fillStyle=heat;ctx.fillRect(-r,-r,2*r,2*r);
   // Scattered short, irregular fissures rather than a symmetrical warning symbol.
   for(let i=0;i<14;i++){
     const a=i*2.399963+zone.phase,d=r*Math.sqrt((i+.5)/14)*.77;
     const x=Math.cos(a)*d,y=Math.sin(a)*d,angle=a+Math.sin(i*4.1)*1.7,len=r*(.12+.055*(i%4));
     ctx.beginPath();ctx.moveTo(x-Math.cos(angle)*len*.5,y-Math.sin(angle)*len*.5);
     ctx.lineTo(x-Math.sin(angle)*len*.18,y+Math.cos(angle)*len*.18);
     ctx.lineTo(x+Math.cos(angle+.3)*len*.5,y+Math.sin(angle+.3)*len*.5);
     ctx.globalAlpha=(.22+.55*warm)*fade;ctx.strokeStyle='#702b20';ctx.lineWidth=4*(hazard.visual_thickness||1);ctx.lineCap='round';ctx.stroke();
     ctx.globalAlpha=(.18+.64*warm)*fade*(.78+.22*Math.sin(elapsed*4+i));
     ctx.strokeStyle='#ff6218';ctx.lineWidth=2.2*(hazard.visual_thickness||1);ctx.stroke();
     ctx.strokeStyle='#ffbe54';ctx.lineWidth=.7*(hazard.visual_thickness||1);ctx.stroke();
   }
   ctx.restore();
   // Soft overlapping hot gas particles: no hard-edged flame silhouettes.
   // Each plume rises and disperses independently, with a warm bright core.
   if(!warning){
     for(let i=0;i<72;i++){
       const emitter=i%24,a=emitter*2.399963+zone.phase,d=r*Math.sqrt((emitter+.5)/24)*.84;
       const life=(elapsed*(.85+(emitter%5)*.11)+Math.floor(i/24)/3+emitter*.173)%1;
       const x=Math.cos(a)*d+Math.sin(life*5+emitter*2.1)*life*9;
       const y=Math.sin(a)*d*.43-life*(25+emitter%5*7)*fire;
       const rx=(5+emitter%4*1.3)*(1+.5*life)*(hazard.visual_thickness||1),ry=rx*(1.15+.8*(1-life));
       const alpha=Math.sin(Math.PI*life)*fire*.76;
       ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
       const g=ctx.createRadialGradient(0,.14,0,0,0,1);
       g.addColorStop(0,'rgba(255,224,132,'+alpha+')');
       g.addColorStop(.34,'rgba(255,154,38,'+(alpha*.82)+')');
       g.addColorStop(.68,'rgba(238,68,12,'+(alpha*.46)+')');
       g.addColorStop(1,'rgba(192,42,8,0)');
       ctx.globalAlpha=1;ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
     }
   }
   // Sparse sparks signal heating even before ignition; more escape during burning.
   for(let i=0;i<(warning?12:28);i++){
     const a=i*2.399963+zone.phase,d=r*Math.sqrt((i+.5)/(warning?12:28))*.83;
     const p=(elapsed*(.58+(i%5)*.11)+i*.137+zone.phase*.1)%1;
     const lift=(warning?7+warm*9:32+(i%6)*6)*p;
     const x=Math.cos(a)*d+Math.sin(p*4+i)*p*9,y=Math.sin(a)*d*.44-lift;
     ctx.globalAlpha=Math.sin(p*Math.PI)*(warning?warm*.65:fire*.85);
     ctx.fillStyle=i%3===0?'#ffe1a0':'#ff9e32';ctx.shadowColor='#ff6819';ctx.shadowBlur=3;
     ctx.beginPath();ctx.ellipse(x,y,.65+i%3*.35,1+i%3*.55,-.16,0,Math.PI*2);ctx.fill();
   }
   ctx.restore();
 }

 ctx.restore();
}
function renderStatus(ctx,u){
 const s=u?.environmentStatus;
 if(!s)return;
 if(s.wetTime>0){ctx.save();ctx.fillStyle='#65c9ff';for(let i=0;i<5;i++){const p=(elapsed*.8+i*.21)%1;ctx.globalAlpha=Math.sin(Math.PI*p)*.85;ctx.beginPath();ctx.ellipse(u.x+Math.sin(i*2.4)*17,u.y-50+p*35,1.5,3,0,0,Math.PI*2);ctx.fill();}ctx.restore();}
 if(hasCurse(u)){ctx.save();ctx.fillStyle='#4c4557';for(let i=0;i<6;i++){const p=(elapsed*.65+i*.16)%1;ctx.globalAlpha=Math.sin(Math.PI*p)*.65;ctx.beginPath();ctx.arc(u.x+Math.sin(i*2.4+p)*19,u.y-17-p*48,1.7+p,0,Math.PI*2);ctx.fill();}ctx.restore();}
 if(s.seedTime>0){const q=1-s.seedTime/Math.max(.01,s.seedDuration),x=u.x+12,y=u.y-37;ctx.save();ctx.strokeStyle='#9bd570';ctx.fillStyle='#a8dc78';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-3-q*9);ctx.stroke();ctx.beginPath();ctx.ellipse(x-2,y-3-q*9,2+q*2,1.7,-.5,0,Math.PI*2);ctx.ellipse(x+2,y-3-q*9,2+q*2,1.7,.5,0,Math.PI*2);ctx.fill();ctx.restore();}
 if(s.fireVisual>0||s.combatBurnTime>0){
   // Body-bound burn particles use the same unit transform as other status effects.
   // The visual persists after leaving the hot ground, without adding damage.
   const time=Math.max(s.fireVisual||0,s.combatBurnTime||0),strength=Math.min(1,time/1.3)*(.72+.28*Math.min(1,time/8));
   const seed=(u.uid||0)*.791;
   ctx.save();
   for(let i=0;i<24;i++){
     const emitter=i%12,angle=emitter*2.399963+seed;
     const px=Math.cos(angle)*(18+emitter%3*6),py=-18-(emitter%5)*10;
     const p=(elapsed*(.9+(emitter%4)*.14)+i*.173+seed)%1;
     const x=u.x+px+Math.sin(p*6+angle)*6*p,y=u.y+py-p*(19+emitter%4*6);
     const rx=(5+emitter%3*1.5)*(1+p*.4),ry=rx*(1.5+.5*(1-p));
     const alpha=Math.sin(Math.PI*p)*strength*.72;
     ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
     const g=ctx.createRadialGradient(0,.15,0,0,0,1);
     g.addColorStop(0,'rgba(255,226,137,'+alpha+')');g.addColorStop(.35,'rgba(255,145,35,'+(alpha*.85)+')');g.addColorStop(.7,'rgba(235,55,12,'+(alpha*.48)+')');g.addColorStop(1,'rgba(190,35,6,0)');
     ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
   }
   for(let i=0;i<12;i++){
     const a=i*2.399963+seed,p=(elapsed*(.55+i%4*.12)+i*.139+seed)%1;
     const x=u.x+Math.cos(a)*25+Math.sin(p*5+a)*p*9,y=u.y-22-(i%4)*11-p*48;
     ctx.globalAlpha=Math.sin(Math.PI*p)*strength*.9;ctx.fillStyle=i%3?'#ff9c35':'#ffe4a0';ctx.shadowColor='#ff671c';ctx.shadowBlur=3;
     ctx.beginPath();ctx.ellipse(x,y,.8+i%3*.25,1.3+i%3*.35,-.2,0,Math.PI*2);ctx.fill();
   }
   ctx.restore();
 }
 if(s.shatterTime>0){
   const p=1-s.shatterTime/.38;ctx.save();ctx.globalAlpha=1-p;ctx.fillStyle='#b6efff';ctx.strokeStyle='#f4ffff';ctx.lineWidth=1;
   for(let i=0;i<10;i++){const a=i*2.399963, x=u.x+Math.cos(a)*(20+p*32),y=u.y-35+Math.sin(a)*(22+p*28)+p*p*22;
     ctx.save();ctx.translate(x,y);ctx.rotate(a+p*3);ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(4,2);ctx.lineTo(-3,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
   ctx.restore();
 }
 if(s.bleedTime>0||s.combatBleedTime>0){
   ctx.save();ctx.translate(u.x,u.y);
   for(let i=0;i<8;i++){const p=(elapsed*1.25+i*.137)%1,x=Math.sin(i*2.4)*26,y=-48+p*52;ctx.globalAlpha=(1-p)*.95;ctx.fillStyle='#e34850';ctx.beginPath();ctx.moveTo(x,y-5);ctx.quadraticCurveTo(x-5,y+2,x,y+4);ctx.quadraticCurveTo(x+5,y+2,x,y-5);ctx.fill();ctx.strokeStyle='#681e2d';ctx.lineWidth=.7;ctx.stroke();}
   ctx.restore();
 }
 if(s.paralysisTime>0){
   ctx.save();ctx.translate(u.x,u.y);ctx.strokeStyle='#be9dff';ctx.shadowColor='#9065ff';ctx.shadowBlur=6;ctx.lineWidth=1.8;
   for(let i=0;i<3;i++){const p=(elapsed*5+i*.33)%1,xx=Math.sin(i*2.4+elapsed*9)*23,yy=-26-p*39;ctx.globalAlpha=Math.min(1,s.paralysisTime*8)*(1-p*.45);ctx.beginPath();ctx.moveTo(xx-5,yy-8);ctx.lineTo(xx+2,yy-3);ctx.lineTo(xx-2,yy+1);ctx.lineTo(xx+6,yy+8);ctx.stroke();}ctx.restore();
 }
 if(s.staggerTime>0||s.dizzyTime>0){
   ctx.save();const f=Math.min(1,Math.max(s.staggerTime||0,s.dizzyTime||0)/.18),size=128*(u.visualScale||.7),cy=u.y-size*.74;
   ctx.globalAlpha=f;
   for(let i=0;i<3;i++){
     const t=elapsed*3+i*2.1,xx=u.x+(i-1)*size*.17+Math.sin(t)*3,yy=cy-5+Math.cos(t)*4,r=(i===1?5:3.5)*Math.max(.8,(u.visualScale||.7));
     ctx.save();ctx.translate(xx,yy);ctx.rotate(Math.sin(t)*.28);ctx.fillStyle='#ffe5a0';ctx.shadowColor='#e4b45f';ctx.shadowBlur=3;
     ctx.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4-Math.PI/2,rr=j%2?r*.28:r;const px=Math.cos(a)*rr,py=Math.sin(a)*rr;if(j===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.closePath();ctx.fill();ctx.restore();
   }
   ctx.restore();
 }
 if(s.rootTime>0||s.rootRelease>0){
   const release=s.rootTime<=0, p=release?1-s.rootRelease/.35:0;
   ctx.save();ctx.globalAlpha=1-p;ctx.translate(u.x,u.y);
   if(!release){
     for(let i=0;i<5;i++){const x=(i-2)*10,h=12+(i%3)*5,sw=Math.sin(elapsed*3+i)*2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x-9,4);ctx.quadraticCurveTo(x+10,-2,x-4,-h*.6);ctx.quadraticCurveTo(x-8,-h,x+sw,-h);ctx.strokeStyle='#354824';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#9aca54';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#c2e37a';ctx.beginPath();ctx.ellipse(x+sw+3,-h,5,2.5,-.5,0,Math.PI*2);ctx.fill();}
   }else for(let i=0;i<8;i++){const a=i*2.4;ctx.fillStyle=i%2?'#b9df68':'#789e42';ctx.beginPath();ctx.ellipse(Math.cos(a)*(12+p*25),-10+Math.sin(a)*p*20+p*9,4,2,a+p*3,0,Math.PI*2);ctx.fill();}
   ctx.restore();
 }
 if(!(s.slowTime>0)&&!(s.freezeTime>0)&&!(s.combatSlowPct>0))return;
 const freeze=s.freezeTime>0,slow=s.slowTime>0||s.combatSlowPct>0;
 if(s.source==='rain'&&slow&&!freeze&&!(s.combatSlowPct>0)){
   // Heavy Rain debuff: wet ground ripples around feet, not frost or current lines.
   ctx.save();ctx.strokeStyle='#9beff6';ctx.lineWidth=2;ctx.lineCap='round';
   for(let i=0;i<3;i++){
     const phase=(elapsed*1.3+i/3)%1;
     ctx.globalAlpha=.5*(1-phase);
     ctx.beginPath();ctx.ellipse(u.x,u.y+3,(9+phase*23),(2+phase*4),0,0,Math.PI*2);ctx.stroke();
   }
   for(let i=0;i<7;i++){
     const p=(elapsed*1.8+i*.143)%1,x=u.x+Math.sin(i*2.4)*23,y=u.y-25+p*29;
     ctx.globalAlpha=.72*Math.sin(p*Math.PI);ctx.fillStyle='#8edfff';ctx.beginPath();ctx.ellipse(x,y,1.6,3.6,-.28,0,Math.PI*2);ctx.fill();
     if(p>.78){ctx.strokeStyle='#e7fbff';ctx.beginPath();ctx.moveTo(x-4,y-3);ctx.lineTo(x,y);ctx.lineTo(x+4,y-4);ctx.stroke();}
   }
   ctx.restore();return;
 }
 // Recognizable ice crystals rather than a blue status/debug circle.
 const x=u.x,y=u.y-45, age=elapsed+(u.uid||0)*.33;
 ctx.save();
 ctx.save();ctx.translate(u.x,u.y-3);ctx.scale(1,.35);
 const mist=ctx.createRadialGradient(0,0,2,0,0,34);
 mist.addColorStop(0,'rgba(174,235,255,.37)');mist.addColorStop(1,'rgba(174,235,255,0)');ctx.fillStyle=mist;ctx.fillRect(-35,-35,70,70);ctx.restore();
 if(freeze){
   // Angular translucent crystalline casing: distinct from monster shields.
   ctx.globalAlpha=.44;
   const ice=ctx.createLinearGradient(x-34,y-42,x+30,y+32);ice.addColorStop(0,'#e4fdff');ice.addColorStop(.45,'#89dff8');ice.addColorStop(1,'#347fb6');
   ctx.fillStyle=ice;ctx.strokeStyle='#e0fbff';ctx.lineWidth=2.4;
   ctx.beginPath();ctx.moveTo(x-27,y-36);ctx.lineTo(x-6,y-53);ctx.lineTo(x+23,y-42);
   ctx.lineTo(x+36,y-11);ctx.lineTo(x+25,y+31);ctx.lineTo(x+3,y+44);
   ctx.lineTo(x-29,y+26);ctx.lineTo(x-35,y-10);ctx.closePath();ctx.fill();ctx.stroke();
   ctx.globalAlpha=.52;ctx.strokeStyle='#f3feff';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.moveTo(x-6,y-53);ctx.lineTo(x+3,y+44);ctx.moveTo(x-35,y-10);
   ctx.lineTo(x+25,y+31);ctx.moveTo(x+23,y-42);ctx.lineTo(x-29,y+26);ctx.stroke();
   ctx.globalAlpha=.8;ctx.beginPath();ctx.moveTo(x-6,y-53);ctx.lineTo(x+2,y-25);ctx.lineTo(x-9,y-10);ctx.lineTo(x+7,y+7);ctx.lineTo(x+3,y+44);ctx.stroke();
 }
 if(slow||freeze){
   // A handful of tiny diamond-shaped ice chips orbit around the lower body.
   const count=freeze?8:5;
   for(let i=0;i<count;i++){
     const t=i/count*Math.PI*2+age*(i%2?-.46:.42);
     const rx=freeze?35:30,ry=freeze?36:22;
     const px=x+Math.cos(t)*rx,py=y+9+Math.sin(t)*ry;
     const chip=freeze?4.8:3.3;
     ctx.globalAlpha=freeze?.9:.63;
     ctx.fillStyle=i%2?'#dffaff':'#76d1f1';
     ctx.beginPath();ctx.moveTo(px,py-chip*1.5);ctx.lineTo(px+chip*.7,py);
     ctx.lineTo(px,py+chip*1.5);ctx.lineTo(px-chip*.7,py);ctx.closePath();ctx.fill();
   }

 }
 ctx.restore();
}
// Draw status badges separately from body effects so HP bars remain legible.
function renderIndicators(ctx,u,barY){
 const s=u?.environmentStatus;if(!s||!s.feedback)return;
 const active={airborne:s.airborneTime>0,dizzy:s.dizzyTime>0,burning:s.fireVisual>0||s.combatBurnTime>0,bleeding:s.bleedTime>0||s.combatBleedTime>0,paralyzed:s.paralysisTime>0,rooted:s.rootTime>0,staggered:s.staggerTime>0,frozen:s.freezeTime>0,chilled:(s.combatSlowPct>0||s.slowTime>0&&s.source==='ice')&&!(s.freezeTime>0),drenched:s.wetTime>0||s.slowTime>0&&s.source==='rain',cursed:hasCurse(u),seeded:s.seedTime>0};
 const colors={airborne:'#a9e8ce',dizzy:'#f5d27a',burning:'#ff9948',bleeding:'#fa5965',paralyzed:'#bc9dff',rooted:'#a8d86c',staggered:'#f5d27a',frozen:'#9ceaff',chilled:'#9ceaff',drenched:'#65c9ff',cursed:'#a5a2ad',seeded:'#a8dc78'};
 const iceKey=active.frozen?'frozen':active.chilled?'chilled':s.feedback.frozen>0&&s.feedback.frozen>=(s.feedback.chilled||0)?'frozen':s.feedback.chilled>0?'chilled':null;
 const keys=Object.keys(colors).filter(k=>k==='chilled'||k==='frozen'?k===iceKey:active[k]||s.feedback[k]>0);
 for(let i=0;i<keys.length;i++){
   const k=keys[i],x=u.x+(i-(keys.length-1)/2)*18,y=barY-10,c=colors[k];
   ctx.save();ctx.translate(x,y);ctx.globalAlpha=active[k]?1:.55;ctx.fillStyle='#172431';ctx.strokeStyle=c;ctx.lineWidth=1.3;ctx.beginPath();ctx.roundRect(-8,-8,16,16,4);ctx.fill();ctx.stroke();ctx.fillStyle=c;ctx.strokeStyle=c;ctx.lineWidth=1.6;ctx.lineCap='round';ctx.lineJoin='round';
   if(k==='burning'){ctx.beginPath();ctx.moveTo(0,-6);ctx.quadraticCurveTo(7,1,3,5);ctx.quadraticCurveTo(-7,7,-5,0);ctx.lineTo(-2,-3);ctx.quadraticCurveTo(-2,2,0,-6);ctx.fill();}
   else if(k==='bleeding'||k==='drenched'){ctx.beginPath();ctx.moveTo(0,-6);ctx.bezierCurveTo(-8,3,-4,6,0,6);ctx.bezierCurveTo(4,6,8,3,0,-6);ctx.fill();}
   else if(k==='paralyzed'){ctx.beginPath();ctx.moveTo(2,-7);ctx.lineTo(-4,1);ctx.lineTo(0,1);ctx.lineTo(-2,7);ctx.lineTo(5,-2);ctx.lineTo(1,-2);ctx.closePath();ctx.fill();}
   else if(k==='seeded'){ctx.beginPath();ctx.moveTo(0,6);ctx.lineTo(0,-4);ctx.lineTo(-4,-6);ctx.moveTo(0,-2);ctx.lineTo(5,-5);ctx.stroke();}
   else if(k==='cursed'){ctx.beginPath();ctx.arc(0,0,5,0,Math.PI*2);ctx.moveTo(-4,4);ctx.lineTo(4,-4);ctx.stroke();}
   else if(k==='rooted'){ctx.beginPath();ctx.moveTo(0,6);ctx.lineTo(0,-4);ctx.moveTo(0,0);ctx.lineTo(-5,-4);ctx.moveTo(0,2);ctx.lineTo(5,-2);ctx.moveTo(0,4);ctx.lineTo(-4,6);ctx.moveTo(0,4);ctx.lineTo(4,6);ctx.stroke();}
   else if(k==='airborne'||k==='dizzy'){ctx.beginPath();for(let j=0;j<28;j++){const a=j*.3,rr=j*.19;const xx=Math.cos(a)*rr,yy=Math.sin(a)*rr;if(!j)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy);}ctx.stroke();}
   else if(k==='staggered'){ctx.beginPath();ctx.moveTo(-6,3);ctx.lineTo(-4,-4);ctx.lineTo(1,-6);ctx.lineTo(6,-2);ctx.lineTo(5,4);ctx.lineTo(-2,6);ctx.closePath();ctx.fill();ctx.strokeStyle='#77543a';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(1,-5);ctx.lineTo(-1,-1);ctx.lineTo(2,1);ctx.lineTo(0,5);ctx.moveTo(-1,-1);ctx.lineTo(-4,0);ctx.stroke();}
   else if(k==='frozen'){ctx.fillStyle='#54acd0';ctx.strokeStyle='#d9faff';ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(5,-2);ctx.lineTo(4,4);ctx.lineTo(-1,6);ctx.lineTo(-5,1);ctx.lineTo(-4,-3);ctx.closePath();ctx.fill();ctx.stroke();ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(-1,6);ctx.moveTo(-4,-3);ctx.lineTo(4,4);ctx.stroke();}
   else {for(let j=0;j<3;j++){const a=j*Math.PI/3;ctx.beginPath();ctx.moveTo(-Math.cos(a)*5,-Math.sin(a)*5);ctx.lineTo(Math.cos(a)*5,Math.sin(a)*5);ctx.stroke();}}
   ctx.restore();
 }
}
function setEnabled(v){enabled=!!v}
function setHazardsEnabled(v){hazardsEnabled=!!v}

// Build a mask once from the actual artwork. Only hot, saturated orange/yellow
// pixels qualify; dark red rock and neutral scenery remain untouched.
let lavaSource=null,lavaMask=null,lavaSurface=null;
function renderLava(ctx,img,x,y,w,h){
 if(!enabled||!stage?.lava_animation?.enabled||global.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 if(lavaSource!==img){
  lavaSource=img;lavaMask=null;lavaSurface=null;
  try{
   const mask=document.createElement('canvas');mask.width=img.naturalWidth;mask.height=img.naturalHeight;
   const mc=mask.getContext('2d',{willReadFrequently:true});mc.drawImage(img,0,0);
   const data=mc.getImageData(0,0,mask.width,mask.height),p=data.data;
   for(let i=0;i<p.length;i+=4){
    const r=p[i],g=p[i+1],b=p[i+2];
    const heat=Math.min(1,Math.max(0,(r-205)/40),Math.max(0,(g-95)/65),Math.max(0,(g-b-55)/55),Math.max(0,(r-b-90)/65));
    p[i]=255;p[i+1]=255;p[i+2]=255;p[i+3]=Math.round(p[i+3]*heat);
   }
   mc.putImageData(data,0,0);
   // Restrict the cached mask to authored molten areas; never animate the sky.
   const regions=stage.lava_animation.regions;
   if(Array.isArray(regions)&&regions.length){
    mc.save();mc.globalCompositeOperation='destination-in';mc.fillStyle='#fff';mc.beginPath();
    for(const r of regions)mc.rect(r.x*mask.width,r.y*mask.height,r.width*mask.width,r.height*mask.height);
    mc.fill();mc.restore();
   }
   lavaMask=mask;lavaSurface=document.createElement('canvas');lavaSurface.width=mask.width;lavaSurface.height=mask.height;
  }catch(err){return;}
 }
 if(!lavaMask||!lavaSurface)return;
 const lc=lavaSurface.getContext('2d'),mw=lavaMask.width,mh=lavaMask.height,t=elapsed*(stage.lava_animation.speed||.65);
 lc.globalCompositeOperation='source-over';lc.clearRect(0,0,mw,mh);
 // Traveling highlights, vertically on the distant slopes and laterally
 // along the foreground cracks. All light is clipped to the source mask.
 for(const [top,bottom,vertical] of [[0,.38,true],[.38,1,false]]){
  lc.save();lc.beginPath();lc.rect(0,top*mh,mw,(bottom-top)*mh);lc.clip();
  const length=vertical?mh:mw,period=length*.17;
  for(let i=-1;i<8;i++){
   const pos=i*period+(t*length*.075)%period,half=period*.43;
   const g=vertical?lc.createLinearGradient(0,pos-half,0,pos+half):lc.createLinearGradient(pos-half,0,pos+half,0);
   g.addColorStop(0,'rgba(255,94,0,0)');g.addColorStop(.24,'rgba(185,40,0,.36)');g.addColorStop(.47,'rgba(255,178,18,.72)');g.addColorStop(.62,'rgba(255,248,162,.9)');g.addColorStop(1,'rgba(255,145,24,0)');
   lc.fillStyle=g;if(vertical)lc.fillRect(0,pos-half,mw,half*2);else lc.fillRect(pos-half,0,half*2,mh);
  }lc.restore();
 }
 lc.globalCompositeOperation='destination-in';lc.drawImage(lavaMask,0,0);lc.globalCompositeOperation='source-over';
 ctx.save();ctx.globalCompositeOperation='source-over';ctx.globalAlpha=stage.lava_animation.strength??.85;ctx.drawImage(lavaSurface,x,y,w,h);ctx.restore();
}

// Soft rising smoke at authored volcano mouths, in original map coordinates.
function renderSmoke(ctx,x,y,w,h){
 if(!enabled||!stage?.smoke_animation?.enabled)return;
 const reduced=global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 ctx.save();
 for(const [j,p] of stage.smoke_animation.plumes.entries()){
  const t=reduced?0:elapsed, density=p.density??.65;
  // Overlapping, softly billowing smoke at the vent; no opaque oval.
  // Keep the lowest puffs anchored so the small artwork marks stay obscured.
  const base=p.base;
  if(base){
   for(let i=0;i<9;i++){
    const k=i*2.399963+j,band=i%3,offset=(Math.floor(i/3)-1);
    const px=x+w*(base.x+offset*base.width*.38+Math.sin(k+t*.9)*base.width*.10);
    const py=y+h*(base.y+(band-1)*base.height*.35+Math.cos(k+t*.7)*base.height*.12);
    const rx=w*base.width*(.53+.10*Math.sin(k+t*.5)),ry=h*base.height*(.55+.12*Math.cos(k+t*.6));
    ctx.save();ctx.translate(px,py);ctx.scale(rx,ry);
    const g=ctx.createRadialGradient(-.12,-.18,0,0,0,1);
    g.addColorStop(0,'rgba(43,40,47,.88)');g.addColorStop(.34,'rgba(52,48,56,.80)');
    g.addColorStop(.66,'rgba(63,58,66,.40)');g.addColorStop(1,'rgba(76,70,79,0)');
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
   }
  }
  for(let i=0;i<15;i++){
   const q=(t*.22+i/15+j*.23)%1;
   const px=x+w*(p.x+q*.025+Math.sin(q*5+j+i+t*.6)*p.width*.13),py=y+h*(p.y-q*p.height);
   const rx=w*p.width*(.40+q*.70),ry=h*p.height*(.15+q*.24),alpha=density*Math.sin(Math.PI*q)**.8;
   ctx.save();ctx.translate(px,py);ctx.scale(rx,ry);
   const g=ctx.createRadialGradient(0,0,.08,0,0,1);
   g.addColorStop(0,'rgba(35,32,39,'+alpha+')');g.addColorStop(.48,'rgba(53,49,58,'+(alpha*.75)+')');g.addColorStop(.82,'rgba(70,65,73,'+(alpha*.32)+')');g.addColorStop(1,'rgba(70,65,73,0)');
   ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
 }
 ctx.restore();
}

// Local scenery deformation using source artwork, with fixed roots and feathered edges.
function renderVegetation(ctx,img,x,y,w,h){
 const config=stage?.vegetation_animation;
 if(!enabled||!config?.enabled||!img.naturalWidth||global.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const iw=img.naturalWidth,ih=img.naturalHeight,t=elapsed*(config.speed||1);
 ctx.save();
 for(const [i,p] of (config.regions||[]).entries()){
  const {left,top,width,height}=p;
  if(!Array.isArray(p.outline)||p.outline.length<3)continue;
  const bands=12,shift=(p.amplitude||.004)*w;
  const dx=x+left*w,dy=y+top*h,dw=width*w,dh=height*h;
  const pulse=.55*Math.sin(t*1.7+i*.65)+.3*Math.sin(t*2.6+i*.3)+.15*Math.sin(t*.75);
  ctx.save();ctx.beginPath();
  for(const [j,point] of p.outline.entries()){const px=x+point[0]*w,py=y+point[1]*h;if(j===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}
  ctx.closePath();ctx.clip();
  for(let row=0;row<bands;row++){
   const v=row/bands,sv=(1-v)**1.5*Math.min(1,v*8);
   const offset=pulse*shift*sv;
   if(Math.abs(offset)<.05)continue;
   // Keep the patch sides fixed; deform only its interior.
   for(let col=0;col<8;col++){
    const u=col/8,u2=(col+1)/8;
    const a=offset*Math.sin(Math.PI*u),b=offset*Math.sin(Math.PI*u2);
    const sx=(left+width*u)*iw,sy=(top+height*v)*ih,sw=width*iw/8,sh=height*ih/bands;
    ctx.drawImage(img,sx,sy,sw,sh,dx+dw*u+a,dy+dh*v,dw/8+b-a+.35,dh/bands+.35);
   }
  }
  ctx.restore();
 }
 ctx.restore();
}
// Water highlights and shore wash follow authored water regions in tile coordinates.
function renderWater(ctx,x,y,w,h,previewTime){
 const cfg=stage?.water_animation;
 if(!enabled||!cfg?.enabled||global.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
 const preview=Number.isFinite(previewTime),heavy=!preview&&heavyRainTime>0,boost=heavy?(cfg.heavy_multiplier||1.8):1;
 const t=(preview?previewTime:elapsed)*(cfg.speed||1),night=preview?0:(global.MonstersClashDayNight?.getState()?.nightBlend||0);
 ctx.save();
 for(const [j,r] of (cfg.regions||[]).entries()){
  ctx.save();ctx.beginPath();ctx.rect(x+r.x*w,y+r.y*h,r.width*w,r.height*h);ctx.clip();
  // Soft traveling bands suggest broad water motion without moving the cliffs.
  for(let i=0;i<5;i++){
   const q=(t*.18+i/5+j*.21)%1,py=y+h*(r.y+r.height*q),bh=h*r.height*.18;
   const g=ctx.createLinearGradient(0,py-bh,0,py+bh);
   g.addColorStop(0,'rgba(119,226,240,0)');g.addColorStop(.5,'rgba(119,226,240,'+(.12*boost*Math.sin(Math.PI*q)*(1-.4*night))+')');g.addColorStop(1,'rgba(119,226,240,0)');
   ctx.fillStyle=g;ctx.fillRect(x+r.x*w,py-bh,r.width*w,bh*2);
  }
  for(let i=0;i<(heavy?30:16);i++){
   const q=(i*.173+t*.17+j*.27)%1,v=(i*.618+j*.13)%1;
   const px=x+w*(r.x+r.width*q),py=y+h*(r.y+r.height*v);
   const len=w*(.009+.018*(.5+.5*Math.sin(i*3)))*boost;
   const alpha=.24*boost*Math.sin(Math.PI*q)*(1-.5*night);
   ctx.strokeStyle='rgba(190,245,255,'+alpha+')';ctx.lineWidth=heavy?1.7:1.1;
   ctx.beginPath();ctx.moveTo(px-len,py);ctx.bezierCurveTo(px-len*.4,py+Math.sin(t*2+i)*2*boost,px+len*.4,py-Math.cos(t*2+i)*2*boost,px+len,py);ctx.stroke();
   if(heavy){
    const f=(elapsed*2.3+i*.37+j*.19)%1;
    ctx.globalAlpha=(1-f)*.45;ctx.beginPath();ctx.ellipse(px,py,2+f*9,.7+f*2.5,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
   }
  }
  ctx.restore();
 }
 const shore=cfg.shoreline;
 if(shore?.enabled&&shore.points?.length>=2){
  const points=shore.points,period=Math.max(2,shore.period_seconds||6.2);
  const storm=preview?0:shoreStorm,clock=(preview?previewTime:shoreClock)*(cfg.speed||1);
  const depth=(shore.wash_depth||.023)*(1+((shore.storm_depth_multiplier||1.65)-1)*storm);
  const foamWidth=(shore.foam_width||.0075)*(1+.7*storm),light=1-.48*night;
  const coast=u=>{
   let j=1;while(j<points.length-1&&u>points[j][0])j++;
   const a=points[j-1],b=points[j],v=Math.max(0,Math.min(1,(u-a[0])/(b[0]-a[0])));
   return a[1]+(b[1]-a[1])*v;
  };
  // Swash follows the painted shoreline, approaching and receding at a smooth pace.
  // Cosine spatial terms keep the slope seamless at the mirrored tile edges.
  const phase=clock/period*Math.PI*2;
  const runup=u=>.5-.5*Math.cos(phase+.27*Math.cos(u*Math.PI*6)+.13*Math.cos(u*Math.PI*16));
  const front=u=>coast(u)+depth*(runup(u)-.31+.085*Math.cos(u*Math.PI*14)+.045*Math.cos(u*Math.PI*34));
  const band=(upper,lower,style)=>{
   ctx.beginPath();
   for(let k=0;k<=144;k++){const u=k/144,px=x+w*u,py=y+h*upper(u);if(k===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}
   for(let k=144;k>=0;k--){const u=k/144;ctx.lineTo(x+w*u,y+h*lower(u));}
   ctx.closePath();ctx.fillStyle=style;ctx.fill();
  };
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.lineCap='round';ctx.lineJoin='round';
  // A slowly fading stain remains on the wet sand behind a retreating wave.
  const wetEdge=u=>Math.max(coast(u)+depth*.12,front(u)+depth*(.12+.24*(1-runup(u))));
  const wetGrad=ctx.createLinearGradient(0,y+h*.419,0,y+h*(.435+depth*.83));
  wetGrad.addColorStop(0,'rgba(128,90,49,'+(.20*light)+')');
  wetGrad.addColorStop(.5,'rgba(150,112,66,'+(.17*light)+')');
  wetGrad.addColorStop(1,'rgba(150,112,66,0)');
  band(u=>coast(u)-.002,wetEdge,wetGrad);
  // Nearshore swell: broad translucent water with a second, softer breaker.
  for(let n=0;n<2;n++){
   const q=(clock/period+n*.5)%1,fade=Math.sin(Math.PI*q);
   const crest=u=>coast(u)-.043+.032*q+.003*Math.cos(u*Math.PI*10+q*3);
   const sw=ctx.createLinearGradient(0,y+h*.367,0,y+h*.424);
   sw.addColorStop(0,'rgba(86,212,218,0)');sw.addColorStop(.65,'rgba(144,244,232,'+(.18*fade*light*(1+.55*storm))+')');sw.addColorStop(1,'rgba(144,244,232,0)');
   band(u=>crest(u)-.014,crest,sw);
   for(let k=0;k<30;k++){
    const a=k/30,b=Math.min(1,a+(.42+.46*Math.sin(k*3.71+n)**2)/30),m=(a+b)/2;
    ctx.strokeStyle='rgba(218,255,246,'+(.32*fade*light*(1+.65*storm))+')';ctx.lineWidth=Math.max(.6,h*.0016*(1+storm*.6));
    ctx.beginPath();ctx.moveTo(x+w*a,y+h*crest(a));ctx.quadraticCurveTo(x+w*m,y+h*(crest(m)-.0018),x+w*b,y+h*crest(b));ctx.stroke();
   }
  }
  const washGrad=ctx.createLinearGradient(0,y+h*.382,0,y+h*(.427+depth*.85));
  washGrad.addColorStop(0,'rgba(22,178,192,0)');
  washGrad.addColorStop(.48,'rgba(61,195,201,'+(.29*light)+')');
  washGrad.addColorStop(1,'rgba(122,222,211,'+(.50*light)+')');
  band(u=>Math.min(coast(u)-.02,front(u)-.016),front,washGrad);
  // One continuous, organically uneven crest with no repeated triangular teeth.
  const foamEdge=u=>front(u)-foamWidth*(.36+.32*Math.sin(u*Math.PI*42+phase*.34)**2+.32*Math.sin(u*Math.PI*76-phase*.51)**2);
  const foamGrad=ctx.createLinearGradient(0,y+h*.399,0,y+h*(.427+depth*.85));
  foamGrad.addColorStop(0,'rgba(220,255,246,'+(.48*light)+')');
  foamGrad.addColorStop(.53,'rgba(236,255,247,'+(.69*light)+')');
  foamGrad.addColorStop(1,'rgba(250,255,246,'+(.87*light)+')');
  band(foamEdge,front,foamGrad);
  // Fine overlapping fragments break up the crest and feather into the turquoise wash.
  for(let k=0;k<38;k++){
   const a=k/38,b=Math.min(1,a+(.22+.58*Math.sin(k*2.71)**2)/38),m=(a+b)/2;
   const py=u=>foamEdge(u)-foamWidth*(.18+.28*Math.sin(k*2.17+phase*.6)**2);
   ctx.strokeStyle='rgba(243,255,247,'+(.46*light*(.45+.55*runup(m)))+')';ctx.lineWidth=Math.max(.65,h*.0018*(1+storm*.5));
   ctx.beginPath();ctx.moveTo(x+w*a,y+h*py(a));ctx.quadraticCurveTo(x+w*m,y+h*(py(m)-foamWidth*.25),x+w*b,y+h*py(b));ctx.stroke();
  }
  // Connected foam cells: irregular clusters dissolve in the backwash, not uniform circles.
  const count=Math.round((shore.foam_count||110)*(1+.55*storm));
  for(let i=0;i<count;i++){
   const group=Math.floor(i/3),member=i%3;
   const anchor=((group*.61803398875+.017+member*.0046)%1),life=(clock/period*1.25+group*.137+member*.074)%1;
   const fade=Math.sin(Math.PI*life)*(.55+.45*runup(anchor))*light;
   const u=anchor+.0018*Math.sin(phase+i*2.4)*Math.sin(Math.PI*anchor);
   const px=x+w*u,py=y+h*(front(u)-foamWidth*(.6+life*1.1+.7*Math.sin(i*3.1)**2));
   const rx=Math.max(.55,w*(.0007+.0022*Math.sin(i*1.87)**6)*(1+.35*life)*(1+.45*storm));
   const ry=Math.max(.45,h*(.001+.0017*Math.cos(i*2.71)**2)*(1+.5*storm));
   ctx.beginPath();ctx.moveTo(px-rx,py);ctx.quadraticCurveTo(px-rx*.9,py-ry,px+rx*.2,py-ry*.85);
   ctx.quadraticCurveTo(px+rx*1.24,py-ry*.3,px+rx*.8,py+ry*.55);
   ctx.quadraticCurveTo(px+rx*.25,py+ry*1.2,px-rx*.55,py+ry*.6);ctx.quadraticCurveTo(px-rx*1.05,py+ry*.5,px-rx,py);
   ctx.fillStyle='rgba(225,253,242,'+(.22*fade)+')';ctx.fill();
   ctx.strokeStyle='rgba(246,255,246,'+Math.min(.9,.66*fade*(1+.2*storm))+')';ctx.lineWidth=Math.max(.6,h*.00145);ctx.stroke();
   if(i%3===0){
    ctx.beginPath();ctx.moveTo(px+rx*.6,py+ry*.25);ctx.quadraticCurveTo(px+rx*1.35,py+ry*.8,px+rx*2,py-ry*.2);ctx.stroke();
    ctx.fillStyle='rgba(248,255,247,'+(.61*fade)+')';ctx.beginPath();ctx.ellipse(px+rx*1.7,py-ry*.15,rx*.35,ry*.45,0,0,Math.PI*2);ctx.fill();
   }
  }
  ctx.restore();
 }
 ctx.restore();
}
// Map-authored fixtures illuminate only as the independent night phase fades in.
function renderNightLights(ctx,x,y,w,h){
 const cfg=stage?.night_lighting,night=global.MonstersClashDayNight?.getState()?.nightBlend||0;
 if(!enabled||!cfg?.enabled||night<=0)return;
 const reduced=global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 ctx.save();
 for(const [i,p] of (cfg.sources||[]).entries()){
  const px=x+p.x*w,py=y+p.y*h,s=p.size*w;
  const t=reduced?0:elapsed*7+i*2.17, flicker=.9+.07*Math.sin(t)+.03*Math.sin(t*2.3);
  const alpha=night*flicker, radius=s*3.7;
  const glow=ctx.createRadialGradient(px,py,0,px,py,radius);
  glow.addColorStop(0,'rgba(255,186,76,'+(.36*alpha)+')');glow.addColorStop(.35,'rgba(255,153,48,'+(.18*alpha)+')');glow.addColorStop(1,'rgba(255,145,30,0)');
  ctx.fillStyle=glow;ctx.fillRect(px-radius,py-radius,radius*2,radius*2);
  ctx.save();ctx.translate(px,py);ctx.globalAlpha=alpha;
  if(p.type==='lantern'){
   const lamp=ctx.createRadialGradient(0,0,0,0,0,s*.65);lamp.addColorStop(0,'#fff4b8');lamp.addColorStop(.5,'rgba(255,183,66,.85)');lamp.addColorStop(1,'rgba(255,165,30,0)');ctx.fillStyle=lamp;ctx.fillRect(-s,-s,s*2,s*2);
  }else{
   const fw=s*(p.type==='brazier'?.7:.38),fh=s*(p.type==='brazier'?1.2:1.45),lean=Math.sin(t*.8)*fw*.35;
   const flame=ctx.createLinearGradient(0,0,0,-fh);flame.addColorStop(0,'#fff1a0');flame.addColorStop(.4,'#ffb332');flame.addColorStop(1,'rgba(255,89,12,.75)');ctx.fillStyle=flame;
   ctx.beginPath();ctx.moveTo(-fw,0);ctx.bezierCurveTo(-fw*1.3,-fh*.4,lean-fw*.2,-fh*.72,lean,-fh*flicker);ctx.bezierCurveTo(lean+fw*.25,-fh*.5,fw*1.2,-fh*.3,fw,0);ctx.quadraticCurveTo(0,fw*.25,-fw,0);ctx.fill();
   ctx.fillStyle='#fff6c7';ctx.beginPath();ctx.ellipse(0,-fh*.18,fw*.36,fh*.24,0,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
 }
 ctx.restore();
}
global.MonstersClashEnvironment=Object.freeze({renderTornado,applyWindLift,renderWater,renderNightLights,renderVegetation,renderSmoke,renderLava,configure,getHazard,update,render,renderStatus,renderIndicators,matchesElement,movementMultiplier,canAct,applyCombatBleed,applyParalysis,applyCombatSlow,applyCombatBurn,applyWet,applyCurse,applySeed,lightningMultiplier,healingMultiplier,setEnabled,setHazardsEnabled,setStatusImmunity,immuneToStatus,curseRules,applyNamedCurse,curseOf,hasCurse,outgoingCurseMultiplier,defenceCurseMultiplier,canUseSkill,curseNearby});
})(window);
