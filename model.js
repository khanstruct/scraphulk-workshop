export const categoryInfo={structure:['Structure','▣'],movement:['Locomotion','◈'],melee:['Melee','⚔'],ranged:['Ranged','◎'],defense:['Defense','⛨'],power:['Power','ϟ'],utility:['Utility','⚒']};
export const labelize = value => String(value??'').replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
export const subcategoryLabel = c => c.kind==='modifier'&&['melee','ranged','structure'].includes(c.category)&&c.compatibility?.categories?.includes(c.category)&&!c.compatibility?.subcategories?.length?'Universal':(c.magical?'Magical ':'')+(c.category==='utility'&&c.subcategory==='manipulation'?'Manipulator':labelize(c.subcategory));
const clone = v => JSON.parse(JSON.stringify(v));
export function applyEffect(target,e){
  const segments=String(e.path??'').split('.');
  if(!segments.every(k=>/^[a-z_][a-z0-9_]*$/i.test(k)&&!['__proto__','constructor','prototype'].includes(k)))return;
  let node=target;
  for(const k of segments.slice(0,-1)){if(!node[k]||typeof node[k]!=='object'||Array.isArray(node[k]))node[k]={};node=node[k];}
  const k=segments.at(-1);
  if(e.op==='add' && Number.isFinite(Number(e.value))){
    // Storage extenders may strengthen a working core, but cannot invent or revive one.
    if(e.if_positive===true&&!(Number(node[k])>0))return;
    const previous=Number(node[k]??0),delta=Number(e.value);
    const next=previous+delta;
    // A bounded reduction must not push a light part below its minimum,
    // and must never increase the weight of an already lighter part.
    node[k]=e.path==='weight'&&delta<0&&Number.isFinite(e.minimum)
      ?Math.min(previous,Math.max(e.minimum,next)):next;
  }
  else if(e.op==='step_damage_die'&&e.path==='stats.damage_die_sides'){
    const sides=[4,6,8,10,12],index=sides.indexOf(Number(node[k]));
    if(index!==-1)node[k]=sides[Math.max(0,Math.min(sides.length-1,index+Math.trunc(Number(e.value)||0)))];
  }
  else if(e.op==='set')node[k]=clone(e.value);
  else if(e.op==='remove_key' && Array.isArray(node[k]))node[k]=node[k].filter(x=>x.key!==e.value);
  else if(e.op==='append' && Array.isArray(node[k])){
    if(e.if_absent===true&&e.value?.key!=null&&node[k].some(f=>f.key===e.value.key))return;
    node[k].push(clone(e.value));
  }
}
export function effective(item,items,projectList,includeModifiers=true){
  const d=item.definition??{};
  const result={...clone(d),id:item.id,definition_id:item.definition_id,state:item.state,parent_component_id:item.parent_component_id,source_region:item.source_region,is_functional:item.is_functional,operator_ids:[...(item.operator_ids??[])],
    name:item.name_override??d.name??'Unknown component',
    weight:item.weight_override??d.weight??0,hp:item.hp_override??d.hp??0,base_energy_cost:item.energy_cost_override??d.base_energy_cost??null,
    stats:{...clone(d.stats??{}),...clone(item.stats_overrides??{})},
    special_features:clone(item.feature_overrides??d.special_features??[]),compatibility:clone(d.compatibility??{}),modifier_effects:clone(d.modifier_effects??[])};
  const done=projectList.filter(p=>p.component_id===item.id&&p.status==='completed'&&!(p.action_type==='repair'&&p.damage_effects!=null)).sort((a,b)=>String(a.completed_at??'').localeCompare(String(b.completed_at??''))||String(a.id).localeCompare(String(b.id)));
  for(const p of done)for(const e of p.effects??[])applyEffect(result,e);
  // A new DM-inflicted fault subtracts from the current stats only while open.
  // Legacy repairs retain their original additive restoration of damaged base overrides.
  const faults=projectList.filter(p=>p.component_id===item.id&&p.action_type==='repair'&&['available','in_progress'].includes(p.status)&&p.damage_effects!=null).sort((a,b)=>String(a.created_at??'').localeCompare(String(b.created_at??''))||String(a.id).localeCompare(String(b.id)));
  for(const p of faults)for(const e of p.damage_effects)applyEffect(result,e);
  if(includeModifiers)for(const m of items.filter(x=>x.parent_component_id===item.id&&x.state==='attached').sort((a,b)=>Number(a.modifier_slot??0)-Number(b.modifier_slot??0)||String(a.id).localeCompare(String(b.id)))){
    const mod=effective(m,items,projectList,false);if(result.is_functional!==false&&mod.is_functional!==false)for(const e of mod.modifier_effects??[])applyEffect(result,e);
  }
  // Complete efficiency loss takes precedence over other active faults or bonuses,
  // regardless of their original creation or reactivation order.
  if(faults.some(p=>p.damage_effects.some(e=>e.path==='stats.efficiency'&&e.op==='set'&&e.value===0)))result.stats.efficiency=0;
  else if(result.stats.efficiency!=null)result.stats.efficiency=Math.max(0,Number(result.stats.efficiency)||0);
  result.weight=Math.max(0,Number(result.weight)||0);result.hp=Math.max(0,Number(result.hp)||0);
  if(result.base_energy_cost!=null)result.base_energy_cost=Number(result.base_energy_cost)===0&&Number(item.energy_cost_override??d.base_energy_cost)===0?0:Math.max(1,Number(result.base_energy_cost)||1);
  // Ordinary melee weapons are powered only by their mounts; powered drills are an exception.
  if(result.kind==='device'&&result.category==='melee'&&!isPoweredMelee(result))result.base_energy_cost=null;
  const balloon=balloonProfile(result);
  if(balloon&&balloon.ruptured===balloon.count)result.is_functional=false;
  const protection=protectionProfile(result);
  if(protection&&protection.remaining===0)result.is_functional=false;
  const mount=result.state==='installed'?mountConfiguration(result):null;
  if(mount)result.name+=' ('+mount.label+')';
  return result;
}
export function mountedComponents(items,projects){
  const effectiveItems=items.map(i=>effective(i,items,projects));
  const byId=new Map(effectiveItems.map(x=>[x.id,x]));
  return effectiveItems.filter(x=>x.state==='installed'||(x.state==='attached'&&byId.get(x.parent_component_id)?.state==='installed'));
}
// Inoperable parts remain mounted and count for weight/hit locations, but offer
// no working benefits. Attached modifiers also need an operational host.
export function operationalMountedComponents(mounted){
  const byId=new Map(mounted.map(x=>[x.id,x]));
  return mounted.filter(x=>x.is_functional!==false&&(x.state!=='attached'||byId.get(x.parent_component_id)?.is_functional!==false));
}
export function flatTireProfile(component){
  if(component.subcategory!=='wheels'||component.kind==='modifier')return null;
  const s=component.stats??{};
  const count=Math.max(0,Math.floor(Number(s.tire_count)||0));
  if(!count)return null;
  // A checkbox represents one distinct tire; older count-only records remain valid.
  const flatSlots=Array.isArray(s.flat_tire_slots)
    ? [...new Set(s.flat_tire_slots.map(Number).filter(x=>Number.isInteger(x)&&x>=1&&x<=count))].sort((a,b)=>a-b)
    : Array.from({length:Math.min(count,Math.max(0,Math.floor(Number(s.flat_tires)||0)))},(_,i)=>i+1);
  const flats=flatSlots.length;
  const torque=Math.max(0,Number(s.torque)||0);
  const perTire=s.flat_tire_torque_loss!=null?Math.max(0,Math.floor(Number(s.flat_tire_torque_loss)||0)):Math.floor(torque/count);
  return {count,flats,flatSlots,perTire,loss:flats*perTire};
}
export function flatTireRepairProjects(component){
  const tire=flatTireProfile(component);
  return (tire?.flatSlots??[]).map(index=>({
    id:'flat:'+component.id+':'+index,component_id:component.id,flatTireIndex:index,
    name:'Flat Tire #'+index,action_type:'repair',status:'available',progress:0,
    required_progress:1,dc:12,scrap_cost:1,oil_cost:0,crystal_cost:0,
    effects:[{op:'add',path:'stats.torque',value:tire.perTire}]
  }));
}
// Balloon envelopes are independent repair projects. A ruptured envelope
// removes its share of the current (including upgrades) Lift.
export function balloonProfile(component){
  if(component?.category!=='movement'||component.subcategory!=='balloon'||component.kind!=='device')return null;
  const s=component.stats??{},count=Math.max(1,Math.floor(Number(s.balloon_count)||1));
  const rupturedSlots=Array.from({length:count},(_,i)=>i+1).filter(i=>s['balloon_'+i+'_ruptured']===true);
  const ruptured=rupturedSlots.length,nominalLift=Math.max(0,Number(s.lift)||0);
  const lift=component.is_functional===false?0:Math.max(0,Math.floor(nominalLift*(count-ruptured)/count));
  return {count,ruptured,rupturedSlots,nominalLift,lift,loss:nominalLift-lift,perBalloon:nominalLift/count};
}
export function configurationOptions(c){
  if(c?.kind!=='device'||c.category!=='movement')return [];
  if(c.subcategory==='propellers')return [{value:'rear',label:'Rear-Mounted',description:'Horizontal movement while airborne.'},{value:'top',label:'Top-Mounted',description:'Powered Lift; must activate each round.'}];
  if(c.subcategory==='combustion')return [{value:'rear',label:'Rear-Mounted',description:'Horizontal thrust on ground or in air.'},{value:'bottom',label:'Bottom-Mounted',description:'Powered leap while grounded.'}];
  return [];
}
export function mountConfiguration(c){
  const options=configurationOptions(c);
  return options.find(x=>x.value===c?.stats?.mount_configuration)??options[0]??null;
}
export const physicalAbilityKeys=['strength','dexterity','constitution'];
export function abilityModifier(score){
  return score==null||!Number.isFinite(Number(score))?0:Math.floor((Number(score)-10)/2);
}
export function componentAbilityScore(component,key){
  const score=component?.stats?.[key];
  return score!=null&&Number.isFinite(Number(score))?Math.max(1,Math.floor(Number(score))):null;
}
export function physicalAbilityScores(mounted){
  const working=operationalMountedComponents(mounted??[]).filter(c=>c.kind==='device');
  return Object.fromEntries(physicalAbilityKeys.map(key=>{
    const ratings=working.map(c=>componentAbilityScore(c,key)).filter(score=>score!=null);
    const score=ratings.length?Math.floor(ratings.reduce((sum,n)=>sum+n,0)/ratings.length):null;
    return [key,{score,modifier:abilityModifier(score),count:ratings.length}];
  }));
}
export function computeOverview(items,projects){
  const installed=mountedComponents(items,projects);
  const byId=new Map(installed.map(x=>[x.id,x]));
  const operational=operationalMountedComponents(installed);
  const physicalDevices=installed.filter(x=>x.kind!=='modifier');
  const devices=operational.filter(x=>x.kind!=='modifier');
  const physicalChassis=physicalDevices.find(x=>x.category==='structure'&&x.subcategory==='chassis');
  const chassis=devices.find(x=>x.category==='structure'&&x.subcategory==='chassis');
  const engine=devices.find(x=>x.category==='power'&&x.subcategory==='engine');
  const locomotion=devices.filter(x=>x.category==='movement');
  const movement=locomotion.filter(x=>['legs','wheels','treads'].includes(x.subcategory));
  const couplerWeight=Math.floor(installed.filter(x=>x.slug==='station-coupler').reduce((sum,x)=>sum+x.weight,0));
  const otherParts=installed.filter(x=>x.slug!=='station-coupler');
  const load=otherParts.reduce((sum,x)=>sum+((x.id===physicalChassis?.id||x.category==='movement'||(x.kind==='modifier'&&byId.get(x.parent_component_id)?.category==='movement'))?0:x.weight),couplerWeight);
  const weight=otherParts.reduce((s,x)=>s+x.weight,couplerWeight);
  const nominalTorque=movement.map(x=>Number(x.stats.torque)||0).sort((a,b)=>b-a).reduce((sum,torque,index)=>sum+Math.max(0,torque-2*index),0);
  const efficiency=Number(engine?.stats.efficiency)||0;
  const movementCosts=movement.map(x=>x.base_energy_cost==null?NaN:Number(x.base_energy_cost)).sort((a,b)=>b-a);
  const movementBaseEnergy=movementCosts.length&&movementCosts.every(cost=>Number.isFinite(cost)&&cost>=0)
    ? movementCosts.reduce((sum,cost,index)=>sum+(index===0?cost:Math.ceil(cost/2)),0):null;
  const movementEnergy=energyCost(movementBaseEnergy,efficiency);
  const tireLoss=movement.reduce((sum,x)=>sum+(flatTireProfile(x)?.loss??0),0);
  const torque=Math.max(0,nominalTorque-tireLoss);
  const capacity=chassis?.stats.weight_capacity??null;
  const baseSpeed=movement.length?Math.min(...movement.map(x=>Number(x.stats.base_speed_ft)||0)):0;
  const valid=Boolean(chassis&&engine&&movement.length&&torque>=weight&&capacity!==null&&load<=capacity);
  const speed=valid?baseSpeed+Math.floor((torque-weight)/5)*5:0;
  // Active climbing traits are removed by their faults and restored by repairs.
  // Deep-Bite Cleats replaces the half-speed trait with the full-speed trait.
  const climbFactor=movement.flatMap(c=>c.special_features??[]).reduce((max,f)=>{
    if(f.key==='arachnid_climb')return Math.max(max,1);
    if(f.key==='climbing')return Math.max(max,/full movement speed|equal to its movement speed/i.test(String(f.description??''))?1:0.5);
    return max;
  },0);
  const climbingSpeed=Math.floor(speed*climbFactor);
  // A chassis-mounted drill can bore a path for working ground locomotion.
  // One drill is sufficient; choose the lowest cost if several are fitted.
  const burrowDrills=devices.filter(c=>isPoweredMelee(c)&&!weaponArmId(c)&&c.special_features?.some(f=>f.key==='excavator')&&c.base_energy_cost!=null);
  const hasBurrowing=Boolean(chassis&&burrowDrills.length);
  const burrowingSpeed=hasBurrowing?Math.floor(speed/2):0;
  const burrowingBaseEnergy=hasBurrowing&&movementBaseEnergy!=null?movementBaseEnergy+Math.min(...burrowDrills.map(c=>Number(c.base_energy_cost))):null;
  const burrowingEnergy=burrowingSpeed>0?energyCost(burrowingBaseEnergy,efficiency):null;

  const mountedBalloons=physicalDevices.filter(c=>balloonProfile(c));
  const workingBalloons=mountedBalloons.filter(c=>c.is_functional!==false&&balloonProfile(c).lift>0);
  const mountedPropellers=physicalDevices.filter(c=>c.category==='movement'&&c.subcategory==='propellers');
  const mountedRotors=mountedPropellers.filter(c=>mountConfiguration(c)?.value==='top');
  const workingRotors=mountedRotors.filter(c=>c.is_functional!==false&&Number(c.stats.propulsion_speed_ft)>0);
  const workingPropellers=mountedPropellers.filter(c=>mountConfiguration(c)?.value==='rear'&&c.is_functional!==false&&Number(c.stats.propulsion_speed_ft)>0);
  const passiveLift=workingBalloons.reduce((sum,c)=>sum+balloonProfile(c).lift,0);
  const poweredLift=workingRotors.reduce((sum,c)=>sum+Math.max(0,Number(c.stats.propulsion_speed_ft)||0),0);
  const lift=passiveLift+poweredLift;
  const maxLift=mountedBalloons.reduce((sum,c)=>sum+balloonProfile(c).nominalLift,0)+mountedRotors.reduce((sum,c)=>sum+Math.max(0,Number(c.stats.propulsion_speed_ft)||0),0);
  const hasLiftSystems=mountedBalloons.length+mountedRotors.length>0;
  const liftSources=[...workingBalloons.map(c=>Number(c.stats.vertical_speed_ft)||0),...workingRotors.map(()=>5)];
  const verticalBaseSpeed=liftSources.length?Math.min(...liftSources):0;
  const adequateLift=liftSources.length>0&&lift>=weight;
  const verticalValid=Boolean(chassis&&engine&&adequateLift&&capacity!==null&&load<=capacity);
  const verticalSpeed=verticalValid?verticalBaseSpeed+Math.floor((lift-weight)/5)*5:0;
  const rotorEnergy=workingRotors.reduce((sum,c)=>sum+(energyCost(c.base_energy_cost,efficiency)??0),0);
  const verticalEnergy=liftSources.length?workingBalloons.length+rotorEnergy:null;
  const rotorRequired=poweredLift>0&&passiveLift<weight;
  const flyingSpeed=verticalValid?workingPropellers.reduce((sum,c)=>sum+Math.max(0,Number(c.stats.propulsion_speed_ft)||0),0):0;
  const flyingEnergy=flyingSpeed?workingPropellers.reduce((sum,c)=>sum+(energyCost(c.base_energy_cost,efficiency)??0),0):null;
  const fallReduction=devices.some(c=>(c.special_features??[]).some(f=>['shock_absorption','impact_absorption'].includes(f.key)))?0.5:1;
  const fallRisk=hasLiftSystems&&!adequateLift;
  const missing=[];
  if(!physicalDevices.some(x=>x.subcategory==='engine'))missing.push('Missing Engine');
  if(!physicalChassis)missing.push('Missing Chassis');
  if(!physicalDevices.some(x=>x.subcategory==='operator_station'))missing.push('Missing Operator Station');
  if(!physicalDevices.some(x=>x.category==='movement'))missing.push('Missing Locomotion');
  if(!physicalDevices.some(x=>['melee','ranged'].includes(x.category)))missing.push('Missing Weapon');
  const warnings=[];
  if(movement.length&&movementBaseEnergy==null)warnings.push('Movement energy cost is not configured for all mounted locomotion components.');
  if(capacity!==null&&load>capacity)warnings.push('Chassis load exceeds capacity.');
  if(movement.length&&torque<weight)warnings.push('Insufficient Torque to move.');
  if(hasLiftSystems&&fallRisk)warnings.push('Insufficient Lift to stay airborne. If airborne, the scraphulk falls: 1d6 per 10 ft. fallen + Total Weight ('+weight+').'+(fallReduction===0.5?' Halve the resulting damage (Shock Absorption).':''));
  if(rotorRequired&&adequateLift)warnings.push('Powered Lift required: activate enough top-mounted propellers each round to keep active Lift equal to or above Total Weight. Otherwise the scraphulk falls.');
  if(new Set(movement.map(x=>x.subcategory)).size>1)warnings.push('Mixed locomotion: using the lowest Base Speed for the prototype.');
  const hp=operational.reduce((s,x)=>s+x.hp,0);
  const ac=chassis?(Number(chassis.stats.base_ac)||0)+operational.reduce((s,x)=>s+(Number(x.stats.ac_bonus)||0),0):null;
  const sum=(key,sub)=>devices.filter(x=>Array.isArray(sub)?sub.includes(x.subcategory):x.subcategory===sub).reduce((s,x)=>s+(Number(x.stats[key])||0),0);
  return {abilities:physicalAbilityScores(installed),hp,ac,capacity,load,weight,torque,nominalTorque,tireLoss,hasBalloons:mountedBalloons.length>0,hasRotors:mountedRotors.length>0,hasLiftSystems,hasPropellers:mountedPropellers.some(c=>mountConfiguration(c)?.value==='rear'),canFly:verticalValid,canGroundMove:valid,flyingSpeed,flyingEnergy,lift,maxLift,passiveLift,poweredLift,rotorEnergy,rotorRequired,verticalBaseSpeed,verticalSpeed,verticalEnergy,fallRisk,fallReduction,hasGroundLocomotion:physicalDevices.some(c=>c.category==='movement'&&['legs','wheels','treads'].includes(c.subcategory)),speed,hasClimbing:climbFactor>0,climbFactor,climbingSpeed,hasBurrowing,burrowingSpeed,burrowingBaseEnergy,burrowingEnergy,efficiency,movementBaseEnergy,movementEnergy,
    battery:sum('energy_capacity',['energy_storage','battery']),capacitor:sum('protected_energy',['energy_storage','capacitor']),operators:sum('operator_capacity','operator_station'),missing,warnings};
}
export function energyCost(base,efficiency){return base==null?null:Number(base)===0?0:Math.max(1,base-efficiency)}
// The attachment link may be a direct arm parent, or a separate installed
// weapon linked to an arm by instance ID. A disabled/missing arm is not a ram.
export function isManipulator(c){return c?.kind==='device'&&c.category==='utility'&&['manipulation','manipulator','arm','arms'].includes(c.subcategory)}
export function isPoweredMelee(c){return c?.kind==='device'&&c.category==='melee'&&c.stats?.powered_melee===true}
export function isWeapon(c){return c?.kind==='device'&&['melee','ranged'].includes(c.category)}
export function isShield(c){return c?.kind==='device'&&c.category==='defense'&&c.subcategory==='shield'}
export function isArmAttachment(c){return isWeapon(c)||isShield(c)}
export function weaponArmId(c){return isArmAttachment(c)?(c.stats?.arm_component_id??(c.state==='attached'?c.parent_component_id:null)):null}
// An inoperable weapon still physically occupies its arm until removed.
// Both kinds of weapon share the same single attachment.
export function quickReleaseProfile(armId,items,projects){
  const mounted=mountedComponents(items,projects).filter(c=>c.kind==='device');
  const arm=mounted.find(c=>c.id===armId&&c.state==='installed'&&isManipulator(c)&&c.is_functional!==false&&c.special_features.some(f=>f.key==='quick_release_mount'));
  if(!arm)return null;
  const current=mounted.find(c=>isArmAttachment(c)&&weaponArmId(c)===arm.id)??null;
  const blocked=Boolean(current&&isShield(current));
  const options=blocked?[]:mounted.filter(c=>c.state==='installed'&&isWeapon(c)&&c.is_functional!==false&&!weaponArmId(c));
  return {arm,current,blocked,options};
}
export function availableWeaponArms(items,projects){
  const mounted=mountedComponents(items,projects);
  const occupied=new Set(mounted.filter(isArmAttachment).map(weaponArmId).filter(Boolean));
  return mounted.filter(c=>c.state==='installed'&&isManipulator(c)&&c.is_functional!==false&&!occupied.has(c.id));
}
function workingWeaponArm(c,mounted){
  const id=weaponArmId(c);
  return id?mounted.find(x=>x.id===id&&isManipulator(x)&&x.is_functional!==false):null;
}
export function weaponMountOperational(c,mounted){
  return (!isShield(c)&&!weaponArmId(c))||Boolean(workingWeaponArm(c,mounted));
}
export function shieldPower(c,mounted,efficiency){
  const arm=workingWeaponArm(c,mounted),base=arm?.base_energy_cost??null;
  return {base,cost:energyCost(base,efficiency),available:Boolean(arm)};
}
export function protectionProfile(c){
  if(c?.kind!=='device'||c.category!=='defense'||c.subcategory!=='countermeasure')return null;
  const stats=c.stats??{},count=Math.max(0,Math.floor(Number(stats.protection_slots)||0));
  if(!count)return null;
  const spentSlots=Array.from({length:count},(_,i)=>i+1).filter(i=>stats['protection_'+i+'_spent']===true);
  return {count,spentSlots,spent:spentSlots.length,remaining:count-spentSlots.length,mode:stats.protection_mode==='damage'?'damage':'component',amount:Math.max(0,Number(stats.absorption_amount)||0)};
}
export function weaponMountModifiers(c,mounted){
  const arm=workingWeaponArm(c,mounted),s=arm?.stats??{},melee=c?.category==='melee',ranged=c?.category==='ranged';
  const attack=(melee||ranged)&&arm&&c?.stats?.attack_bonus!=null?(ranged?2:0)+(Number(s.mount_attack_bonus)||0):0;
  return {attack,damage:melee?(Number(s.mount_melee_damage_bonus)||0):0,reach:melee?(Number(s.mount_melee_reach_bonus_ft)||0):0,disadvantage:Boolean((melee||ranged)&&s.mount_attack_disadvantage)};
}
export function rangedMountBonus(c,mounted){
  return c?.category==='ranged'?weaponMountModifiers(c,mounted).attack:0;
}
export function weaponAbilityProfile(c,mounted){
  const scores=physicalAbilityScores(mounted),dexterity=scores.dexterity;
  if(c?.category==='ranged')return {ability:'DEX',score:dexterity.score,modifier:dexterity.modifier,attack:dexterity.modifier,damage:0};
  if(c?.category!=='melee')return {ability:null,score:null,modifier:0,attack:0,damage:0};
  // An arm uses its own STR; a fixed weapon is driven by the chassis.
  const host=weaponArmId(c)?workingWeaponArm(c,mounted):mounted.find(x=>x.kind==='device'&&x.category==='structure'&&x.subcategory==='chassis'&&x.is_functional!==false);
  const strength=componentAbilityScore(host,'strength'),modifier=abilityModifier(strength);
  const finesse=(c.special_features??[]).some(f=>f.key==='finesse')||c.stats?.finesse===true;
  const dexWins=finesse&&dexterity.score!=null&&(strength==null||dexterity.modifier>modifier);
  const used=dexWins?dexterity.modifier:modifier;
  return {ability:dexWins?'DEX':'STR',score:dexWins?dexterity.score:strength,modifier:used,attack:used,damage:used};
}
export function weaponAttackBonus(c,mounted){
  if(c?.stats?.attack_bonus==null||!Number.isFinite(Number(c.stats.attack_bonus)))return null;
  return Number(c.stats.attack_bonus)+weaponMountModifiers(c,mounted).attack+weaponAbilityProfile(c,mounted).attack;
}
export function weaponDamageBonus(c,mounted){
  return (Number(c?.stats?.damage_bonus)||0)+weaponMountModifiers(c,mounted).damage+weaponAbilityProfile(c,mounted).damage;
}
export function manipulatorActionText(c){
  const s=c.stats??{};
  if(!s.grapple_reach_ft)return String(s.action_description??'');
  const reach=Math.max(0,Number(s.grapple_reach_ft)||5);
  const strength=componentAbilityScore(c,'strength'),mod=abilityModifier(strength);
  const armStrength=strength==null?'this arm’s Strength modifier':'this arm’s Strength modifier ('+(mod>=0?'+':'')+mod+')';
  return 'The scraphulk attempts to grapple or shove one target within '+reach+' ft. of it, or lifts or manipulates an object within that reach. The arm must be free of weapons and shields. The scraphulk makes a Strength (Athletics) check using '+armStrength+', contested by the target’s Strength (Athletics) or Dexterity (Acrobatics) check. A target scraphulk uses its own Strength or Dexterity modifier. On a successful grapple, the target is grappled. On a successful shove, the target is knocked prone or pushed 5 ft. away.'+
    (s.grapple_advantage?' The scraphulk has advantage on Strength (Athletics) checks made to grapple a target with this arm.':'')+
    (s.shove_advantage?' The scraphulk has advantage on Strength (Athletics) checks made to shove a target with this arm.':'')+
    (s.precise_manipulation?' The scraphulk has advantage on ability checks made to manipulate delicate objects with this arm.':'')+
    (s.heavy_lifting?' The arm can lift unusually heavy objects, at the DM’s discretion.':'')+
    (s.flexible_manipulation?' The arm can reach around corners and through narrow openings.':'');
}
export function rangedAttackPower(c,mounted,efficiency){
  const weaponBase=c.stats?.action_energy_cost??c.base_energy_cost??null;
  const armId=weaponArmId(c),arm=armId?mounted.find(x=>x.id===armId&&isManipulator(x)):null;
  const armBase=armId?(arm?.base_energy_cost??null):0;
  // Arm-mounted aiming replaces part of the weapon's own mechanism.
  const weaponCost=weaponBase==null?null:armId?Math.ceil(Number(weaponBase)/2):Number(weaponBase);
  const base=weaponCost==null||armBase==null?null:weaponCost+Number(armBase);
  return {base,cost:energyCost(base,efficiency),weaponBase,weaponCost,armBase,available:!armId||Boolean(arm&&arm.is_functional!==false)};
}
export function meleeAttackPower(c,mounted,efficiency){
  const armId=weaponArmId(c);
  const weaponBase=isPoweredMelee(c)?c.base_energy_cost:0;
  const continuousCost=isPoweredMelee(c)?energyCost(weaponBase,efficiency):null;
  if(!armId)return {available:true,base:weaponBase,cost:energyCost(weaponBase,efficiency),charge:true,continuousCost};
  const arm=workingWeaponArm(c,mounted);
  if(!arm)return {available:false,base:null,cost:null,charge:false,continuousCost:null};
  const base=arm.base_energy_cost==null||weaponBase==null?null:Number(arm.base_energy_cost)+Number(weaponBase);
  return {available:true,base,cost:energyCost(base,efficiency),charge:false,continuousCost};
}

export function compatibility(mod,device){
  if(mod.kind!=='modifier'||device.kind==='modifier')return false;
  const c=mod.compatibility??{};
  const cats=c.categories??[],subs=c.subcategories??[],tags=c.tags??[];
  const base=(!cats.length&&!subs.length)||cats.includes(device.category)||subs.includes(device.subcategory);
  return base&&tags.every(tag=>(device.tags??[]).includes(tag))&&(c.magical==null||Boolean(device.magical)===c.magical);
}
// Presentation is derived from the same construction records that change stats.
// Repairs never count as upgrades, and a negative trait does not imply damage.
export function cardPresentation(item,projects,items=[],current=null){
  const p=(projects??[]).filter(x=>x.component_id===item.id);
  const open=p.filter(x=>['available','in_progress'].includes(x.status));
  const building=item.state==='building';
  const c=current??effective(item,items,projects??[]);
  const flatRepairs=flatTireRepairProjects(c);
  const repairs=[...open.filter(x=>x.action_type==='repair'),...flatRepairs];
  const inoperable=c.is_functional===false;
  const damaged=!building&&item.state!=='salvaged'&&(inoperable||repairs.length>0);
  const ready=!building&&item.state!=='salvaged'&&!inoperable;
  const damageNames=damaged?[...new Set(repairs.map(x=>x.name).concat(inoperable&&repairs.length===0?['Inoperable']:[]))]:[];
  const upgraded=item.state!=='salvaged'&&p.some(x=>x.action_type==='upgrade'&&x.status==='completed');
  const state=item.state==='attached'?(items.find(x=>x.id===item.parent_component_id)?.state??'attached'):item.state;
  const location=({unclaimed:'Discover',storage:'In Storage',workshop:'In Workshop',building:'In Workshop',installed:'Mounted',attached:'Mounted',salvaged:'Salvaged'})[state]??labelize(state);
  return {damaged,ready,inoperable,damageNames,building,upgraded,location,condition:item.state==='salvaged'?'Destroyed':building?'Under Construction':damaged?'Damaged':'Ready',
    upgrades:open.filter(x=>x.action_type==='upgrade'),repairs};
}
// A leg damage check occurs when a mounted pair becomes damaged, not every round.
export function legDamageCheck(item,items,projects){
  if(!item||item.state!=='installed'||item.definition?.category!=='movement'||item.definition?.subcategory!=='legs'||item.definition?.kind!=='device')return null;
  const current=effective(item,items,projects);
  const base=Number(current.stats.leg_damage_dc);
  if(!Number.isFinite(base)||base<=0||!cardPresentation(item,projects,items,current).damaged)return null;
  const supports=items.filter(other=>other.id!==item.id&&other.state==='installed'&&other.definition?.category==='movement'&&other.definition?.kind==='device')
    .map(other=>({original:other,current:effective(other,items,projects)}))
    .filter(({original,current})=>!cardPresentation(original,projects,items,current).damaged);
  const reduction=supports.filter(({current})=>current.subcategory==='legs')
    .reduce((sum,{current})=>sum+(Number(current.stats.leg_stability_bonus)||2),0);
  const otherLocomotion=supports.some(({current})=>current.subcategory!=='legs');
  const legsOnlyDC=Math.max(0,base-reduction);
  const dc=otherLocomotion?Math.min(1,legsOnlyDC):legsOnlyDC;
  return {base,dc,otherLocomotion,reduction};
}
export const legStabilityRule='When a pair of legs becomes damaged, the operator controlling Movement must succeed on a Piloting (Wisdom) check or the scraphulk falls prone. The DC is listed in the damage warning and is reduced by 2 for each other undamaged pair of legs (4 for each pair of Colossus Legs). Other undamaged locomotion reduces the DC to a maximum of 1. If the DC is 0, no check is required.';
export function legStabilityTrait(component){
  if(component?.kind!=='device'||component.category!=='movement'||component.subcategory!=='legs')return null;
  const dc=Number(component.stats?.leg_damage_dc),bonus=Number(component.stats?.leg_stability_bonus)||2;
  if(!Number.isFinite(dc)||dc<=0)return null;
  return {key:'leg_stability',name:'Stability',polarity:'neutral',
    description:'When these legs become damaged, the operator controlling Movement must succeed on a DC '+dc+' Piloting (Wisdom) check or the scraphulk falls prone. Reduce the DC by 2 for each other undamaged pair of legs (4 for Colossus Legs). Other undamaged locomotion reduces the DC to a maximum of 1. If the DC is 0, no check is required. While undamaged, this pair of legs reduces the DC of other legs’ damage checks by '+bonus+'.'};
}
export function legDamageCheckText(item,items,projects,operatorNames=[]){
  const check=legDamageCheck(item,items,projects);
  if(!check)return '';
  const names=[...new Set(operatorNames.filter(Boolean))];
  const operator=names.length===1?names[0]:names.length>1?'One of the assigned Movement operators ('+names.join(', ')+')':'The operator controlling Movement';
  return check.dc===0?'When damaged: no Piloting check required (stable support).':
    'When damaged: '+operator+' must succeed on a DC '+check.dc+' Piloting (Wisdom) check or the scraphulk falls prone.';
}
export function statChanges(meta,paths){
  const matches=p=>(p.effects??[]).some(e=>paths.includes(e.path));
  return {upgrade:meta.upgrades.filter(matches),repair:meta.repairs.filter(matches)};
}
// Definition-level repair options are revealed only to the DM. Existing instance
// repairs (including salvage-specific faults) are reused instead of duplicated.
export function visibleRepairProjects(item,projects,definitions,dm,current=null){
  if(item.definition?.kind==='modifier')return [];
  const c=current??effective(item,[item],projects),count=protectionProfile(c)?.count??0;
  const valid=p=>!(p.effects??[]).some(e=>{const match=String(e.path??'').match(/^stats\.protection_(\d+)_spent$/);return match&&Number(match[1])>count;});
  const repairs=projects.filter(p=>p.action_type==='repair'&&['available','in_progress','completed'].includes(p.status)&&(p.status!=='completed'||valid(p)));
  if(!dm)return repairs.filter(p=>p.status!=='completed');
  const d=item.definition??{};
  const matches=u=>{
    if(u.action_type!=='repair')return false;
    if(u.component_definition_id!=null)return u.component_definition_id===item.definition_id;
    const c=u.compatibility??{};
    if(!Object.keys(c).length)return false;
    const cats=c.categories??[],subs=c.subcategories??[],tags=c.tags??[];
    return ((!cats.length&&!subs.length)||cats.includes(d.category)||subs.includes(d.subcategory))
      &&tags.every(t=>(d.tags??[]).includes(t))&&(c.magical==null||Boolean(d.magical)===c.magical);
  };
  const templates=(definitions??[]).filter(u=>matches(u)&&valid(u)&&!projects.some(p=>p.action_type==='repair'&&(p.upgrade_definition_id===u.id||p.name===u.name)))
    .map(u=>({...u,component_id:item.id,progress:0,status:'healthy',template:true,
      canInflict:u.damage_effects!=null||(u.effects??[]).every(e=>e.op==='add'&&typeof e.value==='number')}));
  return [...repairs,...templates].sort((a,b)=>Number(['available','in_progress'].includes(b.status))-Number(['available','in_progress'].includes(a.status))||String(a.name).localeCompare(String(b.name)));
}
export const featureInfo={
  exposed:['Exposed','negative'],
  exposed_operator:['Exposed','negative'],
  fragile:['Fragile','negative'],
  durable:['Durable','positive'],
  finesse:['Finesse','positive'],
  battery:['Energy Storage','positive'],
  ignore_difficult_terrain:['Terrain Adaptation','positive'],
  unstable_firing:['Unstable Firing','negative'],
  flat_tire:['Flat Tires','negative'],
  convert_two_to_one:["Fortune's Favor",'positive']
};
// Vulnerability is separate from physical component weight. Trait bonuses stack.
const vulnerabilityTraitKeys=new Set(['exposed','exposed_operator','fragile']);
function numericVulnerability(v){const value=Number(v);return Number.isFinite(value)?Math.trunc(value):0}
export function traitVulnerability(feature){
 const explicit=feature?.vulnerability??feature?.vulnerability_bonus;
 if(explicit!=null)return numericVulnerability(explicit);
 const key=String(feature?.key??'').toLowerCase();
 return vulnerabilityTraitKeys.has(key)?1:0;
}
export function componentVulnerability(component){
 return numericVulnerability(component.stats?.vulnerability)+
 (component.special_features??[]).reduce((total,feature)=>total+traitVulnerability(feature),0);
}
export function hitLocationTable(components){
 const weighted=components.filter(c=>c.kind!=='modifier').map(c=>{
  const vulnerability=componentVulnerability(c);
  const durable=(c.special_features??[]).some(f=>String(f.key??'').toLowerCase()==='durable');
  return {id:c.id,vulnerability,durable,weight:Math.max(1,1+vulnerability)};
 });
 // Durable halves the relative hit weight after vulnerability is applied.
 // Represent halves as integers, then reduce by the common divisor so
 // a build with only Durable components uses the same dice as a regular build.
 if(weighted.some(c=>c.durable)){
  for(const c of weighted)c.weight*=c.durable?1:2;
  const gcd=(a,b)=>b?gcd(b,a%b):a;
  const divisor=weighted.reduce((g,c)=>gcd(g,c.weight),0);
  for(const c of weighted)c.weight/=divisor;
 }
 const total=weighted.reduce((sum,c)=>sum+c.weight,0);
 if(!total)return null;
 // Keep the familiar small dice for up to 20 weighted locations, then
 // use ordinary percentile dice for up to 100. Ordered dice are only a
 // fallback for exceptionally large builds exceeding 100 weighted locations.
 const dice=total>20?[4,6,8,10,12,20,100]:[4,6,8,10,12,20];
 // Prefer a single roll and the smallest die that divides the pool evenly.
 // If no die at that dice count avoids a reroll, use the smallest sufficient die.
 let count=1,candidates=dice.filter(s=>s>=total);
 while(!candidates.length){count++;candidates=dice.filter(s=>s**count>=total)}
 const sides=candidates.find(s=>s**count%total===0)??candidates[0];
 const outcomes=sides**count;
 const scale=Math.floor(outcomes/total);
 let next=1;
 const entries=weighted.map(c=>{
  const first=next,last=next+c.weight*scale-1;next=last+1;
  return {...c,first,last};
 });
 return {count,sides,outcomes,scale,total,entries,rerollStart:next<=outcomes?next:null};
}
export function hitRange(first,last){return first===last?String(first):first+'–'+last}
export function traitInfo(feature){
  const key=String(feature?.key??'');
  const known=featureInfo[key];
  const polarity=['positive','negative','neutral'].includes(feature?.polarity)?feature.polarity:known?.[1]??'neutral';
  const vulnerability=traitVulnerability(feature);
  const baseDescription=String(feature?.description??'').trim();
  const bonusText=vulnerability?(vulnerability>0?'+'+vulnerability:String(vulnerability))+' Vulnerability.':'';
  const description=bonusText&&!/[+−-]\s*\d+\s+Vulnerability/i.test(baseDescription)?[baseDescription,bonusText].filter(Boolean).join(' '):baseDescription;
  return {key,name:feature?.name??feature?.label??known?.[0]??(labelize(key)||'Trait'),
    description,polarity:vulnerability>0?'negative':vulnerability<0?'positive':polarity,vulnerability};
}
// Trait text is evaluated from current component values, not from stale card text.
function assignedStationTrait(component,trait,resolveName){
  if(component.state!=='installed'||component.subcategory!=='operator_station'||component.kind!=='device'||typeof resolveName!=='function')return trait;
  const names=[...new Set((component.operator_ids??[]).map(resolveName).map(n=>String(n??'').trim()).filter(Boolean))];
  if(!names.length)return trait;
  const people=names.length===1?names[0]:names.length===2?names.join(' and '):names.slice(0,-1).join(', ')+', and '+names.at(-1);
  const seat=people+"'s "+(names.length>1?'shared seat':'seat');
  let description=trait.description;
  if(trait.key==='exposed_operator')description=description.replace(/^The seat provides no cover to its operator\./,seat+' provides no cover to its '+(names.length>1?'operators':'operator')+'.');
  else if(trait.key==='armored_cockpit')description=description.replace(/^Operators in this station have half cover\./,people+(names.length===1?' has':' have')+' half cover in '+(names.length===1?'their seat':'their shared seat')+'.');
  else if(trait.key==='misaligned_controls')description=description.replace(/^The operator of this station has disadvantage/,people+(names.length===1?' has':' have')+' disadvantage');
  if(description===trait.description)description=seat+': '+description;
  return {...trait,description};
}
function manipulatorTrait(component,trait){
  if(!isManipulator(component))return trait;
  const s=component.stats??{},reach=Number(s.mount_melee_reach_bonus_ft)||0,damage=Number(s.mount_melee_damage_bonus)||0,attack=Number(s.mount_attack_bonus)||0;
  const meleeReach=reach?'Melee weapon attacks made with a weapon mounted on this arm have their reach increased by '+reach+' ft.':'';
  const meleeDamage=damage?'Melee weapon attacks made with a weapon mounted on this arm gain a +'+damage+' bonus to damage rolls.':'';
  const accuracy=attack?'Attack rolls made with a weapon mounted on this arm gain an additional +'+attack+' bonus.':'';
  const grapple=s.grapple_advantage?'The scraphulk has advantage on Strength (Athletics) checks made to grapple a target with this arm.':'';
  const shove=s.shove_advantage?'The scraphulk has advantage on Strength (Athletics) checks made to shove a target with this arm.':'';
  const heavy=s.heavy_lifting?'The arm can lift unusually heavy objects, at the DM’s discretion.':'';
  const precision=s.precise_manipulation?'The scraphulk has advantage on ability checks made to manipulate delicate objects with this arm.':'';
  const flexible=s.flexible_manipulation?'The arm can reach around corners and through narrow openings to manipulate objects.':'';
  const descriptions={
    weapon_mount_only:['The scraphulk can use this mount to operate a weapon or shield. The mount cannot grapple, shove, lift, or manipulate objects.'],
    gripping_claw:['While this arm has no weapon or shield mounted on it, the scraphulk can use it to grapple or shove a target, or to lift or manipulate an object.'],
    hydraulic_force:[meleeDamage,grapple,heavy],
    colossal_force:[meleeDamage,grapple,shove,heavy],
    precision_articulation:[accuracy,precision],
    telescoping_reach:[meleeReach,'The scraphulk can grapple a target within '+(Number(s.grapple_reach_ft)||5)+' ft. of it by using this arm.'],
    flexible_articulation:[meleeReach,grapple,flexible],
    arcane_articulation:[accuracy,'The arm is immune to faults that affect mechanical joints, but its arcane bindings can be disrupted.'],
    misaligned_articulation:['Attack rolls made with a weapon mounted on this arm have disadvantage.']
  };
  const description=descriptions[trait.key]?.filter(Boolean).join(' ');
  return description?{...trait,description}:trait;
}
export function componentTraits(component,resolveName,efficiency=null){
  const tire=flatTireProfile(component);
  const protection=protectionProfile(component);
  const traits=(component.special_features??[]).map(traitInfo).filter(f=>!(f.key==='excavator'&&component.state==='installed'&&weaponArmId(component))).map(f=>{
    if(f.key==='continuous_boring'&&isPoweredMelee(component)){
      const installed=component.state==='installed'&&efficiency!=null;
      const cost=installed?energyCost(component.base_energy_cost,efficiency):component.base_energy_cost;
      const description='After hitting a target with the drill, the operator can use their action on subsequent turns to automatically deal the drill’s damage to that target, without making another attack roll, provided neither scraphulk has moved. Doing so requires '+(cost??'—')+' energy'+(installed?'.':' before engine efficiency.');
      return {...f,description};
    }
    if(f.key==='flat_tire'&&tire){
      let description=f.description.replace(/\s*Each flat tire reduces Torque(?: by [^.]+)?\./gi,'').trim();
      const dc=Number(component.stats?.flat_tire_dc);
      if(Number.isFinite(dc)&&dc>0)description=description.replace(/\bDC\s+\d+/i,'DC '+Math.max(1,Math.floor(dc)));
      return {...f,description:(description?description+' ':'')+'Each flat tire reduces Torque.'};
    }
    return assignedStationTrait(component,manipulatorTrait(component,f),resolveName);
  });
  const stability=legStabilityTrait(component);
  if(stability)traits.push(stability);
  if(tire?.flats>0)traits.push({key:'flat_tire_condition',name:'Flat Tire',polarity:'negative',
    description:`${tire.flats} of ${tire.count} tires flat. −${tire.loss} Torque (${tire.perTire} per flat tire).`});
  if(protection)traits.push({key:'protective_layer',name:protection.mode==='damage'?'Ablative Protection':'Component Protection',polarity:protection.remaining?'positive':'negative',
    description:protection.mode==='damage'?'When hit by an attack, sacrifice an intact layer to reduce its damage by '+protection.amount+' (minimum 0). Repair the spent layer before using it again.':'When another component would be damaged, sacrifice an intact layer instead. Regular damage to the scraphulk’s HP still applies. Each spent layer must be repaired.'});
  return traits;
}
export function overviewTraits(items,projects,resolveName){
  const mounted=operationalMountedComponents(mountedComponents(items,projects));
  const grouped=new Map();
  const efficiency=Number(mounted.find(c=>c.category==='power'&&c.subcategory==='engine')?.stats.efficiency)||0;
  for(const component of mounted){
    for(const trait of componentTraits(component,resolveName,efficiency)){
      // The Overview has one combined flat-tire condition; individual losses
      // are shown in the separate wheel-pair trackers.
      if(trait.key==='flat_tire_condition')continue;
      if(trait.key==='continuous_boring'&&!weaponMountOperational(component,mounted))continue;
      if(trait.key==='leg_stability')continue; // one shared rule; individual DCs are shown in Damage
      if(trait.key==='protective_layer')continue; // shown with persistent layer checkboxes
      const key=JSON.stringify([trait.key,trait.name,trait.description,trait.polarity]);
      if(!grouped.has(key))grouped.set(key,{...trait,sources:[]});
      grouped.get(key).sources.push({id:component.id,name:component.name});
    }
  }
  if(mountedComponents(items,projects).some(c=>legStabilityTrait(c)))grouped.set('leg_stability',{key:'leg_stability',name:'Stability',polarity:'neutral',description:legStabilityRule,sources:[]});
  const tires=mounted.map(flatTireProfile).filter(Boolean);
  const flats=tires.reduce((sum,t)=>sum+t.flats,0);
  if(flats){
    const count=tires.reduce((sum,t)=>sum+t.count,0),loss=tires.reduce((sum,t)=>sum+t.loss,0);
    grouped.set('flat_tire_condition',{key:'flat_tire_condition',name:'Flat Tire',polarity:'negative',
      description:`${flats} of ${count} tires flat. −${loss} Torque.`,sources:[]});
  }
  return [...grouped.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
// A positive cost is a burden; a positive capability is a benefit.
const burdens=new Set(['weight','base_energy_cost','adjusted_energy_cost','stats.energy_cost','stats.transport_weight','stats.transport_weight_bonus','stats.vulnerability','stats.leg_damage_dc','stats.flat_tire_dc','stats.action_energy_cost']);
const capabilities=new Set(['stats.strength','stats.dexterity','stats.constitution','stats.mount_attack_bonus','stats.mount_melee_damage_bonus','stats.mount_melee_reach_bonus_ft','stats.grapple_reach_ft','hp','stats.base_ac','stats.ac_bonus','stats.reaction_ac_bonus','stats.ranged_reaction_ac_bonus','stats.ranged_spell_reaction_ac_bonus','stats.reduction_dice_count','stats.reduction_die_sides','stats.protection_slots','stats.absorption_amount','stats.weight_capacity','stats.torque','stats.base_speed_ft','stats.range_ft','stats.long_range_ft','stats.area_size_ft','stats.save_dc','stats.attacks_per_activation','stats.reach_ft','stats.attack_bonus','stats.efficiency','stats.energy_capacity','stats.protected_energy','stats.operator_capacity','stats.damage_dice_count','stats.damage_die_sides','stats.damage_bonus','stats.extra_damage_dice_count','stats.extra_damage_die_sides','stats.extra_damage_bonus','stats.damage','stats.leg_stability_bonus','stats.lift','stats.vertical_speed_ft','stats.propulsion_speed_ft','stats.ground_leap_ft','stats.air_burst_ft']);
export function valuePolarity(path,value){
  if(typeof value!=='number'||!Number.isFinite(value)||value===0)return 'neutral';
  if(burdens.has(path))return value>0?'negative':'positive';
  if(capabilities.has(path))return value>0?'positive':'negative';
  return 'neutral';
}
export function changePolarity(effect){
  if(effect.op==='restore')return 'positive';
  if(effect.op==='add'||effect.op==='step_damage_die')return valuePolarity(effect.path,Number(effect.value));
  if(['is_functional','stats.extra_damage_enabled','stats.grapple_advantage'].includes(effect.path)&&effect.op==='set')return effect.value?'positive':'negative';
  if(effect.path==='special_features'){
    if(effect.op==='append')return traitInfo(effect.value).polarity;
    if(effect.op==='remove_key'){
      const polarity=traitInfo({key:effect.value}).polarity;
      return polarity==='negative'?'positive':polarity==='positive'?'negative':'neutral';
    }
  }
  return 'neutral';
}

// A failed check costs half of each resource, floored independently.
export function missingWorkMaterials(project,team,outcome){
  const half=outcome==='failure';
  const entries=[['Scrap','scrap_cost','scrap'],['Oil','oil_cost','oil'],['Conduit Crystals','crystal_cost','conduit_crystals']];
  return entries.filter(([,cost,stock])=>{
    const full=Math.max(0,Number(project[cost])||0);
    const required=half?Math.floor(full/2):full;
    return (Number(team?.[stock])||0)<required;
  }).map(([name])=>name);
}
export function resourceList(names){
  return new Intl.ListFormat('en-US',{style:'long',type:'conjunction'}).format(names);
}

