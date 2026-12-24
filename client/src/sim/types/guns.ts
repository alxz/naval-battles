// AUD-3: guns, balls and shore batteries. Plain data types (see ../types.ts).

/** Gun and ball numbers for every ship. Loaded from `data/guns.json` (plan 4.4). */
export interface GunParams {
  muzzleSpeed: number; // m/s
  gravity: number; // m/s2
  gunHeight: number; // metres above the water
  maxElevationDeg: number;
  rippleSeconds: number; // the guns of one side fire one after another within this time
  inheritVelocity: number; // share of the ship's velocity the ball keeps (0..1)
  gunSpreadShare: number; // the guns sit along this share of the hull length
  maxBallSeconds: number; // safety limit: a ball older than this is removed
  damage: number; // hull points one round shot takes off (plan 4.4: hullPoints / hitsToSink)
  gunSigmaDeg: number; // base spread of one gun, degrees (plan 4.4: sigma_gun); tuned with tools/hit_table.py
  salvoSigmaDeg: number; // base error of a whole broadside, degrees (plan 4.4: sigma_salvo, the ship's roll)
  sailDamage: number; // sail points one ball takes off at sails share 1.0 (chain shot); see data/ammo.json
  crewKill: number; // sailors one ball kills at crew share 1.0 (round shot) when it hits the hull
  crewPerGun: number; // a gun needs this many sailors; with fewer, fewer guns fire (plan 4.4)
  maxReloadFactor: number; // a short crew reloads slower: reload x min(this, full crew / crew)
  // GN-1 (aimed fire): the firing arcs, the lead of the gunners and the spread of the reload of single guns
  arcBroadsideDeg: number; // a broadside gun trains this far either side of abeam
  arcChaserDeg: number; // a bow or stern gun trains this far either side of the centre line
  arcBroadsidePerBattleDeg: number; // the broadside arc grows with the captain's Battle skill by this much per level
  arcChaserPerBattleDeg: number; // the same for the chasers
  leadBase: number; // share of the target's own motion the gunners lead at Battle 0
  leadPerBattle: number; // added per Battle level
  leadMax: number; // never more than this share
  reloadJitter: number; // each gun reloads reloadSeconds x (1 +- this), seeded, so the guns drift apart
  settleBaseSeconds: number; // GN-2: seconds the guns need to settle on a point (a captain without Battle skill)
  settlePerBattleSeconds: number; // GN-2: faster by this much per Battle level
  settleMinSeconds: number;
  hastyScatter: number; // GN-2: a shot fired before the guns settled scatters this many times wider (1 = settled)
  settleLossPerDeg: number;
  gunElevShare: number; // GN-2d (your choice 20 Dec): the share of one gun's own error that goes up / down (range); sideways keeps all of it // GN-3: the guns lose this share of their settling for every degree they must be trained round (the aim swept, the ship turned)
}

/** The three kinds of ammunition (plan 4.5). A plain string, no enum. */
export type AmmoType = 'round' | 'chain' | 'grape';

/** One kind of ammunition (data/ammo.json). Shares multiply the base numbers in guns.json. */
export interface AmmoParams {
  name: string;
  short: string; // for the HUD
  hint: string; // M4d-3: one short line for the shot menu on a phone
  rangeShare: number; // share of the round shot's range (the muzzle speed is cut by its square root)
  spread: number; // multiplies the gun error (sigma_gun)
  pellets: number; // balls per gun (grape: a bag of small balls)
  hull: number; // share of guns.damage per ball (hull zone)
  sails: number; // share of guns.sailDamage per ball (rigging zone; a hull hit does nothing to the sails)
  crew: number; // share of guns.crewKill per ball (hull zone)
}

/** Port = left side looking forward, starboard = right side. */
/** A battery: the two broadsides, and (M3 step 7b) the stern chasers that fire astern. */
export type Side = 'port' | 'starboard' | 'stern' | 'bow';

/** A cannonball in flight. z is the height above the water. */
export interface Ball {
  id: number;
  shipId: number; // who fired it
  x: number;
  y: number;
  z: number;
  vx: number; // m/s
  vy: number;
  vz: number; // up is positive
  ageSeconds: number;
  /** Hull points this ball takes off, if not the usual `GunParams.damage` (a shore gun's heavier ball). */
  damage?: number;
  /** Share of the usual men a hit of this ball kills (a village's light gun kills fewer); absent = 1. */
  crewFactor?: number;
  /** What kind of ball it is; absent = round shot (shore guns fire round shot). */
  ammo?: AmmoType;
}

/** A gun that will fire a little later (ripple fire). */
export interface PendingShot {
  shipId: number;
  side: Side;
  gun: number; // 0 .. gunsPerSide-1, from stern to bow
  tick: number; // fires at the start of this step
  salvoErrorDeg: number; // the roll error of this broadside: the same for every gun in it
  ammo: AmmoType; // what the broadside was loaded with when it was ordered
  trainDeg?: number; // M3 step 7b/7c: the chasers trained this far off the centre line (+ = clockwise)
  aimDirRad?: number; // GN-1: the gun was trained on a point: the ball leaves in this direction (world radians) ...
  aimElevDeg?: number; // ... and at this elevation (the ship's own elevation is not used)
  scatterMul?: number; // GN-2: a hasty aimed shot scatters wider (1 = settled)
}

/** The changing state of one port's shore battery (plain data, like everything in the world). */
export interface ShoreBattery {
  port: number; // index into the list of ports
  reloads: number[]; // seconds until each gun is loaded again
  gapLeft: number; // seconds until the battery may fire its next gun (the guns fire one after another)
  aimErrorDeg: number; // the gunners' misjudgement of the elevation for the next shot
}

/** The guns of a port (data/shore.json). They obey the same ballistics and random errors as ship guns. */
export interface ShoreParams {
  muzzleSpeed: number; // m/s: heavier guns than a ship's
  gunHeight: number; // metres above the water: they stand on the shore
  minElevationDeg: number; // they can point a little down at a ship close by
  maxElevationDeg: number;
  reloadSeconds: number; // per gun
  damage: number; // hull points per hit
  gunSigmaDeg: number; // base spread of one gun (firm ground: steadier than a ship's deck)
  aimErrorSigmaDeg: number; // how well the gunners judge the elevation
  battleSkill: number; // the gunners' skill 0..10, used in the same sigma formula as ships
  thinkEveryTicks: number; // the battery looks for a target every N steps
}

/** MP-11: how bots treat a friend on their line of fire (data/friendFire.json, sim/fireLine.ts). */
export interface FriendFireParams {
  laneLengthShare: number; // a friend is on the line when its centre is within this share of its length (+ laneExtraM) of the line
  laneExtraM: number;
  minAlongM: number; // ... and between this distance from the muzzle and the aim point
  rollSeconds: number; // a new "fire anyway" roll every this many seconds
  humanFactor: number; // the chance is multiplied by this when the friend is a human captain
  careSigmaGood: number; // aim error (deg) of a skilled gunner: full care from the gunnery ...
  careSigmaBad: number; // ... and of a poor one: none
  careWeightSkill: number; // care = this x gunnery care + (1 - this) x a stable personal hash
  recklessCap: number; // the chance never goes above this
  defaultCourage: number;
  blockedNudgeSeconds: number; // a bot held back this long turns a little away from the friend ...
  nudgeRad: number; // ... by this much
}
