import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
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
function device(id,category,subcategory,stats={},others={}){
 const definition={id:'d-'+id,name:id,kind:'device',category,subcategory,weight:2,hp:4,base_energy_cost:5,stats,modifier_slots:0};
 return {id,definition_id:definition.id,definition,state:'installed',is_functional:true,...others};
}
const cannon=device('Scrap Cannon','ranged','launcher',{range_ft:90,attack_bonus:5,damage_dice_count:3,damage_die_sides:10,damage_bonus:2,damage_type:'piercing'},{energy_cost_override:6});
const engine=device('Engine','power','engine',{efficiency:3});
const chassis=device('Chassis','structure','chassis',{base_ac:10,weight_capacity:25});
const arm=device('Hinged Arm','utility','manipulation',{action_description:'Move arm.'},{energy_cost_override:6});
const busy=device('Occupied Arm','utility','manipulation',{},{energy_cost_override:5});
const lance=device('Lance','melee','piercing',{arm_component_id:busy.id,reach_ft:10,attack_bonus:4,damage_dice_count:2,damage_die_sides:8,damage_type:'piercing'});
const seat=device('Control Bench','utility','operator_station',{operator_capacity:1},{operator_ids:['u'],station_links:[cannon.id]});
Object.assign(S,{team:{name:'Test Hulk',scrap:10,oil:10,conduit_crystals:10},member:{role:'player',display_name:'Pilot'},userId:'u',stationCrew:[{user_id:'u',display_name:'Pilot'}],items:[cannon,engine,chassis,seat,arm,busy,lance],selected:cannon.id,projects:[],repairDefinitions:[],salvageQuotes:{},tab:'workshop'});
const fixed=/⚡︎ 3<\/strong> <strong><em>Scrap Cannon\.<\/em><\/strong> <em>Ranged Weapon Attack:<\/em> \+5 to hit, range 90\/180 ft\., one target\./;
const mounted=/⚡︎ 6<\/strong> <strong><em>Scrap Cannon\.<\/em><\/strong> <em>Ranged Weapon Attack:<\/em> \+7 to hit, range 90\/180 ft\., one target\./;
assert.match(renderOverview(),fixed);assert.match(renderStation(),fixed);
cannon.state='workshop';renderDetail();
assert.match(detail.innerHTML,/id="weapon-install-form"/);
assert.match(detail.innerHTML,/value="chassis">Chassis — ⚡ 3 Energy/);
assert.match(detail.innerHTML,/value="Hinged Arm">Hinged Arm — ⚡ 6 Energy · \+2 to hit/);
assert.doesNotMatch(detail.innerHTML,/value="Occupied Arm"/);
cannon.state='installed';cannon.stats_overrides={arm_component_id:arm.id};
assert.match(renderOverview(),mounted);assert.match(renderStation(),mounted);
assert.doesNotMatch(renderOverview(),/<em>Hinged Arm\.<\/em>/);
renderDetail();assert.match(detail.innerHTML,/Energy Cost \(Weapon \+ Arm\)<\/div><div class="value value-negative">9 \(6\)/);
assert.match(detail.innerHTML,/\+7 \(\+2 mount\)/);assert.match(detail.innerHTML,/3 weapon \(half of 6, rounded up\) \+ 6 arm; engine efficiency applied once/);
assert.match(renderOverview(),/Hinged Arm[^<]*<\/span><br><span class="kind"/); // arm remains its own component
lance.state='workshop';delete lance.stats_overrides;S.selected=lance.id;renderDetail();assert.doesNotMatch(detail.innerHTML,/value="Hinged Arm"/);
arm.is_functional=false;assert.doesNotMatch(renderOverview(),/<em>Scrap Cannon\.<\/em>/);
S.selected=cannon.id;renderDetail();assert.match(detail.innerHTML,/Mounted arm is inoperable or unavailable/);
arm.is_functional=true;
S.projects=[{id:'upgrade',component_id:cannon.id,action_type:'upgrade',status:'completed',effects:[{op:'add',path:'stats.attack_bonus',value:1},{op:'add',path:'base_energy_cost',value:-1}]}];
assert.match(renderOverview(),/⚡︎ 6<\/strong> <strong><em>Scrap Cannon\.<\/em><\/strong> <em>Ranged Weapon Attack:<\/em> \+8 to hit/);
S.projects=[];cannon.stats_overrides={arm_component_id:null};assert.match(renderOverview(),fixed);
// Save-based projectors do not get a to-hit bonus, but still use combined energy.
const projector=device('Projector','ranged','projector',{action_description:'DC 14 Dexterity save or take 2d6 fire damage.',arm_component_id:arm.id},{energy_cost_override:5});
S.items.push(projector);assert.match(renderOverview(),/⚡︎ 6<\/strong> <strong><em>Projector\.<\/em><\/strong> DC 14 Dexterity save/);
console.log('Ranged chassis and arm mounting, discounted combined Energy, +2 to hit, shared occupancy, disabled arm, effect upgrades, and save-based weapons passed.');
