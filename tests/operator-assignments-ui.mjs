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
function device(id,category,subcategory,weight,stats,base_energy_cost=1,extra={}){
 const definition={id:'d-'+id,name:id,kind:'device',category,subcategory,weight,hp:4,base_energy_cost,stats,modifier_slots:0};
 return {id,definition_id:definition.id,definition,state:'installed',is_functional:true,...extra};
}
const station=device('seat','utility','operator_station',1,{operator_capacity:2},1,{operator_ids:['lyra','glim'],station_links:['movement','lance']});
const shared=device('shared-seat','utility','operator_station',1,{operator_capacity:1},1,{operator_ids:['swan'],station_links:['lance']});
const empty=device('empty-seat','utility','operator_station',1,{operator_capacity:1},1,{operator_ids:[],station_links:['cannon']});
const engine=device('engine','power','engine',6,{efficiency:3});
const chassis=device('chassis','structure','chassis',4,{base_ac:10,weight_capacity:30});
const battery=device('battery','power','energy_storage',1,{energy_capacity:5});
const legs=device('legs','movement','legs',2,{torque:35,base_speed_ft:20},5);
legs.definition.special_features=[{key:'arachnid_climb',description:'Climb at movement speed.'}];
const balloon=device('balloon','movement','balloon',2,{lift:50,vertical_speed_ft:5,balloon_count:1});
const props=device('propeller','movement','propellers',1,{propulsion_speed_ft:20,action_name:'Propeller',action_description:'Engage the drive.'},4);
const thruster=device('thruster','movement','combustion',1,{ground_leap_ft:20,air_burst_ft:30,action_name:'Thruster Burst',action_description:'Once per round.'},6);
const arm=device('arm','utility','manipulation',1,{},6);
const lance=device('lance','melee','piercing',2,{arm_component_id:arm.id,reach_ft:10,damage_type:'piercing',attack_bonus:4,damage_dice_count:2,damage_die_sides:8});
lance.definition.name='Iron-Tipped Lance';
const cannon=device('cannon','ranged','launcher',2,{range_ft:60,long_range_ft:120,damage_type:'piercing',attack_bonus:5,damage_dice_count:3,damage_die_sides:10},5);
cannon.definition.name='Scrap Cannon';
Object.assign(S,{team:{name:'Test Hulk',scrap:10,oil:10,conduit_crystals:10},member:{role:'player',display_name:'Lyra'},userId:'lyra',stationCrew:[{user_id:'lyra',display_name:'Lyra'},{user_id:'glim',display_name:'Glim'},{user_id:'swan',display_name:'Swan'}],items:[station,shared,empty,engine,chassis,battery,legs,balloon,props,thruster,arm,lance,cannon],projects:[],repairDefinitions:[],salvageQuotes:{}});
function card(html,id){
 const start=html.indexOf('data-action="open" data-id="'+id+'"');
 assert.ok(start>=0,'Missing card '+id);
 return html.slice(start,html.indexOf('</button>',start));
}
function core(html,name){
 const start=html.indexOf('<dt>'+name);
 assert.ok(start>=0,'Missing core '+name);
 return html.slice(start,html.indexOf('</dd>',start));
}
function action(html,name){
 const start=html.indexOf('<strong><em>'+name+'.</em></strong>');
 assert.ok(start>=0,'Missing action '+name);
 return html.slice(start,html.indexOf('</article>',start));
}
let html=renderOverview();
// An empty station's link does not count as an assigned operator.
assert.match(html,/Unassigned Functions: Scrap Cannon/);
assert.doesNotMatch(html,/Unassigned Functions:[^<]*Movement/);
for(const label of ['Movement Speed','Climbing Speed','Flying Speed','Vertical Movement'])assert.match(core(html,label),/Assigned to Lyra and Glim/);
assert.match(action(html,'Propeller'),/Assigned to Lyra and Glim/);
assert.match(action(html,'Thruster Burst'),/Assigned to Lyra and Glim/);
assert.match(action(html,'Iron-Tipped Lance'),/Assigned to Lyra, Glim, and Swan/);
assert.match(action(html,'Scrap Cannon'),/\(Unassigned\)/);
assert.match(card(html,'arm'),/Assigned to Lyra, Glim, and Swan/);
assert.match(card(html,'lance'),/Assigned to Lyra, Glim, and Swan/);
assert.match(card(html,'legs'),/Assigned to Lyra and Glim/);
assert.match(card(html,'balloon'),/Assigned to Lyra and Glim/);
assert.match(card(html,'cannon'),/\(Unassigned\)/);
assert.match(card(html,'seat'),/Assigned to Lyra and Glim/);
for(const id of ['engine','chassis','battery'])assert.doesNotMatch(card(html,id),/operator-assignment|Unassigned/);
// Linking the remaining action removes the warning.
shared.station_links.push('cannon');
html=renderOverview();
assert.doesNotMatch(html,/Unassigned Functions:/);
assert.match(action(html,'Scrap Cannon'),/Assigned to Swan/);
// All grouped locomotion loses its assignment together.
station.station_links=['lance'];
html=renderOverview();assert.match(html,/Unassigned Functions: Movement/);
for(const label of ['Movement Speed','Climbing Speed','Flying Speed','Vertical Movement'])assert.match(core(html,label),/\(Unassigned\)/);
assert.match(action(html,'Thruster Burst'),/\(Unassigned\)/);
// An unusable weapon doesn't generate an unassigned-function warning.
cannon.is_functional=false;shared.station_links=['lance'];html=renderOverview();
assert.doesNotMatch(html,/Unassigned Functions:[^<]*Scrap Cannon/);
console.log('Operator assignments on movement, actions and installed components; multi-operator links and unassigned warning passed.');
