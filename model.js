export const categoryInfo={structure:['Structure','▣'],movement:['Movement','◈'],melee:['Melee','⚔'],ranged:['Ranged','◎'],armor:['Armor','⛨'],power:['Power','ϟ'],utility:['Utility','⚒']};
export const labelize = value => String(value??'').replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
const clone = v => JSON.parse(JSON.stringify(v));
export function applyEffect(target,e){
  const segments=String(e.path??'').split('.');
  if(!segments.every(k=>/^[a-z_][a-z0-9_]*$/i.test(k)&&!['__proto__','constructor','prototype'].includes(k)))return;
  let node=target;
  for(const k of segments.slice(0,-1)){if(!node[k]||typeof node[k]!=='object'||Array.isArray(node[k]))node[k]={};node=node[k];}
  const k=segments.at(-1);
  if(e.op==='add' && Number.isFinite(Number(e.value)))node[k]=Number(node[k]??0)+Number(e.value);
  else if(e.op==='set')node[k]=clone(e.value);
  else if(e.op==='remove_key' && Array.isArray(node[k]))node[k]=node[k].filter(x=>x.key!==e.value);
  else if(e.op==='append' && Array.isArray(node[k]))node[k].push(clone(e.value));
}
export function effective(item,items,projectList,includeModifiers=true){
  const d=item.definition??{};
  const result={...clone(d),id:item.id,definition_id:item.definition_id,state:item.state,parent_component_id:item.parent_component_id,source_region:item.source_region,is_functional:item.is_functional,
    name:item.name_override??d.name??'Unknown component',
    weight:item.weight_override??d.weight??0,hp:item.hp_override??d.hp??0,base_energy_cost:item.energy_cost_override??d.base_energy_cost??null,
    stats:{...clone(d.stats??{}),...clone(item.stats_overrides??{})},
    special_features:clone(item.feature_overrides??d.special_features??[]),compatibility:clone(d.compatibility??{}),modifier_effects:clone(d.modifier_effects??[])};
  const done=projectList.filter(p=>p.component_id===item.id&&p.status==='completed').sort((a,b)=>String(a.completed_at??'').localeCompare(String(b.completed_at??''))||String(a.id).localeCompare(String(b.id)));
  for(const p of done)for(const e of p.effects??[])applyEffect(result,e);
  if(includeModifiers)for(const m of items.filter(x=>x.parent_component_id===item.id&&x.state==='attached')){
    const mod=effective(m,items,projectList,false);for(const e of mod.modifier_effects??[])applyEffect(result,e);
  }
  result.weight=Math.max(0,Number(result.weight)||0);result.hp=Math.max(0,Number(result.hp)||0);
  if(result.base_energy_cost!=null)result.base_energy_cost=Math.max(1,Number(result.base_energy_cost)||1);
  return result;
}
export function computeOverview(items,projects){
  const effectiveItems=items.map(i=>effective(i,items,projects));
  const byId=new Map(effectiveItems.map(x=>[x.id,x]));
  const installed=effectiveItems.filter(x=>x.state==='installed'||(x.state==='attached'&&byId.get(x.parent_component_id)?.state==='installed'));
  const devices=installed.filter(x=>x.kind!=='modifier');
  const chassis=devices.find(x=>x.category==='structure'&&x.subcategory==='chassis');
  const engine=devices.find(x=>x.category==='power'&&x.subcategory==='engine');
  const movement=devices.filter(x=>x.category==='movement');
  const load=installed.reduce((sum,x)=>sum+((x.id===chassis?.id||x.category==='movement'||(x.kind==='modifier'&&byId.get(x.parent_component_id)?.category==='movement'))?0:x.weight),0);
  const weight=installed.reduce((s,x)=>s+x.weight,0);
  const torque=movement.map(x=>Number(x.stats.torque)||0).sort((a,b)=>b-a).reduce((s,t,i)=>s+Math.max(0,t-5*i),0);
  const capacity=chassis?.stats.weight_capacity??null;
  const baseSpeed=movement.length?Math.min(...movement.map(x=>Number(x.stats.base_speed_ft)||0)):0;
  const valid=Boolean(chassis&&engine&&movement.length&&torque>=weight&&capacity!==null&&load<=capacity);
  const warnings=[];
  if(!chassis)warnings.push('No chassis installed.');
  if(!engine)warnings.push('No engine installed.');
  if(!movement.length)warnings.push('No locomotion installed.');
  if(capacity!==null&&load>capacity)warnings.push('Chassis load exceeds capacity.');
  if(movement.length&&torque<weight)warnings.push('Insufficient Torque to move.');
  if(new Set(movement.map(x=>x.subcategory)).size>1)warnings.push('Mixed locomotion: using the lowest Base Speed for the prototype.');
  const hp=installed.reduce((s,x)=>s+x.hp,0);
  const ac=chassis?(Number(chassis.stats.base_ac)||0)+installed.reduce((s,x)=>s+(Number(x.stats.ac_bonus)||0),0):null;
  const sum=(key,sub)=>devices.filter(x=>x.subcategory===sub).reduce((s,x)=>s+(Number(x.stats[key])||0),0);
  return {hp,ac,capacity,load,weight,torque,speed:valid?baseSpeed+Math.floor((torque-weight)/5)*5:0,efficiency:Number(engine?.stats.efficiency)||0,
    battery:sum('energy_capacity','battery'),capacitor:sum('protected_energy','capacitor'),operators:sum('operator_capacity','operator_station'),warnings};
}
export function energyCost(base,efficiency){return base==null?null:Math.max(1,base-efficiency)}
export function compatibility(mod,device){
  if(mod.kind!=='modifier'||device.kind==='modifier')return false;
  const c=mod.compatibility??{};
  return !Object.keys(c).length||c.categories?.includes(device.category)||c.subcategories?.includes(device.subcategory);
}
// Presentation is derived from the same construction records that change stats.
// Repairs never count as upgrades, and a negative trait does not imply damage.
export function cardPresentation(item,projects,items=[]){
  const p=(projects??[]).filter(x=>x.component_id===item.id);
  const open=p.filter(x=>['available','in_progress'].includes(x.status));
  const damaged=item.is_functional===false||open.some(x=>x.action_type==='repair');
  const upgraded=p.some(x=>x.action_type==='upgrade'&&x.status==='completed');
  const state=item.state==='attached'?(items.find(x=>x.id===item.parent_component_id)?.state??'attached'):item.state;
  const location=({unclaimed:'Discover',storage:'In Storage',workshop:'In Workshop',installed:'Mounted',attached:'Mounted'})[state]??labelize(state);
  return {damaged,upgraded,location,condition:damaged?'Damaged':'Ready',
    upgrades:open.filter(x=>x.action_type==='upgrade'),repairs:open.filter(x=>x.action_type==='repair')};
}
export function statChanges(meta,paths){
  const matches=p=>(p.effects??[]).some(e=>paths.includes(e.path));
  return {upgrade:meta.upgrades.filter(matches),repair:meta.repairs.filter(matches)};
}
export const featureInfo={
  battery:['Energy Storage','positive'],
  ignore_difficult_terrain:['Terrain Adaptation','positive'],
  unstable_firing:['Unstable Firing','negative'],
  flat_tire:['Flat Tires','negative'],
  convert_two_to_one:['Die Conversion','positive']
};
export function traitInfo(feature){
  const key=String(feature?.key??'');
  const known=featureInfo[key];
  const polarity=['positive','negative','neutral'].includes(feature?.polarity)?feature.polarity:known?.[1]??'neutral';
  return {key,name:feature?.name??feature?.label??known?.[0]??(labelize(key)||'Trait'),
    description:feature?.description??'',polarity};
}
// A positive cost is a burden; a positive capability is a benefit.
const burdens=new Set(['weight','base_energy_cost','adjusted_energy_cost','stats.energy_cost','stats.transport_weight','stats.transport_weight_bonus']);
const capabilities=new Set(['hp','stats.base_ac','stats.ac_bonus','stats.weight_capacity','stats.torque','stats.base_speed_ft','stats.range_ft','stats.reach_ft','stats.attack_bonus','stats.efficiency','stats.energy_capacity','stats.protected_energy','stats.operator_capacity','stats.damage_dice_count','stats.damage_die_sides','stats.damage_bonus','stats.damage']);
export function valuePolarity(path,value){
  if(typeof value!=='number'||!Number.isFinite(value)||value===0)return 'neutral';
  if(burdens.has(path))return value>0?'negative':'positive';
  if(capabilities.has(path))return value>0?'positive':'negative';
  return 'neutral';
}
export function changePolarity(effect){
  if(effect.op==='add')return valuePolarity(effect.path,Number(effect.value));
  if(effect.path==='special_features'){
    if(effect.op==='append')return traitInfo(effect.value).polarity;
    if(effect.op==='remove_key'){
      const polarity=traitInfo({key:effect.value}).polarity;
      return polarity==='negative'?'positive':polarity==='positive'?'negative':'neutral';
    }
  }
  return 'neutral';
}
