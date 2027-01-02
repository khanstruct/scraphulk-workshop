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
const leg=device('Springheel Legs','movement','legs',{torque:25,base_speed_ft:15,leg_damage_dc:16,leg_stability_bonus:2,action_name:'Mechanical Leap',action_energy_cost:8,action_description:'Leap up to 30 feet.'});
const piston=device('Piston Legs','movement','legs',{torque:30,base_speed_ft:15,leg_damage_dc:14,leg_stability_bonus:2,ac_bonus:1});
const wheel=device('Wheels','movement','wheels',{torque:20,tire_count:2,base_speed_ft:25});
const seat=device('Control Bench','utility','operator_station',{operator_capacity:1},{operator_ids:['u'],station_links:['movement']});
const engine=device('Engine','power','engine',{efficiency:3});
const chassis=device('Chassis','structure','chassis',{base_ac:10,weight_capacity:25});
const fault={id:'f',component_id:piston.id,name:'Ruptured Piston',action_type:'repair',status:'available',effects:[{op:'add',path:'stats.torque',value:20}],damage_effects:[{op:'add',path:'stats.torque',value:-20}],required_progress:2,dc:14};
Object.assign(S,{team:{name:'Test Hulk',scrap:10,oil:10,conduit_crystals:10},member:{role:'crew',display_name:'Pilot'},userId:'u',items:[leg,piston,seat,engine,chassis],selected:piston.id,projects:[fault],repairDefinitions:[],salvageQuotes:{}});
assert.match(renderOverview(),/Pilot must succeed on a DC 12 Piloting \(Wisdom\) check or the scraphulk falls prone/);
assert.match(renderOverview(),/⚡︎ 5<\/strong> <strong><em>Mechanical Leap\./);
assert.match(renderStation(),/Mechanical Leap/);
assert.match(renderStation(),/Pilot must succeed on a DC 12 Piloting/);
renderDetail();assert.match(detail.innerHTML,/Pilot must succeed on a DC 12 Piloting \(Wisdom\) check/);
assert.doesNotMatch(detail.innerHTML,/>Damage Check DC<|>Stability Bonus</);
assert.match(detail.innerHTML,/>Stability</);
assert.match(detail.innerHTML,/DC 14 Piloting/);
S.items.push(wheel);assert.match(renderOverview(),/DC 1 Piloting \(Wisdom\) check/);
S.selected=leg.id;renderDetail();assert.match(detail.innerHTML,/⚡︎ 8 \(5\) Mechanical Leap/);
S.projects=[{...fault,status:'completed'}];assert.doesNotMatch(renderOverview(),/When damaged: Pilot must/);
assert.doesNotMatch(renderStation(),/When damaged: Pilot must/);
console.log('Leg damage UI, adjusted leap cost, and pilot station access passed.');

S.items=[piston,seat,engine,chassis];S.projects=[{...fault,damage_effects:[{op:'set',path:'is_functional',value:false}]}];
assert.match(renderStation(),/Pilot must succeed on a DC 14 Piloting/);
assert.match(renderOverview(),/Pilot must succeed on a DC 14 Piloting/);
seat.station_links=[];assert.doesNotMatch(renderStation(),/Pilot must succeed/);
