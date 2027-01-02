import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dialog={open:false,showModal(){this.open=true},close(){this.open=false},addEventListener(){}};
const detail={innerHTML:''},stub={addEventListener(){}};
globalThis.document={querySelector:s=>s==='#detail'?dialog:s==='#detail-content'?detail:stub,addEventListener(){}};
globalThis.window={addEventListener(){}};
globalThis.location={hash:'',search:'',href:'https://example.test/'};
const source=fs.readFileSync(path.join(dir,'app.js'),'utf8')
  .replace(/from '\.\/model\.js\?[^']+'/, "from '"+pathToFileURL(path.join(dir,'model.js')).href+"'")
  .replace(/\bstart\(\);\s*$/,'export {S,renderDetail,renderOverview,renderStation};');
const {S,renderDetail,renderOverview,renderStation}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function device(id,name,category,subcategory,stats={},other={},def={}) {
 const definition={id:'d-'+id,name,kind:'device',category,subcategory,weight:2,hp:4,base_energy_cost:5,stats,modifier_slots:0,...def};
 return {id,definition_id:definition.id,definition,state:'installed',is_functional:true,...other};
}
const arm=device('arm','Serpentine Arm','utility','manipulation',{
 grapple_reach_ft:10,grapple_advantage:true,flexible_manipulation:true,mount_melee_reach_bonus_ft:5,
 action_description:'Manipulate, grapple or shove with an empty gripper.'
},{},{special_features:[
 {key:'gripping_claw',name:'Gripping Claw',description:'With an empty gripper, can grapple, shove, lift, or manipulate objects using the linked operator’s action.',polarity:'positive'},
 {key:'flexible_articulation',name:'Flexible Articulation',description:'Mounted melee weapons gain +5 ft. reach. Advantage on grapple checks. Can manipulate objects around corners and through narrow openings.',polarity:'positive'}
]});
const engine=device('engine','Engine','power','engine',{efficiency:3});
const seat=device('seat','Control Bench','utility','operator_station',{operator_capacity:1},{operator_ids:['u'],station_links:[arm.id]});
Object.assign(S,{team:{name:'Test',scrap:10,oil:10,conduit_crystals:10},member:{role:'player',display_name:'Pilot'},userId:'u',stationCrew:[{user_id:'u',display_name:'Pilot'}],items:[arm,engine,seat],selected:arm.id,projects:[],repairDefinitions:[],salvageQuotes:{},tab:'workshop'});
for(const state of ['storage','workshop','installed']){
 arm.state=state;renderDetail();
 assert.doesNotMatch(detail.innerHTML,/>\s*(?:Grapple Advantage|Flexible Manipulation|Mount Melee Reach Bonus Ft|true|false)\s*</i);
 assert.doesNotMatch(detail.innerHTML,/With an empty gripper, can/);
 assert.match(detail.innerHTML,/Melee weapon attacks made with a weapon mounted on this arm have their reach increased by 5 ft\./);
 assert.match(detail.innerHTML,/The scraphulk attempts to grapple or shove one target within 10 ft\./);
 assert.match(detail.innerHTML,/The scraphulk has advantage on Strength \(Athletics\) checks/);
}
for(const render of [renderOverview,renderStation]){
 assert.match(render(),/The scraphulk attempts to grapple or shove one target within 10 ft\./);
 assert.doesNotMatch(render(),/With an empty gripper, can/);
}
const lance=device('lance','Lance','melee','piercing',{arm_component_id:arm.id,reach_ft:10,attack_bonus:4,damage_dice_count:2,damage_die_sides:8,damage_type:'piercing'});
S.items.push(lance);seat.station_links=[lance.id];
for(const render of [renderOverview,renderStation]){
 assert.match(render(),/reach 15 ft\./);
 assert.doesNotMatch(render(),/The scraphulk attempts to grapple or shove/);
}
const repair={id:'fault',component_id:arm.id,action_type:'repair',name:'Misaligned Articulation',status:'available',progress:0,required_progress:1,dc:13,scrap_cost:1,oil_cost:1,crystal_cost:0,effects:[{op:'set',path:'stats.mount_attack_disadvantage',value:false}],damage_effects:[{op:'set',path:'stats.mount_attack_disadvantage',value:true}]};
S.projects=[repair];S.selected=arm.id;renderDetail();
assert.match(detail.innerHTML,/Restore normal mounted weapon attacks/);
assert.doesNotMatch(detail.innerHTML,/Mount Attack Disadvantage: False/i);
assert.match(renderOverview(),/Attack rolls made with this arm have disadvantage/);
S.selected=lance.id;renderDetail();
assert.match(detail.innerHTML,/15 ft\. \(\+5 mount\)/);
console.log('Manipulator detail, traits, station, mounted reach, and damage repair copy verified.');
// The live catalogue now supplies physical scores. Verify the stat block,
// mounted rapier selection, and Station display all use the same calculation.
arm.definition.stats.strength=12;
arm.definition.stats.mount_attack_disadvantage=false;
S.projects=[];
const chassis=device('frame','Iron Frame','structure','chassis',{strength:16,constitution:14,base_ac:12,weight_capacity:30});
const wheels=device('wheels','Wheels','movement','wheels',{dexterity:18,base_speed_ft:20,torque:30,tire_count:2});
const armor=device('plate','Plate','structure','armor',{constitution:16});
S.items.push(chassis,wheels,armor);
const rapier=device('rapier','Forged Rapier','melee','piercing',{arm_component_id:arm.id,reach_ft:5,attack_bonus:4,damage_dice_count:2,damage_die_sides:6,damage_type:'piercing'},{},{special_features:[{key:'finesse',name:'Finesse',description:'Use the higher of Strength or Dexterity.',polarity:'positive'}]});
S.items=S.items.filter(x=>x.id!==lance.id).concat(rapier);seat.station_links=[rapier.id];
const overview=renderOverview();
assert.match(overview,/Physical ability scores/);
assert.match(overview,/<dt>STR<\/dt><dd[^>]*>14<span[^>]*>\(\+2\)/);
assert.match(overview,/<dt>DEX<\/dt><dd[^>]*>18<span[^>]*>\(\+4\)/);
assert.match(overview,/<dt>CON<\/dt><dd[^>]*>15<span[^>]*>\(\+2\)/);
for(const render of [renderOverview,renderStation]){
 assert.match(render(),/Forged Rapier\.<\/em><\/strong> <em>Melee Weapon Attack:<\/em> \+8 to hit, reach 10 ft\./);
 assert.match(render(),/2d6 \+ 4 piercing damage/);
}
S.selected=rapier.id;renderDetail();
assert.match(detail.innerHTML,/\+8 \(\+4 DEX\)/);
assert.match(detail.innerHTML,/2d6\+4 \(\+4 DEX\)/);
S.selected=arm.id;renderDetail();
assert.match(detail.innerHTML,/Strength/);
assert.match(detail.innerHTML,/12 \(\+1\)/);
console.log('Physical ability UI and Finesse weapon totals verified.');
