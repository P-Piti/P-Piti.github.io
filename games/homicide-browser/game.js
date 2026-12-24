/* ============================================================================
   3D MULTIPLAYER HOMICIDE — BROWSER PORT
   A port of the original (games/3d-multiplayer-homicide-game.zip) to a static
   browser page: Blackwood Manor, the Regular sub-mode, the nine-zone ballistics
   model, the limb/blood medical system and the HUD. The multiplayer server is
   replaced by a local bot simulation (traitor / sheriff / police / innocents).
   Ported source files: shared/config.ts, shared/map.ts, shared/medical.ts,
   shared/names.ts, components/game/medical-hud.tsx, game-room.tsx.
   ============================================================================ */
import * as THREE from 'three';

const $ = id => document.getElementById(id);
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const rnd = (a,b) => a + Math.random()*(b-a);
const pick = a => a[Math.floor(Math.random()*a.length)];
const chance = p => Math.random() < p;

/* ===================== shared/config.ts (ported) ===================== */
const MIN_PLAYERS = 2, MAX_PLAYERS = 16;
const PREP_MS = 12_000, END_MS = 15_000, ROUND_MS = 8 * 60_000, POLICE_MS = 2 * 60_000;
const DOWN_MS = 25_000, WAKE_HP = 15;
const USE_RANGE = 2.6, PLAYER_R = 0.36;
const STAND_H = 1.8, CROUCH_H = 1.15, CRAWL_H = 0.55;
const EYE_H = 1.62, CROUCH_EYE_H = 1.0, CRAWL_EYE_H = 0.42;
const WALK_SPEED = 4.0, SPRINT_SPEED = 6.6, CROUCH_SPEED = 2.0, CRAWL_SPEED = 1.15;
const GRAVITY = 18, JUMP_VEL = 5.6;
const MAX_HP = 100, COLLAPSE_HP = 21, COLLAPSE_RECOVER_HP = 26;
const MAX_ARMOR = 50, MAX_MEDKITS = 3, MEDKIT_HEAL = 50, CRATE_HP = 70;
const CELL = 2, WALL_H = 3, DOOR_H = 2.6;
const BLOWOUT_POWER = 380, JAW_BLOWOUT_POWER = 550;
const CHEST_BLOWOUT_POWER = 1500, ANTITANK_LIMB_DMG = 52;

const AMMO_TYPES = ["pistol","revolver","shotgun","sniper","antitank","bolt","rifle","rifle762"];
const START_AMMO = { pistol:30, revolver:18, shotgun:16, sniper:10, antitank:6, bolt:6, rifle:90, rifle762:60 };
const AMMO_BOX   = { pistol:15, revolver:9, shotgun:8, sniper:5, antitank:3, bolt:3, rifle:30, rifle762:20 };
const AMMO_LABEL = { pistol:"9mm", revolver:".357 Magnum", shotgun:"12 gauge", sniper:".308",
  antitank:"14.5mm AT", bolt:"Bolts", rifle:"5.56 NATO", rifle762:"7.62x39" };

const WEAPONS = {
  fists: { name:"Fists", slot:1, kind:"melee", mag:0, reload:0, body:18, head:28,
    cooldown:0.45, spread:0, range:1.9, silent:true, recoil:"low", sound:"punch" },
  knife: { name:"Bayonet", slot:1, kind:"melee", mag:0, reload:0, body:150, head:150,
    cooldown:0.7, spread:0, range:2.3, silent:true, lethal:true, recoil:"low", sound:"stab" },
  baton: { name:"Police Baton", slot:1, kind:"melee", mag:0, reload:0, body:34, head:60,
    cooldown:0.8, spread:0, range:2.3, silent:true, recoil:"low", sound:"stab" },
  pistol: { name:"Beretta M9", slot:2, kind:"gun", ammo:"pistol", mag:15, reload:1.6, body:34, head:100,
    cooldown:0.22, spread:0.012, range:90, caliber:9, recoil:"low", effRange:14, falloff:0.35, pen:0.28, sound:"pistol" },
  silenced_pistol: { name:"Silenced USP", slot:2, kind:"gun", ammo:"pistol", mag:12, reload:1.7, body:30, head:100,
    cooldown:0.22, spread:0.01, range:90, silent:true, caliber:9, recoil:"low", effRange:12, falloff:0.32, pen:0.26, sound:"pistol" },
  revolver: { name:"Magnum", slot:2, kind:"gun", ammo:"revolver", mag:6, reload:2.4, body:62, head:120,
    cooldown:0.5, spread:0.006, range:110, caliber:9.65, recoil:"high", effRange:24, falloff:0.5, pen:0.58, sound:"revolver" },
  shotgun: { name:"Pump Shotgun", slot:3, kind:"gun", ammo:"shotgun", mag:6, reload:2.8, body:13, head:22,
    pellets:8, cooldown:0.95, spread:0.075, range:40, caliber:18.5, recoil:"high", effRange:8, falloff:0.22, pen:0.35, sound:"shotgun" },
  sniper: { name:"Sniper Rifle", slot:3, kind:"gun", ammo:"sniper", mag:5, reload:3, body:120, head:260,
    cooldown:1.2, spread:0.002, range:400, lethal:true, caliber:7.62, recoil:"high", effRange:80, falloff:0.82, pen:0.95, sound:"sniper" },
  ptrd41: { name:"PTRD-41", slot:3, kind:"gun", ammo:"antitank", mag:1, reload:4.2, body:400, head:500,
    cooldown:1.6, spread:0.004, range:400, lethal:true, antitank:true, caliber:14.5,
    recoil:"high", effRange:200, falloff:0.95, pen:1, kick:2.8, sound:"ptrd" },
  crossbow: { name:"Crossbow", slot:3, kind:"gun", ammo:"bolt", mag:1, reload:2.2, body:150, head:220,
    cooldown:1, spread:0.002, range:200, silent:true, lethal:true, caliber:8, recoil:"high",
    effRange:35, falloff:0.65, pen:0.85, sound:"bow" },
  mp5: { name:"MP5", slot:3, kind:"gun", ammo:"pistol", mag:30, reload:2.2, body:26, head:86,
    cooldown:0.085, spread:0.018, range:60, auto:true, caliber:9, recoil:"low", effRange:15, falloff:0.32, pen:0.27, sound:"smg" },
  mac10: { name:"MAC-10", slot:3, kind:"gun", ammo:"pistol", mag:32, reload:2.0, body:24, head:82,
    cooldown:0.065, spread:0.035, range:35, auto:true, caliber:11.43, recoil:"low", effRange:10, falloff:0.28, pen:0.24, sound:"smg" },
  mp7: { name:"MP7", slot:3, kind:"gun", ammo:"pistol", mag:40, reload:2.0, body:20, head:82,
    cooldown:0.07, spread:0.016, range:70, auto:true, caliber:4.6, recoil:"low", effRange:15, falloff:0.35, pen:0.3, sound:"smg" },
  m4: { name:"M4A1", slot:3, kind:"gun", ammo:"rifle", mag:30, reload:2.4, body:30, head:95,
    cooldown:0.09, spread:0.01, range:120, auto:true, caliber:5.56, recoil:"high", effRange:36, falloff:0.58, pen:0.68, sound:"rifle" },
  hk416: { name:"HK416", slot:3, kind:"gun", ammo:"rifle", mag:30, reload:2.3, body:31, head:96,
    cooldown:0.085, spread:0.009, range:125, auto:true, caliber:5.56, recoil:"high", effRange:38, falloff:0.6, pen:0.7, sound:"rifle" },
  akm: { name:"AKM", slot:3, kind:"gun", ammo:"rifle762", mag:30, reload:2.6, body:52, head:120,
    cooldown:0.1, spread:0.014, range:130, auto:true, caliber:7.62, recoil:"high", effRange:36, falloff:0.65, pen:0.78, sound:"rifle762" },
  draco: { name:"Draco", slot:3, kind:"gun", ammo:"rifle762", mag:20, reload:2.5, body:50, head:118,
    cooldown:0.095, spread:0.03, range:90, auto:true, caliber:7.62, recoil:"high", effRange:20, falloff:0.5, pen:0.5, kick:1.9, sound:"draco" },
  glock18c: { name:"Glock 18C", slot:2, kind:"gun", ammo:"pistol", mag:19, reload:1.9, body:27, head:86,
    cooldown:0.045, spread:0.024, range:55, auto:true, caliber:9, recoil:"low", effRange:13, falloff:0.3, pen:0.26, kick:1.15, sound:"glock" },
  rpk: { name:"RPK", slot:3, kind:"gun", ammo:"rifle762", mag:75, reload:5.2, body:50, head:115,
    cooldown:0.1, spread:0.022, range:130, auto:true, caliber:7.62, recoil:"high", effRange:40, falloff:0.68, pen:0.8, sound:"lmg" },
  m249: { name:"M249 SAW", slot:3, kind:"gun", ammo:"rifle", mag:100, reload:6.5, body:28, head:90,
    cooldown:0.075, spread:0.03, range:130, auto:true, caliber:5.56, recoil:"high", effRange:38, falloff:0.6, pen:0.68, sound:"lmg" },
  grenade: { name:"Frag Grenade", slot:4, kind:"throw", mag:2, reload:0, body:160, head:160,
    cooldown:0.9, spread:0, range:0, lethal:true, recoil:"low", sound:"throw", fuse:2.4, radius:6.5 },
};
const LOOT_WEAPONS = ["pistol","revolver","shotgun","sniper","crossbow","silenced_pistol","mp5","mac10",
  "mp7","m4","hk416","akm","draco","glock18c","rpk","m249"];

const SUBMODE = { name:"Regular",
  blurb:"Sheriff with a Beretta. Traitor with a silenced USP, bayonet and grenades. One innocent starts armed.",
  sheriff:["pistol"], traitor:["knife","silenced_pistol","grenade"], bonus:"pistol" };

const ROLE_LABEL = { none:"Spectator", innocent:"Innocent", sheriff:"Sheriff", traitor:"Traitor",
  police:"Police", unknown:"Unknown" };
const ROLE_CHIP = { traitor:"chip-traitor", sheriff:"chip-sheriff", police:"chip-police",
  innocent:"chip-innocent", none:"chip-dead", unknown:"chip-unknown" };
const ROLE_TEXT = { traitor:"txt-traitor", sheriff:"txt-sheriff", police:"txt-police",
  innocent:"txt-innocent", none:"", unknown:"" };
const ROLE_GOAL = {
  innocent:"Find the traitor. Stay alive.",
  sheriff:"Protect the innocent. Identify the killer.",
  traitor:"Kill everyone. Trust no one.",
  police:"Respond to the scene. Eliminate the suspect.",
};
const PALETTE = ["#e11d48","#f97316","#eab308","#22c55e","#06b6d4","#3b82f6","#a855f7","#ec4899",
  "#14b8a6","#84cc16","#f43f5e","#8b5cf6","#0ea5e9","#d946ef","#facc15","#94a3b8"];

function distanceFactor(weapon, distance){
  const def = WEAPONS[weapon]; if(!def || def.kind !== "gun") return 1;
  const eff = def.effRange ?? 20, minMul = def.falloff ?? 0.4;
  if(distance <= eff) return 1;
  const span = Math.max(12, Math.min(def.range - eff, eff * 1.8));
  const t = Math.min(1, (distance - eff) / span);
  return 1 - t * (1 - minMul);
}
function gorePower(weapon, dmg){
  const def = WEAPONS[weapon]; const cal = def?.caliber ?? 0;
  const power = cal * dmg;
  return cal >= 7 && power >= BLOWOUT_POWER ? power : 0;
}
// Whole ballistic damage evaluation (ported from config.ts evaluateBallisticHit).
function evaluateBallisticHit(weapon, zone, distance, pellets = 1){
  const def = WEAPONS[weapon];
  if(!def) return { dmg:20*pellets, eachDmg:20, distMul:1, pen:0.25, lethalHead:zone==="skull", blowoutPower:0 };
  const distMul = distanceFactor(weapon, distance);
  const pen = (def.pen ?? 0.3) * (0.35 + 0.65 * distMul);
  let eachDmg;
  switch(zone){
    case "skull": eachDmg = def.head * distMul; break;
    case "jaw": eachDmg = def.head * 0.62 * distMul; break;
    case "heart": eachDmg = def.body * 1.42 * distMul; break;
    case "chest": eachDmg = def.body * distMul; break;
    case "stomach": eachDmg = def.body * 0.85 * distMul; break;
    case "left_arm": case "right_arm": eachDmg = def.body * 0.74 * distMul; break;
    case "left_leg": case "right_leg": eachDmg = def.body * 0.8 * distMul; break;
    default: eachDmg = def.body * distMul;
  }
  if(def.antitank && (zone==="left_arm"||zone==="right_arm"||zone==="left_leg"||zone==="right_leg")){
    eachDmg = Math.min(eachDmg, ANTITANK_LIMB_DMG / pellets);
  }
  const dmg = eachDmg * pellets;
  let lethalHead = false;
  if(zone === "skull"){
    if(def.kind === "melee") lethalHead = !!def.lethal;
    else if(def.lethal) lethalHead = true;
    else lethalHead = dmg >= 80 && pen >= 0.24;
  }
  let finalDmg = dmg;
  if(zone === "skull" && !lethalHead && finalDmg >= 88){ finalDmg = 78; eachDmg = 78 / Math.max(1,pellets); }
  const rawPower = gorePower(weapon, def.body * distMul * pellets);
  const blowoutPower = zone === "jaw" ? (rawPower >= JAW_BLOWOUT_POWER ? rawPower : 0) : rawPower;
  return { dmg:finalDmg, eachDmg, distMul, pen, lethalHead, blowoutPower };
}
function weaponName(w){ const d = WEAPONS[w]; return d ? d.name : w; }

/* ===================== shared/medical.ts (ported) ===================== */
const BODY_PARTS = ["head","torso","left_arm","right_arm","left_leg","right_leg"];
const BODY_PART_LABEL = { head:"Head", torso:"Torso", left_arm:"Left arm", right_arm:"Right arm",
  left_leg:"Left leg", right_leg:"Right leg" };
const HIT_ZONES = ["skull","jaw","heart","chest","stomach","left_arm","right_arm","left_leg","right_leg"];
function zoneToPart(zone){
  if(zone==="skull"||zone==="jaw") return "head";
  if(zone==="heart"||zone==="chest"||zone==="stomach") return "torso";
  return zone;
}
function freshLimb(){ return { hp:100, bleed:0, broken:false, bandaged:false, tourniquet:false, splinted:false, missing:false }; }
function freshLimbs(){
  return { head:freshLimb(), torso:freshLimb(), left_arm:freshLimb(), right_arm:freshLimb(),
    left_leg:freshLimb(), right_leg:freshLimb() };
}
const MEDICAL_DEFS = {
  medkit:{ name:"Trauma kit", short:"KIT", duration:3.2, description:"Heals all limbs, stabilizes fractures, restores health and slows minor bleeding." },
  bandage:{ name:"Bandage", short:"BND", duration:1.8, description:"Closes the worst bleeding wound and restores a little limb health." },
  tourniquet:{ name:"Tourniquet", short:"TOQ", duration:2.2, description:"Stops severe limb bleeding immediately, at the cost of pain and tissue damage." },
  bloodbag:{ name:"Blood bag", short:"BAG", duration:2.8, description:"Restores blood volume and helps a patient recover from shock." },
  painkillers:{ name:"Painkillers", short:"PAIN", duration:1.2, description:"Reduces pain and shock, but does not heal the underlying injury." },
  splint:{ name:"Splint", short:"SPL", duration:2.5, description:"Stabilises a broken leg or arm so you can move or handle weapons again." },
  cpr:{ name:"CPR", short:"CPR", duration:4, description:"Revives an unconscious patient with a pulse." },
};
const MEDICAL_KEYS = { medkit:"H", bandage:"B", tourniquet:"N", bloodbag:"M", painkillers:"P", splint:"L", cpr:"V" };
const MEDICAL_SUPPLIES = ["bandage","tourniquet","bloodbag","painkillers","splint"];
const BLEED_RATE = [0, 0.24, 0.55, 1.05];

function isLimbDisabled(l){ return l.missing || (l.broken && !l.splinted); }
function isCrawling(limbs){ return isLimbDisabled(limbs.left_leg) && isLimbDisabled(limbs.right_leg); }
function isLimping(limbs){
  if(isCrawling(limbs)) return false;
  return isLimbDisabled(limbs.left_leg) || isLimbDisabled(limbs.right_leg) ||
    limbs.left_leg.hp < 90 || limbs.right_leg.hp < 90;
}
function canSprintWithLimbs(limbs){
  return !limbs.left_leg.missing && !limbs.right_leg.missing &&
    !limbs.left_leg.broken && !limbs.right_leg.broken &&
    limbs.left_leg.hp >= 40 && limbs.right_leg.hp >= 40;
}
function shootingHand(limbs){
  const r = isLimbDisabled(limbs.right_arm), l = isLimbDisabled(limbs.left_arm);
  if(r && l) return "none"; if(r) return "left"; return "right";
}
function secondaryArmBroken(limbs){ return isLimbDisabled(limbs.left_arm) && !isLimbDisabled(limbs.right_arm); }
function worstLimb(limbs, splintOnly = false){
  const parts = splintOnly ? ["left_leg","right_leg","right_arm","left_arm"] : [...BODY_PARTS];
  let best = parts[0], score = -Infinity;
  for(const part of parts){
    const l = limbs[part]; if(l.missing) continue;
    const s = splintOnly
      ? (l.broken && !l.splinted ? 2000 : 0) + (l.splinted ? -1000 : 0) + (100 - l.hp)
      : l.bleed*1000 + (l.tourniquet ? -500 : 0) + (l.broken && !l.splinted ? 250 : 0) + (100 - l.hp);
    if(s > score){ score = s; best = part; }
  }
  return best;
}
function bleedingRate(limbs){
  let rate = 0;
  for(const part of BODY_PARTS){
    const l = limbs[part];
    if(l.bandaged || l.tourniquet || l.bleed <= 0) continue;
    rate += BLEED_RATE[Math.min(3, Math.max(0, Math.round(l.bleed)))];
    if(l.missing) rate += 0.8;
  }
  return rate;
}
function bleedSeverity(limbs){
  const rate = bleedingRate(limbs);
  if(rate <= 0.01) return 0; if(rate < 0.38) return 1; if(rate < 0.85) return 2;
  if(rate < 1.5) return 3; return 4;
}
function medicalSpeed(limbs, blood, pain){
  let speed = 1;
  if(isCrawling(limbs)){
    if(blood < 30) speed *= 0.7;
    if(pain > 75) speed *= 0.8;
    return Math.max(0.5, speed);
  }
  for(const leg of [limbs.left_leg, limbs.right_leg]){
    if(leg.missing) speed *= 0.42;
    else if(leg.broken) speed *= leg.splinted ? 0.78 : 0.56;
    else if(leg.hp < 45) speed *= leg.splinted ? 0.84 : 0.68;
    else if(leg.hp < 75) speed *= leg.splinted ? 0.92 : 0.78;
    else if(leg.hp < 95) speed *= 0.86;
  }
  if(blood < 25) speed *= 0.55; else if(blood < 50) speed *= 0.78;
  if(pain > 80) speed *= 0.65; else if(pain > 45) speed *= 0.86;
  return Math.max(0.25, speed);
}
function medicalSpread(limbs, blood, pain){
  let mul = 1;
  const rBad = isLimbDisabled(limbs.right_arm), lBad = isLimbDisabled(limbs.left_arm);
  if(rBad) mul += 1.15;
  if(lBad) mul += 0.75;
  if(!rBad && limbs.right_arm.hp < 50) mul += 0.35;
  if(!lBad && limbs.left_arm.hp < 50) mul += 0.25;
  if(pain > 60) mul += 0.45;
  if(blood < 35) mul += 0.4;
  return mul;
}
function medicalSummary(limbs, blood){
  const bits = [];
  for(const part of BODY_PARTS){
    const l = limbs[part];
    if(l.missing) bits.push(BODY_PART_LABEL[part].toLowerCase()+" amputated");
    else if(l.broken && !l.splinted) bits.push(BODY_PART_LABEL[part].toLowerCase()+" broken");
    else if(l.bleed >= 2 && !l.bandaged && !l.tourniquet) bits.push(BODY_PART_LABEL[part].toLowerCase()+" bleeding heavily");
    else if(l.hp < 35) bits.push(BODY_PART_LABEL[part].toLowerCase()+" critically injured");
  }
  if(blood < 35) bits.push("severe blood loss");
  return bits.length ? bits.slice(0,3).join(", ") : "no obvious traumatic injuries";
}
function canFireWithLimbs(limbs, weapon){
  const def = WEAPONS[weapon];
  const hand = shootingHand(limbs);
  if(def.kind !== "gun"){
    if(isLimbDisabled(limbs.left_arm) && isLimbDisabled(limbs.right_arm) && weapon !== "fists")
      return { ok:false, hand:"none", reason:"Both arms are broken — you cannot handle weapons!" };
    return { ok:true, hand };
  }
  if(hand === "none") return { ok:false, hand:"none", reason:"Both arms are broken — you cannot fire a gun!" };
  if(secondaryArmBroken(limbs) && def.recoil === "high")
    return { ok:false, hand:"right", reason:`Left arm broken — too much recoil to fire ${def.name}! Use a low-recoil gun.` };
  return { ok:true, hand };
}

/* ===================== shared/map.ts — Blackwood Manor (ported) ===================== */
const MAP_W = 30, MAP_H = 22;
function buildRows(){
  const g = [];
  for(let r=0;r<MAP_H;r++) g.push(Array.from({length:MAP_W}, ()=>"g"));
  const set = (c,r,ch) => { if(c>=0&&c<MAP_W&&r>=0&&r<MAP_H) g[r][c]=ch; };
  const fill = (c0,r0,c1,r1,ch) => { for(let r=r0;r<=r1;r++) for(let c=c0;c<=c1;c++) set(c,r,ch); };
  fill(0,0,MAP_W-1,0,"#"); fill(0,MAP_H-1,MAP_W-1,MAP_H-1,"#");
  fill(0,0,0,MAP_H-1,"#"); fill(MAP_W-1,0,MAP_W-1,MAP_H-1,"#");
  fill(6,4,23,17,"."); fill(6,4,23,4,"#"); fill(6,17,23,17,"#");
  fill(6,4,6,17,"#"); fill(23,4,23,17,"#");
  fill(12,5,12,16,"#"); fill(17,5,17,16,"#");
  fill(6,9,12,9,"#"); fill(6,13,12,13,"#");
  fill(17,9,23,9,"#"); fill(17,13,23,13,"#");
  set(12,6,"."); set(12,15,"."); set(17,6,"."); set(17,15,".");
  const doorCells = [[14,4],[14,17],[6,11],[23,11],[12,11],[17,11],[9,9],[20,9],[8,13],[21,13]];
  for(const [c,r] of doorCells) set(c,r,"+");
  const crateCells = [[10,7],[7,8],[13,8],[14,6],[16,13],[7,10],[10,12],[11,14],[21,7],[22,5],
    [18,12],[22,16],[18,16],[3,3],[26,3],[3,18],[26,18],[5,7],[24,14],[4,8]];
  for(const [c,r] of crateCells) set(c,r,"C");
  const tableCells = [[8,6],[15,10],[10,11],[9,15],[19,6],[21,11],[20,15],[4,13],[25,9]];
  for(const [c,r] of tableCells) set(c,r,"T");
  const spawnCells = [[2,2],[27,2],[2,19],[27,19],[3,6],[26,6],[14,7],[15,15],
    [9,7],[20,7],[9,11],[20,12],[16,9],[13,12],[2,10],[27,12]];
  for(const [c,r] of spawnCells) set(c,r,"S");
  const lootCells = [[7,5],[11,6],[19,8],[14,10],[13,16],[8,15],[19,12],[22,12],
    [25,7],[5,16],[27,16],[10,19],[19,19],[14,20],[1,6],[24,4]];
  for(const [c,r] of lootCells) set(c,r,"L");
  return g.map(row => row.join(""));
}
const ROWS = buildRows();
const cellCenter = (c,r) => ({ x:(c+0.5)*CELL, z:(r+0.5)*CELL });
const charAt = (c,r) => (c<0||r<0||c>=MAP_W||r>=MAP_H) ? "#" : ROWS[r][c];

// parse walls (merged runs), tables, crates, doors, spawns, loot, lights
const walls = [], tables = [], crates = [], doors = [], spawnSpots = [], lootSpots = [];
for(let r=0;r<MAP_H;r++){
  let c = 0;
  while(c < MAP_W){
    if(ROWS[r][c] !== "#"){ c++; continue; }
    const c0 = c;
    while(c < MAP_W && ROWS[r][c] === "#") c++;
    const c1 = c-1;
    const boundary = r===0 || r===MAP_H-1 || c0===0 || c1===MAP_W-1;
    walls.push({ x0:c0*CELL, z0:r*CELL, x1:(c1+1)*CELL, z1:(r+1)*CELL, boundary });
  }
}
for(let r=0;r<MAP_H;r++) for(let c=0;c<MAP_W;c++){
  const ch = ROWS[r][c], p = cellCenter(c,r);
  if(ch === "C") crates.push({ id:crates.length, c, r, x:p.x, z:p.z, hp:CRATE_HP, alive:true });
  else if(ch === "T") tables.push({ x0:p.x-0.8, z0:p.z-0.8, x1:p.x+0.8, z1:p.z+0.8, x:p.x, z:p.z });
  else if(ch === "+"){
    const wallAlongX = charAt(c-1,r)==="#" && charAt(c+1,r)==="#";
    const axis = wallAlongX ? "x" : "z";
    doors.push({ id:doors.length, c, r, cx:p.x, cz:p.z, axis, open:false });
  }
  else if(ch === "S") spawnSpots.push(p);
  else if(ch === "L") lootSpots.push(p);
}
const LIGHT_CELLS = [[9,6],[14,9],[9,11],[9,15],[20,6],[20,11],[20,15],[14,15]];
const mapLights = LIGHT_CELLS.map(([c,r]) => cellCenter(c,r));
const isIndoor = (x,z) => { const c = Math.floor(x/CELL), r = Math.floor(z/CELL); return c>=6&&c<=23&&r>=4&&r<=17; };
const worldW = MAP_W*CELL, worldD = MAP_H*CELL;

// cell helpers -------------------------------------------------------------
function doorAt(c,r){ return doors.find(d => d.c===c && d.r===r) || null; }
function crateAt(c,r){ return crates.find(k => k.c===c && k.r===r) || null; }
function cellWalkable(c,r){
  if(c<0||r<0||c>=MAP_W||r>=MAP_H) return false;
  const ch = ROWS[r][c];
  if(ch==="#" || ch==="T") return false;
  if(ch==="C"){ const k = crateAt(c,r); if(k && k.alive) return false; }
  return true; // doors are walkable (bots open them)
}
function blocksLine(x0,z0,x1,z1){
  const d = Math.hypot(x1-x0, z1-z0), steps = Math.ceil(d/0.4);
  for(let i=1;i<steps;i++){
    const t = i/steps, x = x0+(x1-x0)*t, z = z0+(z1-z0)*t;
    const c = Math.floor(x/CELL), r = Math.floor(z/CELL);
    const ch = ROWS[r]?.[c];
    if(ch === undefined) return true;
    if(ch === "#" || ch === "T") return true;
    if(ch === "C"){ const k = crateAt(c,r); if(k && k.alive) return true; }
    if(ch === "+"){ const dd = doorAt(c,r); if(dd && !dd.open) return true; }
  }
  return false;
}
const losBlocked = (a, b) => blocksLine(a.x, a.z, b.x, b.z);

/* ===================== shared/names.ts (ported) ===================== */
const ROUND_NAMES = ["Anna","Michael","Josh","Jake","David","Mia","Olivia","Noah","Emma","Daniel",
  "Sophie","Ethan","Liam","Ava","Lucas","Chloe","Grace","Oscar","Amelia","Leo","Isabella","Alex",
  "Ruby","Henry","Zoe","Oliver","Ella","Finn","Lily","Isaac","Maya","Jack","Nora","Samuel","Ivy",
  "Ben","Harper","Caleb","Hazel","Riley","Clara","Aaron","Sadie","Max","Freya","Jasper","Piper",
  "Theo","Daisy","Felix","Violet","Elijah","Aria","Miles","Nina","Owen","Eva","Adam","Lucy","Eli",
  "Rose","Dylan","Wren","Arthur"];
let prevNames = [];
function dealNames(n){
  const pool = [...ROUND_NAMES];
  for(let i=pool.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [pool[i],pool[j]] = [pool[j],pool[i]]; }
  const picked = pool.slice(0,n);
  if(prevNames.length === n && picked.every((nm,i) => nm !== prevNames[i])) return picked;
  prevNames = picked;
  return picked;
}

/* ===================== Audio (synth, sound keys from config) ===================== */
let actx = null;
function ac(){
  if(!actx) actx = new (window.AudioContext||window.webkitAudioContext)();
  if(actx.state === "suspended") actx.resume();
  return actx;
}
function noiseBuf(ctx,dur){
  const b = ctx.createBuffer(1, Math.max(1,Math.floor(ctx.sampleRate*dur)), ctx.sampleRate);
  const d = b.getChannelData(0);
  for(let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
  return b;
}
function playNoise(dur, freq, vol, type="lowpass"){
  try{
    const ctx = ac(), t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf(ctx,dur);
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    src.connect(f).connect(g).connect(ctx.destination); src.start(t); src.stop(t+dur);
  }catch(_){}
}
function playTone(freq,dur,vol,type="sine",freq2=null){
  try{
    const ctx = ac(), t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq,t);
    if(freq2) o.frequency.exponentialRampToValueAtTime(freq2,t+dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t+dur);
  }catch(_){}
}
const SFX = {
  pistol(){ playNoise(.09,1500,.3); playTone(95,.08,.22,"triangle",55); },
  smg(){ playNoise(.07,1900,.24); playTone(130,.06,.16,"square",80); },
  glock(){ playNoise(.07,1900,.24); playTone(130,.06,.16,"square",80); },
  rifle(){ playNoise(.1,1200,.34); playTone(75,.09,.26,"sawtooth",45); },
  rifle762(){ playNoise(.12,1000,.36); playTone(65,.11,.28,"sawtooth",40); },
  draco(){ playNoise(.12,1000,.36); playTone(65,.11,.28,"sawtooth",40); },
  lmg(){ playNoise(.11,1100,.36); playTone(70,.1,.26,"sawtooth",42); },
  shotgun(){ playNoise(.18,700,.42); playTone(55,.16,.34,"triangle",32); },
  sniper(){ playNoise(.2,650,.45); playTone(48,.2,.36,"sawtooth",26); },
  ptrd(){ playNoise(.3,500,.5); playTone(40,.3,.42,"sawtooth",22); },
  revolver(){ playNoise(.13,900,.38); playTone(60,.12,.3,"triangle",36); },
  bow(){ playNoise(.05,3000,.16,"highpass"); playTone(400,.05,.1,"triangle",180); },
  punch(){ playNoise(.07,300,.24); playTone(70,.07,.2,"sine",40); },
  stab(){ playNoise(.1,800,.26,"bandpass"); playTone(160,.09,.16,"sawtooth",90); },
  throw(){ playTone(300,.14,.1,"sine",700); },
  explosion(){ playNoise(.9,350,.55); playTone(42,.7,.42,"sawtooth",24); playNoise(.3,4000,.2,"highpass"); },
  dry(){ playTone(2200,.03,.08,"square"); },
  hitmark(){ playTone(1300,.05,.13,"square",700); },
  kill(){ playTone(880,.07,.15,"square"); setTimeout(()=>playTone(587,.1,.15,"square"),70); },
  hurt(){ playNoise(.15,420,.3); playTone(88,.17,.2,"sawtooth",50); },
  reload(){ playTone(1800,.03,.09,"square"); setTimeout(()=>playTone(1400,.04,.09,"square"),330); },
  pickup(){ playTone(660,.06,.12,"triangle"); setTimeout(()=>playTone(990,.08,.12,"triangle"),60); },
  door(){ playNoise(.25,500,.16,"bandpass"); },
  crate(){ playNoise(.16,900,.24,"bandpass"); playTone(220,.1,.12,"square",120); },
  radar(){ playTone(1200,.08,.1,"square"); setTimeout(()=>playTone(1600,.08,.1,"square"),110); },
  collapse(){ playTone(50,.5,.3,"sine",30); },
  revive(){ playTone(440,.12,.14,"triangle"); setTimeout(()=>playTone(660,.16,.14,"triangle"),130); },
  police(){ playTone(700,.25,.16,"square",900); setTimeout(()=>playTone(900,.25,.16,"square",700),300); },
  sting(){ playTone(200,.6,.2,"sawtooth",60); },
  win(){ [523,659,784,1047].forEach((f,i)=>setTimeout(()=>playTone(f,.22,.15,"triangle"),i*130)); },
  lose(){ playTone(160,1.1,.2,"sawtooth",45); },
};
const gunSound = w => { const d = WEAPONS[w]; return SFX[d?.sound] ? d.sound : "pistol"; };

/* ===================== Renderer / scene ===================== */
const renderer = new THREE.WebGLRenderer({ antialias:true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.className = "gl";
document.body.appendChild(renderer.domElement);
const canvas = renderer.domElement;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090d14);
scene.fog = new THREE.Fog(0x090d14, 40, 110);

const camera = new THREE.PerspectiveCamera(78, innerWidth/innerHeight, .1, 300);
camera.rotation.order = "YXZ";

scene.add(new THREE.HemisphereLight(0x39506e, 0x141a12, .75));
const moon = new THREE.DirectionalLight(0xa8bce0, .5);
moon.position.set(40, 70, 25);
moon.castShadow = true;
moon.shadow.mapSize.set(2048,2048);
moon.shadow.camera.left = -45; moon.shadow.camera.right = 45;
moon.shadow.camera.top = 40; moon.shadow.camera.bottom = -40;
moon.shadow.camera.far = 150;
scene.add(moon);
{
  const g = new THREE.BufferGeometry(), pos = [];
  for(let i=0;i<300;i++){
    const th = Math.random()*Math.PI*2, ph = Math.acos(rnd(.05,.95)), r = 220;
    pos.push(r*Math.sin(ph)*Math.cos(th), r*Math.cos(ph), r*Math.sin(ph)*Math.sin(th));
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos,3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({color:0xcdd7ff,size:1.6,sizeAttenuation:false,fog:false})));
}

const L = (c,opts={}) => new THREE.MeshLambertMaterial({ color:c, ...opts });
const boxM = (w,h,d,mat) => new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);

// world colliders (static) + dynamic lists
const staticBoxes = [];     // {x0,z0,x1,z1}
const worldMeshes = [];     // raycast targets
function pushBox(b){ staticBoxes.push(b); }
function reg(mesh, cast=true){
  mesh.castShadow = cast; mesh.receiveShadow = true;
  worldMeshes.push(mesh); scene.add(mesh); return mesh;
}

// ground
const ground = new THREE.Mesh(new THREE.PlaneGeometry(240,240), L(0x10140f));
ground.rotateX(-Math.PI/2); ground.position.set(worldW/2, 0, worldD/2);
ground.receiveShadow = true; scene.add(ground); worldMeshes.push(ground);

// floor tiles per cell (indoor wood vs grass)
const floorGeo = new THREE.PlaneGeometry(CELL, CELL);
const woodMat = L(0x4a3f31), grassMat = L(0x22301d), yardMat = L(0x2a3622);
for(let r=0;r<MAP_H;r++) for(let c=0;c<MAP_W;c++){
  const ch = ROWS[r][c];
  if(ch === "#" ) continue;
  const p = cellCenter(c,r);
  const indoor = c>=6 && c<=23 && r>=4 && r<=17;
  const m = new THREE.Mesh(floorGeo, indoor ? woodMat : (ch==="g" ? grassMat : yardMat));
  m.rotation.x = -Math.PI/2; m.position.set(p.x, .01, p.z);
  m.receiveShadow = true; scene.add(m); worldMeshes.push(m);
}

// walls (merged runs)
const wallMatOut = L(0x3f443c), wallMatIn = L(0x6a6154);
for(const w of walls){
  const bw = w.x1-w.x0, bd = w.z1-w.z0;
  const mesh = boxM(bw, WALL_H, bd, w.boundary ? wallMatOut : wallMatIn);
  mesh.position.set((w.x0+w.x1)/2, WALL_H/2, (w.z0+w.z1)/2);
  reg(mesh);
  pushBox(w);
}

// tables
const tableMat = L(0x54432e);
for(const t of tables){
  const mesh = boxM(t.x1-t.x0, 1.0, t.z1-t.z0, tableMat);
  mesh.position.set((t.x0+t.x1)/2, .5, (t.z0+t.z1)/2);
  reg(mesh);
  pushBox(t);
}

// doors (slab pivots at hinge; collider only when closed)
const doorMat = L(0x3a2c1d);
for(const d of doors){
  const g = new THREE.Group();
  let slab;
  if(d.axis === "x"){
    slab = boxM(CELL, DOOR_H, .12, doorMat);
    slab.position.set(CELL/2, DOOR_H/2, 0);
    g.position.set(d.cx - CELL/2, 0, d.cz);
    d.hinge = { x:d.cx - CELL/2, z:d.cz };
  } else {
    slab = boxM(.12, DOOR_H, CELL, doorMat);
    slab.position.set(0, DOOR_H/2, CELL/2);
    g.position.set(d.cx, 0, d.cz - CELL/2);
    d.hinge = { x:d.cx, z:d.cz - CELL/2 };
  }
  slab.castShadow = true;
  g.add(slab); scene.add(g);
  d.group = g; d.slab = slab;
  worldMeshes.push(slab);
  slab.userData = { door:d };
}
function doorBox(d){
  if(d.open) return null;
  if(d.axis === "x") return { x0:d.cx-CELL/2, z0:d.cz-0.1, x1:d.cx+CELL/2, z1:d.cz+0.1 };
  return { x0:d.cx-0.1, z0:d.cz-CELL/2, x1:d.cx+0.1, z1:d.cz+CELL/2 };
}

// crates
const crateMat = L(0x6b5334);
for(const k of crates){
  const mesh = boxM(1.4, 1.2, 1.4, crateMat);
  mesh.position.set(k.x, .6, k.z);
  reg(mesh);
  k.mesh = mesh; mesh.userData = { crate:k };
  k.box = { x0:k.x-.7, z0:k.z-.7, x1:k.x+.7, z1:k.z+.7 };
}

// manor lights (emissive disc + warm point light at each LIGHT_CELL)
for(const p of mapLights){
  const disc = new THREE.Mesh(new THREE.CircleGeometry(.45, 12),
    L(0xffd9a0, { emissive:0xffb45e }));
  disc.rotation.x = Math.PI/2; disc.position.set(p.x, 2.75, p.z);
  scene.add(disc);
  const pl = new THREE.PointLight(0xffc27a, 10, 14, 2);
  pl.position.set(p.x, 2.5, p.z); scene.add(pl);
}

/* ===================== Collision ===================== */
function allBoxes(){
  const out = staticBoxes.slice();
  for(const d of doors){ const b = doorBox(d); if(b) out.push(b); }
  for(const k of crates) if(k.alive) out.push(k.box);
  return out;
}
function resolveCircle(p, r){
  for(const b of allBoxes()){
    const dx = p.x - (b.x0+b.x1)/2, dz = p.z - (b.z0+b.z1)/2;
    const hw = (b.x1-b.x0)/2 + r, hd = (b.z1-b.z0)/2 + r;
    const px = hw - Math.abs(dx), pz = hd - Math.abs(dz);
    if(px > 0 && pz > 0){
      if(px < pz) p.x += dx > 0 ? px : -px;
      else p.z += dz > 0 ? pz : -pz;
    }
  }
  p.x = clamp(p.x, .4, worldW - .4);
  p.z = clamp(p.z, .4, worldD - .4);
}
function blockedAt(x, z, r){
  for(const b of allBoxes()){
    if(x > b.x0-r && x < b.x1+r && z > b.z0-r && z < b.z1+r) return true;
  }
  return false;
}

/* ===================== Actors ===================== */
const GAME = { phase:"menu", prepLeft:0, roundLeft:0, policeIn:0, policeArrived:false,
  winner:null, winReason:"", startedAt:0, shots:0, hits:0, kills:0, state:"menu", paused:false };

const me = {
  name:"You", alias:"—", role:"none", color:"#94a3b8",
  pos:new THREE.Vector3(spawnSpots[0].x, 0, spawnSpots[0].z), yaw:Math.PI, pitch:0,
  hp:MAX_HP, armor:0, limbs:freshLimbs(), blood:100, pain:0, chestPower:0,
  supplies:{ bandage:1, tourniquet:0, bloodbag:0, painkillers:0, splint:0 },
  medkits:0, treatment:null, collapsed:false, downT:0, fake:false, alive:true,
  inv:{ 1:{w:"fists",mag:0}, 2:null, 3:null, 4:null }, reserve:{}, sel:1,
  radarCharges:3, radarLeft:0, killedBy:null, crouch:false,
  vel:new THREE.Vector3(), grounded:true, bob:0, recoil:0, dmgFlash:0, painFlash:0, shake:0,
  ads:false, fireEdge:false, lastFire:0, reloadT:0, reloading:false, moving:false,
};

const bots = [];
const bodies = [];       // {bot, weapon, killerName, at}
const items = [];        // loot {kind, w?, ammoType?, x,z, mesh, label}
const grenades = [];
const tracers = [];
const rayTargets = [];   // worldMeshes + alive bot parts (rebuilt as needed)

function makeNameSprite(text, color){
  const c = document.createElement("canvas"); c.width = 256; c.height = 64;
  const ctx = c.getContext("2d");
  ctx.font = "bold 30px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.shadowColor = "black"; ctx.shadowBlur = 6;
  ctx.fillStyle = color; ctx.fillText(text, 128, 32);
  const tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, transparent:true, depthTest:true }));
  sp.scale.set(1.6, .4, 1);
  return sp;
}

function makeBotMesh(bot){
  const g = new THREE.Group();
  const shirt = new THREE.Color(bot.color).getHex();
  const pants = pick([0x2a2f3a, 0x3a3428, 0x243040]);
  const skin = pick([0xe8b48a, 0xc68a5f, 0x8a5f44, 0xf0c9a0]);
  const add = (mesh, zone) => { mesh.castShadow = true; mesh.userData = { bot, zone }; bot.parts.push(mesh); g.add(mesh); return mesh; };

  bot.legL = new THREE.Group(); bot.legL.position.set(-.12,.78,0);
  const ll = boxM(.17,.78,.2, L(pants)); ll.position.y = -.39;
  ll.userData = { bot, zone:"left_leg" }; bot.parts.push(ll); bot.legL.add(ll); g.add(bot.legL);
  bot.legR = new THREE.Group(); bot.legR.position.set(.12,.78,0);
  const lr = boxM(.17,.78,.2, L(pants)); lr.position.y = -.39;
  lr.userData = { bot, zone:"right_leg" }; bot.parts.push(lr); bot.legR.add(lr); g.add(bot.legR);

  add(boxM(.46,.24,.28, L(shirt)), "stomach").position.y = .90;   // 0.78–1.02
  add(boxM(.46,.40,.28, L(shirt)), "chest").position.y = 1.22;    // 1.02–1.42
  const heart = add(boxM(.14,.20,.05, L(0x7a1f2c)), "heart");     // front-left patch
  heart.position.set(-.06, 1.30, .165);

  bot.armL = new THREE.Group(); bot.armL.position.set(-.30,1.38,0);
  const al = boxM(.14,.56,.16, L(shirt)); al.position.y = -.28;
  al.userData = { bot, zone:"left_arm" }; bot.parts.push(al); bot.armL.add(al); g.add(bot.armL);
  bot.armR = new THREE.Group(); bot.armR.position.set(.30,1.38,0);
  const ar = boxM(.14,.56,.16, L(shirt)); ar.position.y = -.28;
  ar.userData = { bot, zone:"right_arm" }; bot.parts.push(ar); bot.armR.add(ar); g.add(bot.armR);

  add(boxM(.27,.14,.27, L(skin)), "jaw").position.y = 1.53;      // 1.46–1.60
  add(boxM(.27,.14,.27, L(skin)), "skull").position.y = 1.67;     // 1.60–1.74

  const tag = makeNameSprite(bot.name, bot.color);
  tag.position.y = 2.1; g.add(tag); bot.tag = tag;

  // simple held weapon
  bot.held = new THREE.Group(); bot.held.position.set(.34, 1.1, .1); g.add(bot.held);
  g.position.copy(bot.pos);
  scene.add(g);
  return g;
}
function setBotHeld(bot){
  bot.held.clear();
  const w = bot.weapon;
  if(!w || w === "fists") return;
  const def = WEAPONS[w];
  let m;
  if(def.kind === "melee"){ m = boxM(.05,.05,.5, L(0xb8c0cc)); m.position.z = .3; }
  else if(def.slot === 2){ m = boxM(.06,.1,.3, L(0x1c2129)); }
  else { m = boxM(.07,.09,.7, L(0x232a33)); m.position.z = .25; }
  bot.held.add(m);
}

function spawnBot(name, color, role, spot, weapon){
  const bot = {
    name, color, role, weapon:weapon || "fists",
    pos:new THREE.Vector3(spot.x, 0, spot.z), yaw:rnd(0,Math.PI*2),
    hp:MAX_HP, armor:0, limbs:freshLimbs(), blood:100, pain:0, chestPower:0,
    alive:true, down:false, downT:0, fake:false,
    state:"wander", path:null, pathI:0, replan:0, think:rnd(0,2),
    hostile:null, suspect:null, hearAt:null, hearT:0, panicT:0, fleeFrom:null,
    fireCd:rnd(.3,1), attackCd:0, findT:0, allyT:0, lastPos:new THREE.Vector3(spot.x,0,spot.z),
    parts:[], phase:rnd(0,6), deathT:0, group:null, tag:null, held:null,
    legL:null, legR:null, armL:null, armR:null, witnessFeedT:0,
  };
  bot.group = makeBotMesh(bot);
  setBotHeld(bot);
  bots.push(bot);
  return bot;
}

/* ===================== Damage / kills (ballistics port) ===================== */
function zoneRoll(){
  const r = Math.random();
  if(r < .04) return "skull"; if(r < .08) return "jaw"; if(r < .16) return "heart";
  if(r < .50) return "chest"; if(r < .66) return "stomach";
  if(r < .745) return "left_arm"; if(r < .83) return "right_arm";
  if(r < .915) return "left_leg"; return "right_leg";
}
function hideLimb(victim, part){
  if(!victim.parts) return;
  const map = { left_leg:"legL", right_leg:"legR", left_arm:"armL", right_arm:"armR" };
  const key = map[part];
  if(key && victim[key]){
    victim[key].visible = false;
    victim[key].traverse(o => {
      o.visible = false;
      const i = rayTargets.indexOf(o);
      if(i >= 0) rayTargets.splice(i,1);
    });
  }
}
function noiseCue(shooter, at, silent){
  if(silent || !shooter || !at) return;
  for(const b of bots){
    if(!b.alive || b === shooter || b.fake) continue;
    const d = Math.hypot(b.pos.x - at.x, b.pos.z - at.z);
    if(d > 22) continue;
    if(b.role === "sheriff" && b.hostile == null && shooter !== b){
      b.suspect = shooter; b.hearAt = at.clone(); b.hearT = 10;
    } else if(b.role === "innocent"){
      b.panicT = Math.max(b.panicT, 3);
      b.fleeFrom = at.clone();
    }
  }
  if(shooter !== me && me.alive && !me.fake && GAME.state === "playing"){
    const now = performance.now();
    if(now - lastGunToast > 1400){
      lastGunToast = now;
      const dx = at.x - me.pos.x, dz = at.z - me.pos.z;
      const ang = Math.atan2(dx, -dz) - me.yaw;
      const dirs = ["ahead","ahead-right","right","behind-right","behind","behind-left","left","ahead-left"];
      const idx = ((Math.round(((ang + Math.PI) / (Math.PI*2)) * 8)) % 8 + 8) % 8;
      toast(`Gunfire — ${dirs[idx]}`, 1.2);
    }
  }
}
let lastGunToast = 0;
function notifyAttack(attacker, victim, silent){
  if(!attacker) return;
  const attName = attacker === me ? "you" : attacker.name;
  const shotPos = attacker === me ? me.pos : attacker.pos;
  if(victim){
    for(const b of bots){
      if(!b.alive || b === attacker || b === victim) continue;
      if(b.fake) continue;
      const d = Math.hypot(b.pos.x - victim.pos.x, b.pos.z - victim.pos.z);
      if(d > 14 || losBlocked(b.pos, victim.pos)) continue;
      if((b.role === "sheriff" || b.role === "police") && b.hostile == null && attacker !== b){
        b.hostile = attacker;
        if(performance.now() - b.witnessFeedT > 4000){
          b.witnessFeedT = performance.now();
          feed(`${b.name} saw ${attName} do that!`, "bad");
        }
      } else if(b.role === "innocent"){
        b.panicT = Math.max(b.panicT, 4);
        b.fleeFrom = shotPos.clone();
      }
    }
  }
  noiseCue(attacker, shotPos, silent);
}
function applyHit(attacker, victim, weaponId, zone, dist, pellets = 1){
  if(GAME.phase !== "active" || !victim.alive) return;
  const def = WEAPONS[weaponId];
  let outcome;
  if(weaponId === "grenade"){
    const t = clamp(1 - dist / (def.radius || 6.5), .12, 1);
    outcome = { dmg: def.body * t, distMul:t, pen:.5, lethalHead:false, blowoutPower:0 };
  } else {
    outcome = evaluateBallisticHit(weaponId, zone, dist, pellets);
  }
  let dmg = outcome.dmg;
  // armor soaks half of incoming damage until depleted
  if(victim.armor > 0){
    const absorb = Math.min(victim.armor, dmg * .5);
    victim.armor -= absorb; dmg -= absorb;
  }
  victim.hp -= dmg;
  victim.pain = clamp(victim.pain + dmg * .75, 0, 100);

  const part = zoneToPart(zone);
  const limb = victim.limbs[part];
  limb.hp -= dmg;
  if(dmg >= 7 && !limb.missing){
    const tier = dmg >= 35 ? 3 : dmg >= 18 ? 2 : 1;
    limb.bleed = Math.max(limb.bleed, tier);
    limb.bandaged = false;
  }
  // blowouts
  const pow = outcome.blowoutPower;
  if(pow > 0 && !limb.missing){
    if(part === "left_arm" || part === "right_arm" || part === "left_leg" || part === "right_leg"){
      limb.missing = true; limb.broken = false; limb.bleed = Math.max(limb.bleed, 3);
      if(victim.parts) hideLimb(victim, part);
      if(victim === me) toast(`${BODY_PART_LABEL[part]} BLOWN OFF`, 2.5);
    } else if(zone === "jaw"){
      killActor(victim, weaponId, attacker, "jaw blown apart"); return;
    } else if(part === "torso"){
      victim.chestPower = (victim.chestPower || 0) + Math.min(pow, CHEST_BLOWOUT_POWER/2);
      if(victim.chestPower >= CHEST_BLOWOUT_POWER){ killActor(victim, weaponId, attacker, "torso burst"); return; }
    }
  }
  // fracture
  if(limb.hp <= 0 && !limb.missing && (part === "left_arm" || part === "right_arm" || part === "left_leg" || part === "right_leg")){
    limb.broken = true; limb.hp = 0;
    if(victim === me) toast(`${BODY_PART_LABEL[part]} FRACTURED`, 2);
  }
  if(attacker === me){ GAME.hits++; hitmark(); if(!victim.down) SFX.hitmark(); }
  if(victim === me){
    me.dmgFlash = clamp(me.dmgFlash + dmg/45, 0, 1);
    me.painFlash = clamp(me.painFlash + dmg/40, 0, 1);
    me.shake = clamp(me.shake + dmg/60, 0, .5);
    SFX.hurt();
  }
  notifyAttack(attacker, victim, !!(def && def.silent));
  // death checks
  if(zone === "skull" && outcome.lethalHead){ killActor(victim, weaponId, attacker, "headshot"); return; }
  if(victim.limbs.head.missing){ killActor(victim, weaponId, attacker, "head destroyed"); return; }
  if(victim.limbs.torso.missing){ killActor(victim, weaponId, attacker, "torso destroyed"); return; }
  if(victim.hp <= 0){ killActor(victim, weaponId, attacker, "wounds"); return; }
  // collapse
  if(!victim.down && victim.hp <= COLLAPSE_HP){
    victim.down = true; victim.downT = DOWN_MS;
    if(victim === me){ SFX.collapse(); toast("You collapse — NEED TREATMENT", 2.5); }
    else if(!victim.parts) {} else {
      victim.group.rotation.x = -Math.PI/2 * .9;
      victim.group.position.y = .1;
    }
  }
}
function killActor(victim, weaponId, killer, how){
  if(!victim.alive) return;
  victim.alive = false; victim.down = false; victim.treatment = null;
  const killerName = killer == null ? "?" : (killer === me ? me.alias : killer.name);
  const wName = weaponName(weaponId);
  if(victim.parts){
    // fall over
    victim.deathT = 0;
    victim.parts.forEach(m => { const i = rayTargets.indexOf(m); if(i >= 0) rayTargets.splice(i,1); });
    if(victim.tag) victim.tag.visible = false;
  }
  if(victim === me){
    me.killedBy = { by:killerName, w:wName };
    feed(`You were killed by ${killerName === "?" ? "unknown" : killerName} · ${wName}`, "bad");
    showDeadBanner();
  } else {
    bodies.push({ bot:victim, weapon:weaponId, killerName, at:performance.now() });
    if(killer === me){
      GAME.kills++;
      feed(`You killed ${victim.name} (${wName})`, "good");
      SFX.kill();
    } else {
      feed(`${victim.name} was killed`, victim.role === "traitor" ? "good" : "bad");
    }
    if(victim.role === "traitor" && GAME.phase === "active"){
      // traitor death ends the round (checked in updateRound too, but immediate for clarity)
    }
  }
  checkEnd();
}
function reviveActor(actor){
  actor.down = false; actor.downT = 0; actor.hp = Math.max(actor.hp, 30);
  actor.chestPower = 0;
  if(actor.parts){
    actor.group.rotation.x = 0; actor.group.position.y = 0;
    actor.group.position.copy(actor.pos);
  }
  SFX.revive();
}

/* ===================== Raycast shooting ===================== */
const raycaster = new THREE.Raycaster();
function rebuildRayTargets(){
  rayTargets.length = 0;
  for(const m of worldMeshes) rayTargets.push(m);
  for(const b of bots){
    if(!b.alive || b.fake) continue;
    for(const m of b.parts) if(m.visible !== false) rayTargets.push(m);
  }
}
function castShot(origin, dir, maxDist){
  raycaster.set(origin, dir);
  raycaster.far = maxDist;
  const hits = raycaster.intersectObjects(rayTargets, false);
  return hits.length ? hits[0] : null;
}
function spawnTracer(from, to){
  const dist = from.distanceTo(to);
  if(dist < .2) return;
  const geo = new THREE.BoxGeometry(.03, .03, dist);
  const mat = new THREE.MeshBasicMaterial({ color:0xffe9a8, transparent:true, opacity:.9, fog:false });
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(from).add(to).multiplyScalar(.5);
  m.lookAt(to);
  scene.add(m);
  tracers.push({ m, t:.09 });
}
function updateTracers(dt){
  for(let i = tracers.length-1; i >= 0; i--){
    const tr = tracers[i]; tr.t -= dt;
    tr.m.material.opacity = Math.max(0, tr.t/.09) * .9;
    if(tr.t <= 0){ scene.remove(tr.m); tr.m.geometry.dispose(); tr.m.material.dispose(); tracers.splice(i,1); }
  }
}
function impactSpark(at){
  const s = new THREE.Mesh(new THREE.SphereGeometry(.05, 5, 4),
    new THREE.MeshBasicMaterial({ color:0xffd9a0, transparent:true, opacity:.9, fog:false }));
  s.position.copy(at); scene.add(s);
  let t = .2;
  const iv = setInterval(() => {
    t -= .05; s.scale.multiplyScalar(1.15);
    s.material.opacity = Math.max(0, t*4);
    if(t <= 0){ scene.remove(s); clearInterval(iv); }
  }, 50);
}

/* ===================== Viewmodel ===================== */
const vm = new THREE.Group();
camera.add(vm);
scene.add(camera);
const muzzleLight = new THREE.PointLight(0xffd9a0, 0, 7, 2);
muzzleLight.position.set(.2, -.15, -.7);
camera.add(muzzleLight);
let muzzleAnchor = new THREE.Object3D();
muzzleAnchor.position.set(.2, -.12, -.75);
camera.add(muzzleAnchor);

function buildViewModel(w){
  vm.clear();
  const def = WEAPONS[w];
  if(!def) return;
  const dark = L(0x1c2129), grip = L(0x2a2018);
  if(def.kind === "melee"){
    if(w === "fists"){
      const h1 = boxM(.09,.09,.12, L(0xd9a77c)); h1.position.set(.22,-.24,-.45);
      const h2 = boxM(.09,.09,.12, L(0xd9a77c)); h2.position.set(-.22,-.26,-.5);
      vm.add(h1,h2);
    } else {
      const blade = boxM(.04,.05,.42, L(0xc8d0dc)); blade.position.set(.24,-.2,-.5);
      const handle = boxM(.05,.12,.1, grip); handle.position.set(.24,-.26,-.32);
      vm.add(blade, handle);
    }
  } else if(def.kind === "throw"){
    const nade = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), L(0x3d4a33));
    nade.position.set(.24,-.24,-.5); vm.add(nade);
  } else if(def.slot === 2){
    const slide = boxM(.06,.07,.3, dark); slide.position.set(.24,-.22,-.48);
    const handle = boxM(.055,.15,.08, grip); handle.position.set(.24,-.31,-.4); handle.rotation.x = .25;
    const barrel = boxM(.03,.03,.1, L(0x0d0f12)); barrel.position.set(.24,-.205,-.66);
    vm.add(slide, handle, barrel);
  } else {
    const body = boxM(.07,.09,.6, dark); body.position.set(.24,-.23,-.55);
    const bbl = boxM(.035,.035,.3, L(0x0d0f12)); bbl.position.set(.24,-.21,-.95);
    const mag = boxM(.06,.16,.09, grip); mag.position.set(.24,-.33,-.5);
    vm.add(body, bbl, mag);
  }
}
function currentWeapon(){ const s = me.inv[me.sel]; return s ? s.w : "fists"; }
function weaponSlotDef(){ return WEAPONS[currentWeapon()]; }

/* ===================== Player actions ===================== */
function giveLoadout(actor, role, isPlayer){
  actor.inv = { 1:{w:"fists",mag:0}, 2:null, 3:null, 4:null };
  actor.reserve = {};
  const give = w => {
    const def = WEAPONS[w];
    if(def.slot === 1){ actor.inv[1] = { w, mag:0 }; return; }
    actor.inv[def.slot] = { w, mag:def.mag };
    if(def.ammo) actor.reserve[def.ammo] = Math.max(actor.reserve[def.ammo] || 0, START_AMMO[def.ammo]);
  };
  if(role === "traitor"){ SUBMODE.traitor.forEach(give); }
  else if(role === "sheriff"){ SUBMODE.sheriff.forEach(give); }
  else if(role === "police"){ give("pistol"); }
  if(!actor.inv[1]) actor.inv[1] = { w:"fists", mag:0 };
  // first selectable: prefer a real gun slot
  const order = actor.inv[2] ? [2,3,4,1] : actor.inv[3] ? [3,2,4,1] : actor.inv[4] ? [4,2,3,1] : [1];
  if(isPlayer){
    me.sel = order[0];
    if(role === "traitor") me.sel = actor.inv[1].w !== "fists" ? 1 : order[0];
    buildViewModel(currentWeapon());
  } else if(actor.inv[1].w !== "fists" && role === "traitor"){
    actor.weapon = actor.inv[1].w; // bot traitor leads with the bayonet
  } else {
    const s = actor.inv[2] || actor.inv[3];
    actor.weapon = s ? s.w : "fists";
  }
}
function resetMedical(actor, role){
  actor.limbs = freshLimbs(); actor.blood = 100; actor.pain = 0; actor.chestPower = 0;
  actor.collapsed = false; actor.down = false; actor.downT = 0;
  if(actor === me){
    me.supplies = { bandage:1, tourniquet:0, bloodbag:0, painkillers:0, splint:0 };
    me.medkits = 0;
    if(role === "sheriff" || role === "police"){
      me.medkits = Math.max(me.medkits, 1);
      me.supplies.bloodbag = 1; me.supplies.tourniquet = 1;
    }
    me.treatment = null;
  }
}

function startReload(){
  const def = weaponSlotDef();
  if(!def || def.kind !== "gun" || me.reloading || !me.alive || me.down) return;
  const slot = me.inv[me.sel];
  if(slot.mag >= def.mag) return;
  const reserve = me.reserve[def.ammo] || 0;
  if(reserve <= 0){ toast("No reserve ammo"); SFX.dry(); return; }
  me.reloading = true; me.reloadT = def.reload;
  SFX.reload();
}
function finishReload(){
  const def = weaponSlotDef(), slot = me.inv[me.sel];
  const need = def.mag - slot.mag;
  const take = Math.min(need, me.reserve[def.ammo] || 0);
  slot.mag += take; me.reserve[def.ammo] -= take;
  me.reloading = false;
}
function fire(){
  if(GAME.state !== "playing" || GAME.paused) return;
  if(!me.alive || me.down || me.fake) return;
  const def = weaponSlotDef();
  const now = performance.now()/1000;
  if(now - me.lastFire < def.cooldown) return;
  if(GAME.phase !== "active"){ toast("Roles assigned — wait for the round to start", 1.4); return; }
  const fc = canFireWithLimbs(me.limbs, currentWeapon());
  if(!fc.ok){ toast(fc.reason, 2); SFX.dry(); return; }
  me.lastFire = now;

  if(def.kind === "throw"){
    const slot = me.inv[me.sel];
    if(!slot){ SFX.dry(); return; }
    if(slot.mag <= 0){ SFX.dry(); return; }
    slot.mag--;
    SFX.throw();
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    grenades.push({
      pos:muzzleAnchor.getWorldPosition(new THREE.Vector3()),
      vel:dir.clone().multiplyScalar(11).add(new THREE.Vector3(0,3.2,0)),
      fuse:def.fuse, owner:me,
      mesh:(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.09,8,6), L(0x3d4a33));
        scene.add(m); return m; })(),
    });
    return;
  }
  if(def.kind === "melee"){
    SFX[def.sound] ? SFX[def.sound]() : SFX.punch();
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    const origin = camera.getWorldPosition(new THREE.Vector3());
    const h = castShot(origin, dir, def.range + .6);
    if(h && h.object.userData && h.object.userData.bot){
      const b = h.object.userData.bot;
      if(b.alive && !b.fake) applyHit(me, b, currentWeapon(), h.object.userData.zone, h.distance, 1);
    }
    GAME.shots++;
    return;
  }
  // guns
  const slot = me.inv[me.sel];
  if(!slot) return;
  if(slot.mag <= 0){
    SFX.dry();
    if((me.reserve[def.ammo] || 0) > 0) startReload();
    else toast("Out of ammo", 1.2);
    return;
  }
  slot.mag--;
  GAME.shots++;
  SFX[gunSound(currentWeapon())]();
  if(!def.silent) noiseCue(me, me.pos, false);
  muzzleLight.intensity = 4;
  vm.position.z += .05;
  me.recoil = clamp(me.recoil + (def.recoil === "high" ? .045 : .022), 0, .12);
  me.shake = clamp(me.shake + .1, 0, .4);

  const spread = def.spread * medicalSpread(me.limbs, me.blood, me.pain) * (me.ads ? .6 : 1);
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const baseDir = new THREE.Vector3(); camera.getWorldDirection(baseDir);
  const pellets = def.pellets || 1;
  for(let p = 0; p < pellets; p++){
    const dir = baseDir.clone();
    dir.x += rnd(-spread, spread); dir.y += rnd(-spread, spread); dir.z += rnd(-spread, spread);
    dir.normalize();
    const h = castShot(origin, dir, def.range);
    let endPt;
    if(h){
      endPt = h.point.clone();
      const ud = h.object.userData;
      if(ud && ud.bot && ud.bot.alive && !ud.bot.fake){
        applyHit(me, ud.bot, currentWeapon(), ud.zone, h.distance, 1);
      } else if(ud && ud.crate){
        damageCrate(ud.crate, def.body);
        impactSpark(h.point);
      } else {
        impactSpark(h.point);
      }
    } else {
      endPt = origin.clone().addScaledVector(dir, def.range);
    }
    spawnTracer(muzzleAnchor.getWorldPosition(new THREE.Vector3()), endPt);
  }
  if(slot.mag === 0 && (me.reserve[def.ammo] || 0) > 0) setTimeout(() => { if(me.alive) startReload(); }, 250);
}
function damageCrate(k, dmg){
  if(!k.alive) return;
  k.hp -= dmg;
  if(k.hp <= 0){
    k.alive = false;
    k.mesh.visible = false;
    const i = worldMeshes.indexOf(k.mesh); if(i >= 0) worldMeshes.splice(i,1);
    SFX.crate();
    spawnLootAt(k.x, k.z, true);
  }
}
function throwGrenadeUpdate(dt){
  for(let i = grenades.length-1; i >= 0; i--){
    const g = grenades[i];
    g.fuse -= dt;    g.vel.y -= GRAVITY * dt;
    const nx = g.pos.x + g.vel.x*dt, nz = g.pos.z + g.vel.z*dt, ny = g.pos.y + g.vel.y*dt;
    if(ny < .09){ g.pos.y = .09; g.vel.y = -g.vel.y * .35; g.vel.x *= .7; g.vel.z *= .7; }
    else g.pos.y = ny;
    const c = Math.floor(nx/CELL), r = Math.floor(nz/CELL);
    if(blockedAt(nx, nz, .1) && ny > .1){ g.vel.x = -g.vel.x*.4; g.vel.z = -g.vel.z*.4; }
    else { g.pos.x = nx; g.pos.z = nz; }
    g.mesh.position.copy(g.pos);
    if(g.fuse <= 0){
      explode(g);
      scene.remove(g.mesh);
      grenades.splice(i,1);
    }
  }
}
function explode(g){
  SFX.explosion();
  const flash = new THREE.PointLight(0xffa040, 30, 16, 2);
  flash.position.copy(g.pos); scene.add(flash);
  setTimeout(() => scene.remove(flash), 180);
  for(const actor of [me, ...bots]){
    if(!actor.alive) continue;
    const d = Math.hypot(actor.pos.x - g.pos.x, actor.pos.z - g.pos.z);
    if(d > (WEAPONS.grenade.radius || 6.5)) continue;
    if(losBlocked(g.pos, actor.pos)) continue;
    const zone = d < 2 ? "chest" : zoneRoll();
    applyHit(g.owner, actor, "grenade", zone, d, 1);
  }
  noiseCue(g.owner, g.pos, false);
}

/* ===================== Interactions ===================== */
function nearestInteract(){
  let best = null, bd = USE_RANGE;
  for(const d of doors){
    const dist = Math.hypot(d.cx - me.pos.x, d.cz - me.pos.z);
    if(dist < bd){ bd = dist; best = { type:"door", d }; }
  }
  for(const it of items){
    const dist = Math.hypot(it.x - me.pos.x, it.z - me.pos.z);
    if(dist < bd){ bd = dist; best = { type:"item", it }; }
  }
  for(const b of bodies){
    const dist = Math.hypot(b.bot.pos.x - me.pos.x, b.bot.pos.z - me.pos.z);
    if(dist < bd){ bd = dist; best = { type:"body", b }; }
  }
  return best;
}
function interactLabel(t){
  if(!t) return null;
  if(t.type === "door") return `<b>[E]</b> ${t.d.open ? "Close" : "Open"} door`;
  if(t.type === "item") return `<b>[E]</b> Pick up ${itemLabel(t.it)}`;
  if(t.type === "body") return `<b>[E]</b> Search body — ${t.b.bot.name}`;
  return null;
}
function doInteract(){
  const t = nearestInteract();
  if(!t) return;
  if(t.type === "door"){
    t.d.open = !t.d.open;
    t.d.group.rotation.y = t.d.open ? (t.d.axis === "x" ? -Math.PI/2 : Math.PI/2) : 0;
    SFX.door();
  } else if(t.type === "item"){
    pickup(t.it);
  } else if(t.type === "body"){
    const b = t.b;
    const traitorKit = ["knife","silenced_pistol","grenade"].includes(b.weapon);
    const info = `${b.bot.name} — killed by ${weaponName(b.weapon)}${traitorKit ? " · traitor loadout" : ""}`;
    toast(info, 3.5);
    feed(`Body searched: ${b.bot.name}`, "info");
    SFX.pickup();
  }
}
function itemLabel(it){
  if(it.kind === "weapon") return weaponName(it.w);
  if(it.kind === "ammo") return `Ammo · ${AMMO_LABEL[it.ammoType]}`;
  if(it.kind === "medkit") return "Trauma kit";
  if(it.kind === "armor") return "Body armor";
  return "item";
}
function makeLabelSprite(text, color){
  const c = document.createElement("canvas"); c.width = 512; c.height = 64;
  const ctx = c.getContext("2d");
  ctx.font = "bold 34px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.shadowColor = "black"; ctx.shadowBlur = 5;
  ctx.fillStyle = color; ctx.fillText(text, 256, 32);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map:new THREE.CanvasTexture(c), transparent:true }));
  sp.scale.set(2.4, .3, 1);
  return sp;
}
function spawnItem(kind, x, z, extra = {}){
  let mesh, color = "#e4e4e7", label;
  const g = new THREE.Group();
  if(kind === "weapon"){
    const def = WEAPONS[extra.w];
    mesh = boxM(.5, .1, .14, L(0x2b333d));
    color = "#fde68a"; label = def.name;
    if(def.slot === 3) mesh.scale.z = 2.2;
  } else if(kind === "ammo"){
    mesh = boxM(.34, .2, .26, L(0x1f5f3a)); color = "#86efac"; label = `AMMO · ${AMMO_LABEL[extra.ammoType]}`;
  } else if(kind === "medkit"){
    mesh = boxM(.36, .22, .3, L(0xe8e8e8)); color = "#fca5a5"; label = "TRAUMA KIT";
    const cross = boxM(.2,.06,.02, L(0xdc2626)); cross.position.z = .16; g.add(cross);
  } else {
    mesh = boxM(.3, .4, .2, L(0x38bdf8)); color = "#bae6fd"; label = "BODY ARMOR";
  }
  mesh.position.y = .12; g.add(mesh);
  const tag = makeLabelSprite(label, color);
  tag.position.y = .75; g.add(tag);
  g.position.set(x, 0, z);
  scene.add(g);
  const it = { kind, x, z, mesh:g, phase:rnd(0,6), ...extra };
  items.push(it);
  return it;
}
function spawnLootAt(x, z, fromCrate = false){
  const r = Math.random();
  if(r < (fromCrate ? .55 : .40)) return spawnItem("weapon", x, z, { w:pick(LOOT_WEAPONS) });
  if(r < (fromCrate ? 1.0 : .75)){
    const types = Object.keys(me.reserve).length ? Object.keys(me.reserve) : ["pistol"];
    return spawnItem("ammo", x, z, { ammoType:chance(.7) ? "pistol" : pick(AMMO_TYPES) });
  }
  if(r < (fromCrate ? 1.0 : .87)) return spawnItem("medkit", x, z);
  return spawnItem("armor", x, z);
}
function removeItem(it){
  scene.remove(it.mesh);
  const i = items.indexOf(it); if(i >= 0) items.splice(i,1);
}
function pickup(it){
  if(it.kind === "weapon"){
    const def = WEAPONS[it.w];
    const cur = me.inv[def.slot];
    if(def.slot === 4){
      if(cur && cur.w === "grenade"){ cur.mag = Math.min(6, cur.mag + def.mag); }
      else if(!cur){ me.inv[4] = { w:"grenade", mag:def.mag }; }
      else { dropCurrent(); me.inv[4] = { w:"grenade", mag:def.mag }; }
    } else if(cur && cur.w === it.w){
      const need = def.mag - cur.mag;
      if(need > 0){ cur.mag = def.mag; }
      const am = def.ammo;
      if(am) me.reserve[am] = (me.reserve[am] || 0) + AMMO_BOX[am];
      toast(`${def.name} — topped up`, 1.5);
      removeItem(it); SFX.pickup(); return;
    } else {
      if(cur) dropCurrent();
      me.inv[def.slot] = { w:it.w, mag:def.mag };
      if(def.ammo) me.reserve[def.ammo] = Math.max(me.reserve[def.ammo] || 0, START_AMMO[def.ammo]);
      me.sel = def.slot;
      buildViewModel(it.w);
    }
    toast(`Picked up ${def.name}`, 1.6);
  } else if(it.kind === "ammo"){
    const am = it.ammoType;
    me.reserve[am] = (me.reserve[am] || 0) + AMMO_BOX[am];
    toast(`+${AMMO_BOX[am]} ${AMMO_LABEL[am]}`, 1.4);
  } else if(it.kind === "medkit"){
    if(me.medkits >= MAX_MEDKITS){ toast("Trauma kit satchel full"); SFX.pickup(); removeItem(it); return; }
    me.medkits++;
    toast(`Trauma kit (${me.medkits}/${MAX_MEDKITS})`, 1.4);
  } else if(it.kind === "armor"){
    if(me.armor >= MAX_ARMOR){ toast("Armor already at maximum"); SFX.pickup(); removeItem(it); return; }
    me.armor = MAX_ARMOR;
    toast(`Body armor equipped (${MAX_ARMOR})`, 1.5);
  }
  SFX.pickup();
  removeItem(it);
}
function dropCurrent(){
  const slot = me.inv[me.sel];
  if(!slot || me.sel === 1 && slot.w === "fists") return;
  const def = WEAPONS[slot.w];
  const fwd = new THREE.Vector3(-Math.sin(me.yaw), 0, -Math.cos(me.yaw));
  spawnItem("weapon", clamp(me.pos.x + fwd.x*1.2, 1, worldW-1), clamp(me.pos.z + fwd.z*1.2, 1, worldD-1), { w:slot.w });
  me.inv[me.sel] = null;
  me.reloading = false;
  const order = [2,3,4,1].filter(s => me.inv[s]);
  me.sel = order[0] || 1;
  buildViewModel(currentWeapon());
  toast(`Dropped ${def.name}`, 1.2);
}
function checkPulse(){
  if(!me.alive) return;
  let best = null, bd = USE_RANGE;
  const all = [...bots, ...(me.alive && me.down ? [] : [])];
  for(const b of bots){
    const d = Math.hypot(b.pos.x - me.pos.x, b.pos.z - me.pos.z);
    if(d < bd){ bd = d; best = b; }
  }
  if(!best){ toast("Nothing in reach"); return; }
  if(!best.alive) toast(`${best.name} — no pulse · dead for a while`);
  else if(best.down) toast(`${best.name} — weak pulse · needs treatment`);
  else toast(`${best.name} — pulse steady (${Math.round(best.hp)} hp, ${medicalSummary(best.limbs, best.blood)})`);
}

/* ===================== Treatments ===================== */
function startTreatment(item){
  if(!me.alive || me.treatment) return;
  const defs = MEDICAL_DEFS[item];
  const has = item === "medkit" ? me.medkits > 0 : (me.supplies[item] || 0) > 0;
  if(!has){ toast(`No ${defs.name.toLowerCase()} left`); return; }
  // pre-checks
  if(item === "bandage"){
    const ok = BODY_PARTS.some(p => { const l = me.limbs[p]; return l.bleed > 0 && !l.bandaged && !l.missing; });
    if(!ok){ toast("No open wound to bandage"); return; }
  }
  if(item === "tourniquet"){
    const ok = ["left_arm","right_arm","left_leg","right_leg"].some(p => { const l = me.limbs[p]; return l.bleed > 0 && !l.tourniquet && !l.missing; });
    if(!ok){ toast("No limb bleeding needs a tourniquet"); return; }
  }
  if(item === "bloodbag"){ if(me.blood >= 100){ toast("Blood volume already full"); return; } }
  if(item === "painkillers"){ if(me.pain <= 0){ toast("You are not in pain"); return; } }
  if(item === "splint"){
    const ok = ["left_leg","right_leg","right_arm","left_arm"].some(p => { const l = me.limbs[p]; return l.broken && !l.splinted && !l.missing; });
    if(!ok){ toast("No fracture to splint"); return; }
  }
  if(item === "cpr"){
    const target = bots.find(b => b.down && b.alive && Math.hypot(b.pos.x-me.pos.x, b.pos.z-me.pos.z) < USE_RANGE);
    if(!target){ toast("No unconscious patient in reach"); return; }
    me.treatment = { item, target, total:defs.duration*1000, left:defs.duration*1000 };
    return;
  }
  me.treatment = { item, target:null, total:defs.duration*1000, left:defs.duration*1000 };
}
function cancelTreatment(msg){
  if(!me.treatment) return;
  me.treatment = null;
  if(msg) toast(msg, 1.4);
}
function completeTreatment(){
  const t = me.treatment; if(!t) return;
  const item = t.item;
  if(item === "bandage"){
    const part = worstLimb(me.limbs);
    const l = me.limbs[part];
    l.bandaged = true; l.hp = Math.min(100, l.hp + 10);
    toast(`Bandaged ${BODY_PART_LABEL[part].toLowerCase()}`, 1.6);
  } else if(item === "tourniquet"){
    const cands = ["left_arm","right_arm","left_leg","right_leg"].filter(p => me.limbs[p].bleed > 0 && !me.limbs[p].tourniquet && !me.limbs[p].missing);
    const part = cands[0] || worstLimb(me.limbs);
    me.limbs[part].tourniquet = true;
    me.pain = clamp(me.pain + 10, 0, 100);
    toast(`Tourniquet applied — ${BODY_PART_LABEL[part].toLowerCase()}`, 1.6);
  } else if(item === "bloodbag"){
    me.blood = Math.min(100, me.blood + 30);
    me.pain = Math.max(0, me.pain - 10);
    toast("Blood bag administered (+30 blood)", 1.6);
  } else if(item === "painkillers"){
    me.pain = Math.max(0, me.pain - 45);
    toast("Painkillers taken", 1.4);
  } else if(item === "splint"){
    const part = worstLimb(me.limbs, true);
    me.limbs[part].splinted = true;
    toast(`Splint applied — ${BODY_PART_LABEL[part].toLowerCase()}`, 1.6);
  } else if(item === "medkit"){
    me.medkits--;
    me.hp = Math.min(MAX_HP, me.hp + MEDKIT_HEAL);
    for(const p of BODY_PARTS){
      const l = me.limbs[p];
      l.hp = Math.min(100, l.hp + 50);
      if(l.broken && !l.missing) l.splinted = true;
    }
    const bleedPart = BODY_PARTS.find(p => me.limbs[p].bleed > 0 && !me.limbs[p].missing);
    if(bleedPart) me.limbs[bleedPart].bandaged = true;
    toast("Trauma kit applied", 1.8);
    if(me.collapsed && me.hp > COLLAPSE_RECOVER_HP) standUp("You force yourself back up");
  } else if(item === "cpr"){
    if(t.target && t.target.down && t.target.alive){
      reviveActor(t.target);
      feed(`You revived ${t.target.name} with CPR`, "good");
      toast(`${t.target.name} revived`, 1.8);
    } else toast("Patient is gone");
  }
  if(item !== "medkit" && item !== "cpr" && me.supplies[item] != null) me.supplies[item]--;
  me.treatment = null;
}
function standUp(msg){
  me.collapsed = false; me.downT = 0;
  if(msg) toast(msg, 2);
}
function updateTreatment(dt){
  if(!me.treatment) return;
  if(!me.alive){ me.treatment = null; return; }
  if(me.moving || me.ads){ cancelTreatment("Treatment interrupted"); return; }
  if(me.treatment.item === "cpr" && (!me.treatment.target || !me.treatment.target.down || !me.treatment.target.alive)){
    cancelTreatment("Patient is gone"); return;
  }
  me.treatment.left -= dt * 1000;
  if(me.treatment.left <= 0) completeTreatment();
}

/* ===================== Radar / fake / player update ===================== */
function activateRadar(){
  if(me.radarCharges <= 0){ toast("No radar charges left"); return; }
  if(me.radarLeft > 0) return;
  me.radarCharges--; me.radarLeft = 6;
  SFX.radar();
  toast("Traitor radar online", 1.4);
}
function toggleFake(){
  if(!me.alive || me.collapsed) return;
  me.fake = !me.fake;
  toast(me.fake ? "Playing dead" : "You stand up", 1.3);
}
const keys = new Set();
let mouseDown = false;

function updatePlayer(dt){
  me.moving = false;
  const wantMove = keys.has("KeyW") || keys.has("KeyS") || keys.has("KeyA") || keys.has("KeyD");
  const crawling = isCrawling(me.limbs);
  me.crouch = keys.has("ControlLeft") || keys.has("ControlRight") || keys.has("KeyC") || crawling;

  if(me.alive && !me.down && !me.fake && GAME.phase !== "ended"){
    const fwd = (keys.has("KeyW")?1:0) - (keys.has("KeyS")?1:0);
    const str = (keys.has("KeyD")?1:0) - (keys.has("KeyA")?1:0);
    const sprint = (keys.has("ShiftLeft")||keys.has("ShiftRight")) && fwd > 0 && canSprintWithLimbs(me.limbs) && !me.ads;
    let base = crawling ? CRAWL_SPEED : me.crouch ? CROUCH_SPEED : (sprint ? SPRINT_SPEED : WALK_SPEED);
    let speed = base * medicalSpeed(me.limbs, me.blood, me.pain);
    if(me.treatment) speed *= .4;
    const sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
    let vx = -sin*fwd + cos*str, vz = -cos*fwd - sin*str;
    const vl = Math.hypot(vx, vz);
    if(vl > 0){
      vx /= vl; vz /= vl;
      if(me.treatment && wantMove) cancelTreatment("Treatment interrupted");
      me.pos.x += vx * speed * dt;
      me.pos.z += vz * speed * dt;
      me.moving = true;
      resolveCircle(me.pos, PLAYER_R);
      // auto-open doors in the way
      for(const d of doors){
        if(d.open) continue;
        if(Math.hypot(d.cx - me.pos.x, d.cz - me.pos.z) < 1.4){ doInteractDoor(d); }
      }
    }
    if(keys.has("Space") && me.grounded && !crawling){ me.vel.y = JUMP_VEL; me.grounded = false; }
    if(!me.grounded){
      me.vel.y -= GRAVITY * dt;
      me.pos.y += me.vel.y * dt;
      if(me.pos.y <= 0){ me.pos.y = 0; me.vel.y = 0; me.grounded = true; }
    } else me.pos.y = 0;
    if(me.moving) me.bob += dt * (sprint ? 11 : 8.5); else me.bob *= .9;
  } else {
    me.vel.set(0,0,0);
  }

  // medical ticks
  if(me.alive && GAME.phase === "active"){
    const bleedRate = bleedingRate(me.limbs);
    if(bleedRate > 0){
      me.blood = Math.max(0, me.blood - bleedRate * dt);
      if(me.blood <= 0){ killActor(me, "bloodloss", me.lastAttacker || null, "bled out"); }
    }
    me.pain = Math.max(0, me.pain - .3 * dt);
    if(me.down){
      me.downT -= dt * 1000;
      if(me.downT <= 0){ killActor(me, "bloodloss", null, "bled out before treatment"); }
      // friendly bot rescues a collapsed player
      const ally = bots.find(b => b.alive && !b.down && (b.role === "innocent" || b.role === "sheriff" || b.role === "police") &&
        Math.hypot(b.pos.x - me.pos.x, b.pos.z - me.pos.z) < 2.6);
      if(ally){
        ally.allyT += dt;
        if(ally.allyT > 3.2){
          ally.allyT = 0;
          reviveActor(me);
          feed(`${ally.name} treated your wounds`, "good");
          toast(`${ally.name} got you back on your feet`, 2.2);
        }
      } else { for(const b of bots) b.allyT = 0; }
    }
  }
  // camera
  const eye = me.fake || (me.alive && me.down) ? CRAWL_EYE_H : me.crouch ? CROUCH_EYE_H : EYE_H;
  const bobY = me.moving ? Math.sin(me.bob)*.035 : 0;
  camera.position.set(me.pos.x, me.pos.y + eye + bobY, me.pos.z);
  camera.rotation.y = me.yaw;
  camera.rotation.x = clamp(me.pitch + me.recoil, -1.5, 1.5);
  if(me.shake > .005){
    camera.rotation.z = rnd(-1,1) * me.shake * .05;
    me.shake = Math.max(0, me.shake - dt*2.2);
  } else camera.rotation.z = 0;
  me.recoil *= Math.pow(.0001, dt);
  me.dmgFlash = Math.max(0, me.dmgFlash - dt*.55);
  me.painFlash = Math.max(0, me.painFlash - dt*.3);
  // ADS fov
  const def = weaponSlotDef();
  const adsT = me.ads && def && def.kind === "gun" && !me.fake && !me.down ? (def.slot === 3 ? 55 : 62) : 78;
  camera.fov += (adsT - camera.fov) * Math.min(1, dt*10);
  camera.updateProjectionMatrix();
  // viewmodel
  const showVM = me.alive && !me.down && !me.fake;
  vm.visible = showVM;
  if(showVM){
    const tx = me.ads ? 0 : .0, ty = me.ads ? -.16 : -.02, tz = me.ads ? (def.slot===3?-.42:-.44) : -.46;
    vm.position.x += (tx + (me.ads?0:.0) - vm.position.x) * Math.min(1, dt*14);
    vm.position.y += (ty + (me.moving?Math.sin(me.bob)*.01:0) - vm.position.y) * Math.min(1, dt*14);
    vm.position.z += (tz - vm.position.z) * Math.min(1, dt*14);
    if(me.reloading){
      const def2 = weaponSlotDef();
      const p = 1 - clamp(me.reloadT / def2.reload, 0, 1);
      vm.rotation.x = Math.sin(p * Math.PI) * .9;
      vm.position.y -= Math.sin(p * Math.PI) * .1;
    } else vm.rotation.x *= .85;
  }
  muzzleLight.intensity *= Math.pow(.000001, dt);
  // reload timer
  if(me.reloading){
    me.reloadT -= dt;
    if(me.reloadT <= 0) finishReload();
  }
  // radar
  if(me.radarLeft > 0) me.radarLeft -= dt;
  // firing
  if(mouseDown){
    const d = weaponSlotDef();
    if(d && (d.auto || !me.fireEdge)) fire();
    me.fireEdge = false;
  }
}
function doInteractDoor(d){
  d.open = !d.open;
  d.group.rotation.y = d.open ? (d.axis === "x" ? -Math.PI/2 : Math.PI/2) : 0;
  SFX.door();
}

/* ===================== Bot AI ===================== */
function botCell(b){ return { c:clamp(Math.floor(b.pos.x/CELL),0,MAP_W-1), r:clamp(Math.floor(b.pos.z/CELL),0,MAP_H-1) }; }
function bfsPath(from, to){
  const key = (c,r) => r*MAP_W + c;
  const prev = new Int32Array(MAP_W*MAP_H).fill(-1);
  const seen = new Uint8Array(MAP_W*MAP_H);
  const q = [key(from.c, from.r)];
  seen[q[0]] = 1;
  const goal = key(to.c, to.r);
  let head = 0;
  while(head < q.length){
    const cur = q[head++];
    if(cur === goal) break;
    const c = cur % MAP_W, r = (cur / MAP_W) | 0;
    const nb = [[c+1,r],[c-1,r],[c,r+1],[c,r-1]];
    for(const [nc,nr] of nb){
      if(!cellWalkable(nc,nr)) continue;
      const nk = key(nc,nr);
      if(seen[nk]) continue;
      // doors are passable; do not path through closed doors of other rooms? allow all
      seen[nk] = 1; prev[nk] = cur; q.push(nk);
    }
  }
  if(!seen[goal]) return null;
  const path = [];
  let cur = goal;
  while(cur !== -1 && cur !== q[0]){
    const c = cur % MAP_W, r = (cur / MAP_W) | 0;
    path.push(cellCenter(c,r));
    cur = prev[cur];
  }
  path.reverse();
  return path;
}
function randomWalkable(){
  for(let i = 0; i < 40; i++){
    const c = Math.floor(Math.random()*MAP_W), r = Math.floor(Math.random()*MAP_H);
    if(cellWalkable(c,r)) return { c, r };
  }
  return { c:1, r:1 };
}
function planPath(bot, targetPos){
  const from = botCell(bot);
  const to = { c:clamp(Math.floor(targetPos.x/CELL),0,MAP_W-1), r:clamp(Math.floor(targetPos.z/CELL),0,MAP_H-1) };
  if(!cellWalkable(to.c, to.r)){
    // find nearest walkable
    let best = null, bd = 1e9;
    for(let r = 0; r < MAP_H; r++) for(let c = 0; c < MAP_W; c++){
      if(!cellWalkable(c,r)) continue;
      const d = Math.hypot(c-to.c, r-to.r);
      if(d < bd){ bd = d; best = { c,r }; }
    }
    if(!best) return null;
    return bfsPath(from, best);
  }
  return bfsPath(from, to);
}
function moveBot(bot, targetPos, speed, dt){
  bot.replan -= dt;
  if(!bot.path || bot.replan <= 0 || bot.pathI >= bot.path.length){
    bot.path = planPath(bot, targetPos);
    bot.pathI = 0;
    bot.replan = 1.2;
  }
  if(!bot.path || bot.pathI >= bot.path.length) return false;
  let wp = bot.path[bot.pathI];
  // auto-open doors along the way
  const dc = Math.floor(wp.x/CELL), dr = Math.floor(wp.z/CELL);
  const d = doorAt(dc, dr);
  if(d && !d.open && Math.hypot(wp.x-bot.pos.x, wp.z-bot.pos.z) < 2.2) doInteractDoor(d);
  const dx = wp.x - bot.pos.x, dz = wp.z - bot.pos.z;
  const dist = Math.hypot(dx, dz);
  if(dist < .45){
    bot.pathI++;
    return true;
  }
  const before = bot.pos.clone();
  bot.pos.x += dx/dist * speed * dt;
  bot.pos.z += dz/dist * speed * dt;
  resolveCircle(bot.pos, PLAYER_R);
  bot.yaw = Math.atan2(dx, dz);
  if(bot.pos.distanceTo(before) < speed*dt*.3){ bot.replan = 0; } // stuck
  return true;
}
function botWalkAnim(bot, dt, speed){
  bot.phase += dt * speed * 3.1;
  const s = Math.sin(bot.phase) * .55;
  bot.legL.rotation.x = s; bot.legR.rotation.x = -s;
  bot.armL.rotation.x = -s * .8;
  if(bot.attackCd > .35) bot.armR.rotation.x = -2.0;
  else bot.armR.rotation.x = s * .8;
}
function botShoot(bot, target, dist){
  const def = WEAPONS[bot.weapon];
  if(!def || def.kind !== "gun") return false;
  bot.fireCd = def.cooldown * rnd(1.6, 3.2) + rnd(.2,.6);
  SFX[gunSound(bot.weapon)]();
  const from = bot.pos.clone().add(new THREE.Vector3(0, 1.4, 0));
  const to = target.pos.clone().add(new THREE.Vector3(0, rnd(.6, 1.6), 0));
  const accuracy = clamp(.72 - dist*.018, .16, .75);
  const hit = chance(accuracy);
  if(!hit) to.add(new THREE.Vector3(rnd(-1.5,1.5), rnd(-.5,1.5), rnd(-1.5,1.5)));
  spawnTracer(from, to);
  if(hit) applyHit(bot, target, bot.weapon, zoneRoll(), dist, 1);
  else noiseCue(bot, bot.pos, !def.silent);
  return true;
}
function notifyGunNoise(bot, at){
  for(const b of bots){
    if(!b.alive || b === bot) continue;
    const d = Math.hypot(b.pos.x - at.x, b.pos.z - at.z);
    if(d > 22) continue;
    if((b.role === "sheriff") && b.hostile == null){
      b.suspect = bot; b.hearAt = at.clone(); b.hearT = 10;
    } else if(b.role === "innocent"){
      b.panicT = Math.max(b.panicT, 3); b.fleeFrom = at.clone();
    }
  }
  if(me.alive && !me.fake){
    const dx = at.x - me.pos.x, dz = at.z - me.pos.z;
    if(Math.hypot(dx,dz) < 30){
      const ang = Math.atan2(dx, -dz) - me.yaw;
      const dirs = ["ahead","ahead-right","right","behind-right","behind","behind-left","left","ahead-left"];
      const idx = ((Math.round(((ang + Math.PI)/(Math.PI*2))*8)) % 8 + 8) % 8;
      toast(`Gunfire — ${dirs[idx]}`, 1.2);
    }
  }
}
function actorPos(a){ return a === me ? me.pos : a.pos; }
function actorAlive(a){ return a === me ? me.alive : a.alive; }
function actorDown(a){ return a === me ? me.down : a.down; }
function actorName(a){ return a === me ? me.alias : a.name; }
function goodTeam(a){ const r = a === me ? me.role : a.role; return r === "innocent" || r === "sheriff" || r === "police"; }

function traitorPickPrey(bot){
  const cands = [];
  const pool = [me, ...bots];
  for(const p of pool){
    if(p === bot) continue;
    if(!actorAlive(p) || actorDown(p)) continue;
    if(p.fake) continue;
    if(!(p === me ? me.role !== "traitor" : p.role !== "traitor")) continue;
    // isolation: no other good actor within 9m of the prey (traitor itself excluded)
    let isolated = true;
    for(const o of pool){
      if(o === p || o === bot) continue;
      if(!actorAlive(o) || o.fake) continue;
      const goodOther = o === me ? me.role !== "traitor" : o.role !== "traitor";
      if(!goodOther) continue;
      if(Math.hypot(actorPos(o).x - actorPos(p).x, actorPos(o).z - actorPos(p).z) < 9){ isolated = false; break; }
    }
    if(isolated){
      const d = Math.hypot(actorPos(p).x - bot.pos.x, actorPos(p).z - bot.pos.z);
      cands.push({ p, d });
    }
  }
  cands.sort((a,b) => a.d - b.d);
  return cands.length ? cands[0].p : null;
}
function hasWitness(bot, victimActor){
  const vp = actorPos(victimActor);
  for(const b of bots){
    if(!b.alive || b === bot || b === victimActor || b.fake) continue;
    const d = Math.hypot(b.pos.x - vp.x, b.pos.z - vp.z);
    if(d < 12 && !losBlocked(b.pos, vp)) return true;
  }
  if(me !== victimActor && me.alive && !me.fake){
    const d = Math.hypot(me.pos.x - vp.x, me.pos.z - vp.z);
    if(d < 12 && !losBlocked(me.pos, vp)) return true;
  }
  return false;
}
function updateBot(bot, dt){
  if(!bot.alive){
    if(bot.deathT < 1){
      bot.deathT = Math.min(1, bot.deathT + dt*3.5);
      bot.group.rotation.x = -Math.PI/2 * bot.deathT;
    }
    return;
  }
  bot.attackCd -= dt; bot.fireCd -= dt; bot.think -= dt; bot.hearT -= dt;
  if(bot.witnessFeedT > 0) bot.witnessFeedT -= 0;

  if(bot.down){
    bot.downT -= dt*1000;
    if(bot.downT <= 0){ killActor(bot, "bloodloss", bot.lastKiller || null, "bled out"); }
    return;
  }

  const speed0 = WALK_SPEED;
  let moved = false;

  if(GAME.phase === "prep"){
    // wander only
    if(bot.think <= 0){
      bot.think = rnd(3,6);
      const wc = randomWalkable(); bot.wanderTarget = cellCenter(wc.c, wc.r);
      bot.path = planPath(bot, bot.wanderTarget); bot.pathI = 0; bot.replan = 2;
    }
    moved = moveBot(bot, bot.wanderTarget || bot.pos, speed0*.75, dt);
    botWalkAnim(bot, dt, moved ? speed0*.75 : 0);
    bot.group.position.copy(bot.pos);
    return;
  }
  if(GAME.phase !== "active"){ bot.group.position.copy(bot.pos); return; }

  const panic = bot.panicT > 0;
  if(panic) bot.panicT -= dt;

  // ---- role logic ----
  let moveTarget = null, speed = speed0, engageTarget = null;

  if(bot.role === "traitor"){
    // fight known hostiles
    if(bot.hostile && actorAlive(bot.hostile) && !actorDown(bot.hostile)){
      engageTarget = bot.hostile;
      const tp = actorPos(engageTarget);
      const dist = Math.hypot(tp.x - bot.pos.x, tp.z - bot.pos.z);
      const vis = !losBlocked(bot.pos, tp);
      if(vis && bot.attackCd <= 0){
        const def = WEAPONS[bot.weapon];
        if(dist <= (def.kind === "melee" ? def.range + .3 : 26)){
          bot.attackCd = def.cooldown * rnd(1.4, 2.4);
          if(def.kind === "melee"){
            const from = bot.pos.clone().add(new THREE.Vector3(0,1.3,0));
            const to = tp.clone().add(new THREE.Vector3(0, rnd(.8,1.5), 0));
            spawnTracer(from, to);
            applyHit(bot, engageTarget, bot.weapon, dist < 1.4 ? zoneRoll() : "chest", dist, 1);
            SFX.stab();
          } else {
            botShoot(bot, engageTarget, dist);
          }
        }
      }
      if(!(vis && dist < 20)) moveTarget = tp;
      else if(dist > (WEAPONS[bot.weapon].kind === "melee" ? 1.5 : 7)) moveTarget = tp;
    } else {
      // stealth hunting
      if(bot.think <= 0){
        bot.think = rnd(1.5, 3);
        bot.prey = traitorPickPrey(bot);
      }
      const prey = bot.prey;
      if(prey && actorAlive(prey) && !actorDown(prey) && !prey.fake){
        const tp = actorPos(prey);
        const dist = Math.hypot(tp.x - bot.pos.x, tp.z - bot.pos.z);
        const vis = !losBlocked(bot.pos, tp);
        if(vis && !hasWitness(bot, prey) && bot.attackCd <= 0){
          const def = WEAPONS[bot.weapon];
          if(dist <= (def.kind === "melee" ? def.range + .3 : 26)){
            bot.attackCd = def.cooldown * rnd(1.5, 2.6);
            if(def.kind === "melee"){
              const from = bot.pos.clone().add(new THREE.Vector3(0,1.3,0));
              const to = tp.clone().add(new THREE.Vector3(0, rnd(.8,1.5), 0));
              spawnTracer(from, to);
              applyHit(bot, prey, bot.weapon, zoneRoll(), dist, 1);
              SFX.stab();
            } else {
              botShoot(bot, prey, dist);
            }
          } else if(dist > 1.6) moveTarget = tp;
        } else if(vis && hasWitness(bot, prey)){
          // pretend: drift near the group
          moveTarget = null;
        } else if(dist > 2) moveTarget = tp;
      } else {
        // pretend wander near a good actor
        if(bot.think <= 0 || !bot.pretendTarget || !actorAlive(bot.pretendTarget)){
          bot.think = rnd(3,6);
          const pool = [me, ...bots].filter(a => a !== bot && actorAlive(a) && !a.fake &&
            (a === me ? me.role !== "traitor" : a.role !== "traitor"));
          bot.pretendTarget = pool.length ? pick(pool) : null;
        }
        if(bot.pretendTarget){
          const tp = actorPos(bot.pretendTarget);
          const dist = Math.hypot(tp.x - bot.pos.x, tp.z - bot.pos.z);
          if(dist > 13){
            const away = { x:tp.x + (bot.pos.x-tp.x)*.6, z:tp.z + (bot.pos.z-tp.z)*.6 };
            moveTarget = away;
          } else { // loiter: pick a spot near
            if(bot.think <= 0){
              bot.think = rnd(2,4);
              bot.loiter = { x:clamp(tp.x + rnd(-8,8), 1, worldW-1), z:clamp(tp.z + rnd(-8,8), 1, worldD-1) };
            }
            moveTarget = bot.loiter || tp;
          }
        } else moveTarget = null;
      }
    }
  } else if(bot.role === "sheriff" || bot.role === "police"){
    let target = bot.hostile;
    if(bot.role === "police"){
      // dispatch tip: know the traitor
      if(!target || !actorAlive(target)){
        const tr = [me, ...bots].find(a => a !== bot && (a === me ? me.role === "traitor" : a.role === "traitor") && actorAlive(a));
        target = bot.hostile = tr || null;
      }
    }
    if(bot.suspect && bot.hearT > 0 && !target){
      // investigate gunfire
      if(bot.hearAt){
        const d = Math.hypot(bot.hearAt.x - bot.pos.x, bot.hearAt.z - bot.pos.z);
        if(d < 4 || (bot.suspect && actorAlive(bot.suspect) &&
            Math.hypot(actorPos(bot.suspect).x - bot.pos.x, actorPos(bot.suspect).z - bot.pos.z) < 14 &&
            !losBlocked(bot.pos, actorPos(bot.suspect)))){
          if(actorAlive(bot.suspect)){
            bot.hostile = bot.suspect;
            feed(`${bot.name} has a suspect in their sights!`, "info");
          }
          bot.hearAt = null;
        } else moveTarget = bot.hearAt;
      }
      target = bot.hostile;
    }
    if(target && actorAlive(target) && !actorDown(target)){
      const tp = actorPos(target);
      const dist = Math.hypot(tp.x - bot.pos.x, tp.z - bot.pos.z);
      const vis = !losBlocked(bot.pos, tp);
      if(vis && bot.fireCd <= 0 && dist < 26){
        if(botShoot(bot, target, dist)) { /* fired */ }
      }
      if(!(vis && dist < 14)) moveTarget = tp;
      else if(dist > 12) moveTarget = tp;
      else { // hold ground, strafe slightly
        moveTarget = null;
        bot.yaw = Math.atan2(tp.x - bot.pos.x, tp.z - bot.pos.z);
      }
    } else if(moveTarget == null){
      // body discovery
      if(bot.think <= 0){
        bot.think = rnd(2.5, 4.5);
        const found = bodies.find(b => !b.found && Math.hypot(b.bot.pos.x - bot.pos.x, b.bot.pos.z - bot.pos.z) < 30);
        if(found && !losBlocked(bot.pos, found.bot.pos)){
          found.found = true;
          feed(`${bot.name} found ${found.bot.name}'s body`, "info");
          if(bot.role === "sheriff" && found.killerName && found.killerName !== "?" && found.killerName !== bot.name){
            const killer = [me, ...bots].find(a => actorName(a) === found.killerName);
            if(killer && killer !== bot) bot.hostile = killer;
          }
        }
        const wc = randomWalkable(); bot.wanderTarget = cellCenter(wc.c, wc.r);
        bot.path = planPath(bot, bot.wanderTarget); bot.pathI = 0; bot.replan = 2;
      }
      moveTarget = bot.wanderTarget || bot.pos;
      speed = speed0 * .85;
    }
  } else {
    // innocent
    if(panic && bot.fleeFrom){
      const away = { x:bot.pos.x + (bot.pos.x - bot.fleeFrom.x), z:bot.pos.z + (bot.pos.z - bot.fleeFrom.z) };
      moveTarget = { x:clamp(away.x, 1, worldW-1), z:clamp(away.z, 1, worldD-1) };
      speed = SPRINT_SPEED;
    } else if(bot.think <= 0){
      bot.think = rnd(3,6);
      const wc = randomWalkable(); bot.wanderTarget = cellCenter(wc.c, wc.r);
      bot.path = planPath(bot, bot.wanderTarget); bot.pathI = 0; bot.replan = 2;
    } else moveTarget = bot.wanderTarget || bot.pos;

    // find bodies (panic)
    if(!panic){
      for(const b of bodies){
        if(b.found) continue;
        if(Math.hypot(b.bot.pos.x - bot.pos.x, b.bot.pos.z - bot.pos.z) < 3 && bot.findT <= 0){
          b.found = true;
          bot.findT = 8;
          bot.panicT = 5;
          bot.fleeFrom = b.bot.pos.clone();
          feed(`${bot.name} found ${b.bot.name}'s body`, "info");
          break;
        }
      }
      bot.findT -= dt;
    }
  }

  if(panic && bot.role !== "innocent" && bot.role !== "traitor"){
    // sheriffs don't run from noise
  } else if(panic && bot.role === "innocent" && moveTarget == null && bot.fleeFrom){
    moveTarget = { x:clamp(bot.pos.x + (bot.pos.x - bot.fleeFrom.x), 1, worldW-1),
      z:clamp(bot.pos.z + (bot.pos.z - bot.fleeFrom.z), 1, worldD-1) };
    speed = SPRINT_SPEED;
  }

  if(moveTarget){
    moved = moveBot(bot, moveTarget, speed, dt);
  } else moved = false;
  botWalkAnim(bot, dt, moved ? speed : 0);
  bot.group.position.copy(bot.pos);
  bot.group.rotation.y = bot.yaw;
  // tag faces up even during fall — sprite auto-faces camera, fine.
}

/* ===================== Round flow ===================== */
function feed(text, cls = "neutral"){
  const el = document.createElement("div");
  el.className = "fitem " + cls;
  el.textContent = text;
  $("feed").prepend(el);
  while($("feed").children.length > 7) $("feed").lastChild.remove();
  setTimeout(() => { el.style.opacity = 0; el.style.transition = "opacity .4s"; setTimeout(() => el.remove(), 400); }, 6000);
}
let toastTimer = 0;
function toast(text, dur = 2){
  $("toast").textContent = text;
  $("toast").classList.add("on");
  toastTimer = dur;
}
function hitmark(){
  const h = $("hitmark");
  h.classList.add("on");
  setTimeout(() => h.classList.remove("on"), 60);
}
function showDeadBanner(){
  $("deadBanner").classList.remove("hidden");
  const k = me.killedBy;
  $("deadText").innerHTML = k
    ? `killed by <b>${k.by === "you" ? "yourself" : k.by}</b> with <b>${k.w}</b> · ${ROLE_LABEL[me.role]}`
    : ROLE_LABEL[me.role];
}
function clearRoundObjects(){
  for(const b of bots) scene.remove(b.group);
  bots.length = 0;
  bodies.length = 0;
  for(const it of items) scene.remove(it.mesh);
  items.length = 0;
  for(const g of grenades) scene.remove(g.mesh);
  grenades.length = 0;
  for(const t of tracers){ scene.remove(t.m); }
  tracers.length = 0;
  for(const d of doors){ d.open = false; d.group.rotation.y = 0; }
  for(const k of crates){ k.alive = true; k.hp = CRATE_HP; k.mesh.visible = true;
    if(!worldMeshes.includes(k.mesh)) worldMeshes.push(k.mesh); }
}
function startRound(){
  ac();
  clearRoundObjects();
  rebuildRayTargets();

  const names = dealNames(8);
  me.alias = names[0];
  const colors = [...PALETTE].sort(() => Math.random() - .3).slice(0, 8);

  // role deal: player may be traitor (25%) or sheriff (30%), else innocent
  const roll = Math.random();
  me.role = roll < .25 ? "traitor" : roll < .55 ? "sheriff" : "innocent";
  const traitorIsPlayer = me.role === "traitor";
  const sheriffIsPlayer = me.role === "sheriff";

  // spawn spots
  const spots = [...spawnSpots].sort(() => Math.random() - .5);
  me.pos.set(spots[0].x, 0, spots[0].z);
  me.yaw = Math.PI; me.pitch = 0;
  me.hp = MAX_HP; me.armor = 0; me.alive = true; me.fake = false;
  me.killedBy = null; me.reloading = false; me.reloadT = 0;
  me.radarCharges = 3; me.radarLeft = 0;
  me.vel.set(0,0,0); me.grounded = true;
  giveLoadout(me, me.role, true);
  resetMedical(me, me.role);
  // bonus pistol to a random innocent (SUBMODE.bonus)
  const willGetBonus = me.role === "innocent" && chance(.4);

  // bots: 7
  const roles = [];
  if(!traitorIsPlayer) roles.push("traitor");
  if(!sheriffIsPlayer) roles.push("sheriff");
  while(roles.length < 7) roles.push("innocent");
  // shuffle
  for(let i = roles.length-1; i > 0; i--){ const j = Math.floor(Math.random()*(i+1)); [roles[i],roles[j]] = [roles[j],roles[i]]; }

  for(let i = 0; i < 7; i++){
    const role = roles[i];
    const weapon = role === "traitor" ? "knife" : role === "sheriff" ? "pistol" : "fists";
    const b = spawnBot(names[i+1] || ("Bot"+i), colors[i+1] || "#94a3b8", role, spots[i+1], weapon);
    giveLoadout(b, role, false);
    b.weapon = role === "traitor" ? pick(["knife","knife","silenced_pistol"]) : role === "sheriff" || role === "police" ? "pistol" : "fists";
    setBotHeld(b);
    resetMedical(b, role);
  }
  // bonus pistol
  if(!willGetBonus){
    const innocents = bots.filter(b => b.role === "innocent");
    if(innocents.length && chance(.75)){
      const b = pick(innocents);
      b.inv[2] = { w:"pistol", mag:WEAPONS.pistol.mag };
      b.weapon = "pistol";
      setBotHeld(b);
    }
  } else {
    me.inv[2] = { w:"pistol", mag:WEAPONS.pistol.mag };
    me.reserve.pistol = Math.max(me.reserve.pistol || 0, START_AMMO.pistol);
    me.sel = 2;
    buildViewModel("pistol");
    toast("You start armed with a Beretta M9", 2.4);
  }

  // loot on the map
  for(const p of lootSpots) spawnLootAt(p.x, p.z);

  // timers / state
  GAME.phase = "prep";
  GAME.prepLeft = PREP_MS;
  GAME.roundLeft = ROUND_MS;
  GAME.policeIn = POLICE_MS;
  GAME.policeArrived = false;
  GAME.winner = null; GAME.winReason = "";
  GAME.startedAt = performance.now();
  GAME.shots = 0; GAME.hits = 0; GAME.kills = 0;
  GAME.state = "playing"; GAME.paused = false;

  // UI
  $("menu").classList.add("hidden");
  $("end").classList.add("hidden");
  $("pause").classList.add("hidden");
  $("deadBanner").classList.add("hidden");
  $("downBanner").classList.add("hidden");
  ["phase","meBar","medic","weaponBox","crosshair","qCharges"].forEach(id => $(id).classList.remove("hidden"));
  updateRoleChip();
  showRoleCard();
  canvas.requestPointerLock();
  feed(`Round starting · ${SUBMODE.name} · Blackwood Manor`, "sys");
}
function updateRoleChip(){
  const chip = $("meChip");
  chip.className = ROLE_CHIP[me.role] || "chip-unknown";
  chip.textContent = ROLE_LABEL[me.role] || me.role;
  $("meName").innerHTML = `<b>${me.alias}</b> · Blackwood Manor`;
}
function showRoleCard(){
  const rc = $("roleCard");
  const chip = $("rcChip");
  chip.className = "chip " + (ROLE_CHIP[me.role] || "chip-unknown");
  chip.textContent = ROLE_LABEL[me.role];
  $("rcName").textContent = (ROLE_LABEL[me.role] || "?").toUpperCase();
  $("rcName").className = "name " + (ROLE_TEXT[me.role] || "");
  $("rcName").style.color = { traitor:"#ef4444", sheriff:"#60a5fa", innocent:"#34d399" }[me.role] || "#fff";
  $("rcGoal").textContent = ROLE_GOAL[me.role] || "";
  rc.classList.add("on");
  setTimeout(() => rc.classList.remove("on"), 3400);
}
function checkEnd(){
  if(GAME.phase !== "active") return;
  const traitorsAlive = [me, ...bots].filter(a => (a === me ? me.role : a.role) === "traitor" && actorAlive(a)).length;
  const goodsAlive = [me, ...bots].filter(a => goodTeam(a) && actorAlive(a)).length;
  if(traitorsAlive === 0) endRound("innocents", "The traitor has been eliminated.");
  else if(goodsAlive === 0) endRound("traitors", "Every innocent is dead.");
}
function endRound(winner, reason){
  if(GAME.phase === "ended") return;
  GAME.phase = "ended";
  GAME.winner = winner; GAME.winReason = reason;
  feed(`${winner === "traitors" ? "TRAITORS" : "INNOCENTS"} win: ${reason}`, "sys");
  const won = (winner === "traitors") === (me.role === "traitor");
  setTimeout(() => won ? SFX.win() : SFX.lose(), 400);
  setTimeout(() => {
    if(GAME.state !== "playing") return;
    GAME.state = "ended";
    document.exitPointerLock && document.exitPointerLock();
    ["medic","weaponBox","crosshair","qCharges","radarWrap","prompt"].forEach(id => $(id).classList.add("hidden"));
    $("downBanner").classList.add("hidden");
    const et = $("endTitle");
    et.textContent = winner === "traitors" ? "TRAITORS WIN" : "INNOCENTS WIN";
    et.className = won ? "win" : "lose";
    $("endReason").textContent = reason;
    $("stRole").textContent = ROLE_LABEL[me.role] || "—";
    const secs = Math.floor((performance.now() - GAME.startedAt)/1000);
    $("stTime").textContent = Math.floor(secs/60)+":"+String(secs%60).padStart(2,"0");
    $("stShots").textContent = GAME.shots;
    $("stAcc").textContent = (GAME.shots ? Math.round(GAME.hits/GAME.shots*100) : 0)+"%";
    $("stKills").textContent = GAME.kills;
    $("end").classList.remove("hidden");
  }, 1400);
}
function updateRound(dt){
  if(GAME.phase === "prep"){
    GAME.prepLeft -= dt*1000;
    if(GAME.prepLeft <= 0){
      GAME.phase = "active";
      feed("ROUND LIVE — roles are hidden. Watch everyone.", "sys");
      SFX.sting();
    }
  } else if(GAME.phase === "active"){
    GAME.roundLeft -= dt*1000;
    if(!GAME.policeArrived){
      GAME.policeIn -= dt*1000;
      if(GAME.policeIn <= 0) spawnPolice();
    }
    if(GAME.roundLeft <= 0){
      endRound("traitors", "Time ran out. The traitor escaped.");
      return;
    }
    checkEnd();
  }
}
function spawnPolice(){
  GAME.policeArrived = true;
  SFX.police();
  feed("Police on scene", "sys");
  // spawn farthest spots from the traitor
  const traitor = [me, ...bots].find(a => (a === me ? me.role : a.role) === "traitor");
  const tp = traitor ? actorPos(traitor) : me.pos;
  const spots = [...spawnSpots].sort((a,b) =>
    Math.hypot(b.x-tp.x, b.z-tp.z) - Math.hypot(a.x-tp.x, a.z-tp.z));
  const names = dealNames(bots.length + 3);
  const n1 = names[names.length-2] || "Officer Reed";
  const n2 = names[names.length-1] || "Officer Cole";
  for(const [nm, sp] of [[n1, spots[0]], [n2, spots[1] || spots[0]]]){
    const b = spawnBot(nm, "#38bdf8", "police", sp, "pistol");
    giveLoadout(b, "police", false);
    b.weapon = "pistol"; setBotHeld(b);
    resetMedical(b, "police");
    b.hostile = traitor && actorAlive(traitor) ? traitor : null;
  }
  rebuildRayTargets();
}

/* ===================== HUD ===================== */
const limbEls = {};
function buildLimbTiles(){
  const wrap = $("limbs");
  wrap.innerHTML = "";
  for(const part of BODY_PARTS){
    const div = document.createElement("div");
    div.className = "limb";
    div.innerHTML = `<div class="lrow"><span class="nm">${BODY_PART_LABEL[part].replace("Left ","L ").replace("Right ","R ")}</span><span class="hp">100</span></div>
      <div class="lbar"><i style="width:100%"></i></div><div class="st"></div>`;
    wrap.appendChild(div);
    limbEls[part] = { tile:div, hp:div.querySelector(".hp"), bar:div.querySelector(".lbar i"), st:div.querySelector(".st") };
  }
}
function buildSupplies(){
  const wrap = $("supplies");
  wrap.innerHTML = "";
  const order = ["medkit", ...MEDICAL_SUPPLIES];
  for(const item of order){
    const div = document.createElement("div");
    div.className = "sup";
    div.innerHTML = `<span>${MEDICAL_DEFS[item].short}</span><span><b class="ct">0</b> <i>[${MEDICAL_KEYS[item]}]</i></span>`;
    wrap.appendChild(div);
    limbEls["sup_"+item] = div;
  }
}
buildLimbTiles(); buildSupplies();

function updateMedic(){
  const critical = me.blood < 35 || me.pain > 75 ||
    BODY_PARTS.some(p => me.limbs[p].missing) || isCrawling(me.limbs) || me.collapsed;
  $("medic").classList.toggle("critical", critical);
  const sev = bleedSeverity(me.limbs);
  const badge = $("medBadge");
  if(sev > 0){ badge.className = "bleed"; badge.textContent = `BLEED LV ${sev}`; }
  else if(critical){ badge.className = "crit"; badge.textContent = "CRITICAL"; }
  else { badge.className = "ok"; badge.textContent = "STABLE"; }
  // tags
  const tags = [];
  if(me.collapsed) tags.push(`<span class="tag red pulse">COLLAPSED · NEED TREATMENT</span>`);
  if(isCrawling(me.limbs)) tags.push(`<span class="tag red">CRAWLING ONLY</span>`);
  else if(isLimping(me.limbs)) tags.push(`<span class="tag amber">LIMPING</span>`);
  const hand = shootingHand(me.limbs);
  if(hand === "left") tags.push(`<span class="tag amberlite">LEFT HAND · LOW ACC</span>`);
  else if(hand === "none") tags.push(`<span class="tag red">ARMS DISABLED</span>`);
  if(secondaryArmBroken(me.limbs)) tags.push(`<span class="tag amberlite">LOW RECOIL ONLY</span>`);
  $("medTags").innerHTML = tags.join("");
  // meters
  $("bloodNum").textContent = Math.round(me.blood)+"%";
  $("bloodBar").style.width = clamp(me.blood,0,100)+"%";
  $("bloodBar").style.background = me.blood < 35 ? "#ef4444" : "#f87171";
  $("painNum").textContent = Math.round(me.pain)+"%";
  $("painBar").style.width = clamp(me.pain,0,100)+"%";
  $("painBar").style.background = me.pain > 70 ? "#fbbf24" : "#d97706";
  // limbs
  for(const part of BODY_PARTS){
    const l = me.limbs[part], el = limbEls[part];
    const open = l.bleed > 0 && !l.bandaged && !l.tourniquet;
    const broken = isLimbDisabled(l) && !l.missing;
    el.tile.className = "limb" + (l.missing ? " missing" : broken ? " broken" : open ? " open" : "");
    el.hp.textContent = l.missing ? "LOST" : Math.round(l.hp);
    el.bar.style.width = (l.missing ? 100 : clamp(l.hp,0,100))+"%";
    el.bar.style.background = l.missing ? "#b91c1c" : broken ? "#fbbf24" : l.hp < 45 ? "#f59e0b" : "#10b981";
    let st = "";
    if(l.missing) st = "✕ GONE";
    else if(broken) st = open ? "⚡ BRK · BLD" : "⚡ BROKEN";
    else if(l.tourniquet) st = "⊘ TOQ";
    else if(l.bandaged) st = "✚ BND";
    else if(l.splinted) st = "≈ SPLINT";
    else if(open) st = `● BLD ${l.bleed}`;
    el.st.textContent = st;
  }
  // supplies
  for(const item of ["medkit", ...MEDICAL_SUPPLIES]){
    const count = item === "medkit" ? me.medkits : (me.supplies[item] || 0);
    const div = limbEls["sup_"+item];
    div.className = "sup" + (count > 0 ? "" : " empty");
    div.querySelector(".ct").textContent = count;
  }
  // treatment
  const t = $("treatment");
  if(me.treatment){
    t.classList.remove("hidden");
    $("treatName").textContent = `${MEDICAL_DEFS[me.treatment.item].name}${me.treatment.target ? " → "+me.treatment.target.name : ""}`;
    $("treatTime").textContent = (me.treatment.left/1000).toFixed(1)+"s";
    $("treatBar").style.width = (100 - me.treatment.left/me.treatment.total*100)+"%";
  } else t.classList.add("hidden");
}
function updateWeaponHud(){
  const def = weaponSlotDef();
  const slots = $("slots");
  let html = "";
  for(const s of [1,2,3,4]){
    const it = me.inv[s];
    const wname = it ? weaponName(it.w) : "—";
    let am = "";
    if(it){
      const d = WEAPONS[it.w];
      if(d.kind === "gun") am = `${it.mag} <span style="color:#71717a">/ ${me.reserve[d.ammo]||0}</span>`;
      else if(d.kind === "throw") am = `${it.mag} left`;
      else am = d.name === "Fists" ? "" : "melee";
    }
    html += `<div class="slot${me.sel===s?" sel":""}"><div class="k">${s}</div><div class="wn">${wname}</div><div class="am">${am}</div></div>`;
  }
  slots.innerHTML = html;
  const big = $("ammoBig");
  if(me.reloading){ big.className = "reloading"; big.textContent = "RELOADING…"; $("wpnName").textContent = def.name; }
  else {
    big.className = "";
    if(def.kind === "gun"){
      const it = me.inv[me.sel];
      big.innerHTML = `${it.mag} <span>/ ${me.reserve[def.ammo]||0}</span>`;
      $("wpnName").textContent = `${def.name.toUpperCase()} · ${AMMO_LABEL[def.ammo]}`;
    } else if(def.kind === "throw"){
      big.innerHTML = `${me.inv[me.sel].mag} <span>/ 6</span>`;
      $("wpnName").textContent = def.name.toUpperCase();
    } else {
      big.textContent = "—";
      $("wpnName").textContent = def.name.toUpperCase();
    }
  }
}
function updatePhaseHud(){
  const t = ms => { const s = Math.max(0, Math.ceil(ms/1000)); return Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); };
  let text;
  if(GAME.phase === "prep") text = `Roles assigned · starts in <b>${t(GAME.prepLeft)}</b> · ${SUBMODE.name}`;
  else if(GAME.phase === "active")
    text = `${t(GAME.roundLeft)} left · ${GAME.policeArrived ? "Police on scene" : `Police in <b>${t(GAME.policeIn)}</b>`}`;
  else text = `${GAME.winner === "traitors" ? "Traitors won" : "Innocents won"} · ${GAME.winReason}`;
  $("phaseText").innerHTML = text;
}
function updateRadarHud(){
  $("qDots").textContent = "●".repeat(me.radarCharges) + "○".repeat(3 - me.radarCharges);
  const wrap = $("radarWrap");
  if(me.radarLeft <= 0 || !me.alive){ wrap.classList.add("hidden"); return; }
  wrap.classList.remove("hidden");
  const ctx = $("radar").getContext("2d");
  ctx.clearRect(0,0,150,150);
  ctx.save();
  ctx.beginPath(); ctx.arc(75,75,72,0,Math.PI*2); ctx.clip();
  ctx.fillStyle = "rgba(8,14,20,.85)"; ctx.fillRect(0,0,150,150);
  const range = 42, scale = 72/range;
  const sin = Math.sin(me.yaw), cos = Math.cos(me.yaw);
  const dot = (x, z, color, r) => {
    const dx = x - me.pos.x, dz = z - me.pos.z;
    const sx = dx*cos - dz*sin;
    const sy = dx*sin + dz*cos;
    const px = 75 + sx*scale, py = 75 + sy*scale;
    if(Math.hypot(px-75, py-75) > 70) return;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI*2); ctx.fill();
  };
  // map outline
  ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 1;
  const corners = [[0,0],[worldW,0],[worldW,worldD],[0,worldD]];
  ctx.beginPath();
  corners.forEach(([x,z],i) => {
    const dx = x-me.pos.x, dz = z-me.pos.z;
    const sx = dx*cos - dz*sin, sy = dx*sin + dz*cos;
    const px = 75+sx*scale, py = 75+sy*scale;
    i ? ctx.lineTo(px,py) : ctx.moveTo(px,py);
  });
  ctx.closePath(); ctx.stroke();
  for(const b of bots){ if(b.alive && !b.fake) dot(b.pos.x, b.pos.z, "#e4e4e7", 3); }
  if(me.alive) dot(me.pos.x, me.pos.z, "#38bdf8", 4);
  ctx.restore();
  // heading marker
  ctx.strokeStyle = "rgba(56,189,248,.7)";
  ctx.beginPath(); ctx.moveTo(75,75); ctx.lineTo(75,8); ctx.stroke();
}
function updateHud(dt){
  updateMedic();
  updateWeaponHud();
  updatePhaseHud();
  updateRadarHud();
  $("dmg").style.opacity = clamp(me.dmgFlash,0,1);
  $("pain").style.opacity = clamp(me.painFlash*.8,0,1);
  $("lowhp").classList.toggle("on", me.alive && (me.hp < 30 || me.blood < 30));
  // down banner
  if(me.alive && me.down){
    $("downBanner").classList.remove("hidden");
    $("downText").textContent = `NEED TREATMENT · ${Math.ceil(me.downT/1000)}s left · [H] Trauma kit · ally arriving`;
  } else $("downBanner").classList.add("hidden");
  // prompt
  const label = me.alive && !me.down ? interactLabel(nearestInteract()) : null;
  if(label){ $("prompt").innerHTML = label; $("prompt").classList.remove("hidden"); }
  else $("prompt").classList.add("hidden");
  if(toastTimer > 0){ toastTimer -= dt; if(toastTimer <= 0) $("toast").classList.remove("on"); }
}
function updateBoard(){
  if(!$("board").classList.contains("hidden")){
    const rows = [me, ...bots].map(a => {
      const alive = actorAlive(a);
      const roleKnown = a === me || !alive;
      const roleTxt = roleKnown ? ROLE_LABEL[a === me ? me.role : a.role] : (a.fake ? "—" : "Unknown");
      const roleCls = roleKnown ? ROLE_TEXT[a === me ? me.role : a.role] || "" : "";
      return `<div class="brow${alive ? "" : " dead"}"><span>${a === me ? me.alias + " (You)" : a.name}</span>
        <span class="rl ${roleCls}">${roleTxt}${a.down && alive ? " · DOWN" : ""}</span></div>`;
    }).join("");
    $("boardRows").innerHTML = rows;
  }
}

/* ===================== Input ===================== */
document.addEventListener("keydown", e => {
  if(GAME.state === "menu" && (e.code === "Enter" || e.code === "Space")){ startRound(); return; }
  if(GAME.state !== "playing") return;
  keys.add(e.code);
  if(["Space","ArrowUp","ArrowDown","Tab"].includes(e.code)) e.preventDefault();
  if(GAME.paused) return;
  const k = e.code;
  if(k === "KeyR") startReload();
  if(k === "KeyE") doInteract();
  if(k === "KeyG") checkPulse();
  if(k === "KeyQ") activateRadar();
  if(k === "KeyK" || k === "KeyF") toggleFake();
  if(k === "KeyX") dropCurrent();
  if(k === "KeyH") startTreatment("medkit");
  if(k === "KeyB") startTreatment("bandage");
  if(k === "KeyN") startTreatment("tourniquet");
  if(k === "KeyM") startTreatment("bloodbag");
  if(k === "KeyP") startTreatment("painkillers");
  if(k === "KeyL") startTreatment("splint");
  if(k === "KeyV") startTreatment("cpr");
  if(k === "Tab") $("board").classList.remove("hidden");
  if(k.startsWith("Digit")){
    const s = +k.slice(5);
    if(s >= 1 && s <= 4 && me.inv[s]){
      me.sel = s; me.reloading = false;
      buildViewModel(currentWeapon());
    }
  }
});
document.addEventListener("keyup", e => {
  keys.delete(e.code);
  if(e.code === "Tab") $("board").classList.add("hidden");
});
window.addEventListener("blur", () => { keys.clear(); mouseDown = false; });

canvas.addEventListener("mousedown", e => {
  if(GAME.state !== "playing") return;
  if(document.pointerLockElement !== canvas){ canvas.requestPointerLock(); return; }
  if(GAME.paused) return;
  if(e.button === 0){ mouseDown = true; me.fireEdge = true; fire(); }
  if(e.button === 2) me.ads = true;
});
document.addEventListener("mouseup", e => {
  if(e.button === 0){ mouseDown = false; me.fireEdge = false; }
  if(e.button === 2) me.ads = false;
});
canvas.addEventListener("contextmenu", e => e.preventDefault());
document.addEventListener("mousemove", e => {
  if(document.pointerLockElement !== canvas || GAME.state !== "playing" || GAME.paused) return;
  const s = .0021;
  me.yaw -= e.movementX * s;
  me.pitch -= e.movementY * s;
  me.pitch = clamp(me.pitch, -1.45, 1.45);
});
canvas.addEventListener("wheel", e => {
  if(GAME.state !== "playing" || GAME.paused) return;
  const have = [1,2,3,4].filter(s => me.inv[s]);
  if(have.length < 2) return;
  const i = have.indexOf(me.sel);
  const next = have[(i + (e.deltaY > 0 ? 1 : have.length-1)) % have.length];
  me.sel = next; me.reloading = false;
  buildViewModel(currentWeapon());
}, { passive:true });
document.addEventListener("pointerlockchange", () => {
  if(document.pointerLockElement !== canvas && GAME.state === "playing"){
    GAME.paused = true;
    keys.clear(); mouseDown = false;
    $("pause").classList.remove("hidden");
  } else if(document.pointerLockElement === canvas){
    GAME.paused = false;
    $("pause").classList.add("hidden");
  }
});
$("pause").addEventListener("click", () => { if(GAME.state === "playing") canvas.requestPointerLock(); });
$("playBtn").onclick = startRound;
$("againBtn").onclick = startRound;
$("backBtn").onclick = () => { try{ history.back(); }catch(_){} };

/* ===================== Main loop ===================== */
function menuCamera(now){
  const t = now / 9000;
  camera.position.set(worldW/2 + Math.cos(t)*30, 16, worldD/2 + Math.sin(t)*30);
  camera.lookAt(worldW/2, 0, worldD/2);
  camera.fov = 70; camera.updateProjectionMatrix();
}
let last = performance.now();
function loop(now){
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - last)/1000);
  last = now;

  if(GAME.state === "menu"){
    menuCamera(now);
  } else {
    if(GAME.state === "playing" && !GAME.paused){
      updateRound(dt);
      updatePlayer(dt);
      for(const b of bots) updateBot(b, dt);
      throwGrenadeUpdate(dt);
      updateTreatment(dt);
      // loot float animation
      for(const it of items){
        it.phase += dt*2;
        it.mesh.position.y = Math.sin(it.phase)*.06;
        it.mesh.rotation.y += dt*.8;
      }
      // bot fall anim handled in updateBot
      updateTracers(dt);
      updateHud(dt);
      updateBoard();
    }
  }
  renderer.render(scene, camera);
}
window.addEventListener("resize", () => {
  camera.aspect = innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// aliases
me.alias = "You";
rebuildRayTargets();
requestAnimationFrame(loop);

