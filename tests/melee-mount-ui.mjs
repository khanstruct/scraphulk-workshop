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
const lance=device('Iron-Tipped Lance','melee','piercing',{reach_ft:10,attack_bonus:4,damage_dice_count:2,damage_die_sides:8,damage_type:'piercing'});
const engine=device('Engine','power','engine',{efficiency:3});
const chassis=device('Chassis','structure','chassis',{base_ac:10,weight_capacity:25});
const arm=device('Basic Hinged Arm','utility','manipulator',{action_description:'Activate the arm.'},{energy_cost_override:6});
const seat=device('Control Bench','utility','operator_station',{operator_capacity:1},{operator_ids:['u'],station_links:[lance.id]});
Object.assign(S,{team:{name:'Test Hulk',scrap:10,oil:10,conduit_crystals:10},member:{role:'crew',display_name:'Pilot'},userId:'u',items:[lance,engine,chassis,seat],selected:lance.id,projects:[],repairDefinitions:[],salvageQuotes:{}});
const charge=/⚡︎ 0<\/strong> <strong><em>Iron-Tipped Lance\.<\/em><\/strong> <em>Melee Weapon Attack:<\/em> \+4 to hit, reach 10 ft\., one target\. <em>Hit:<\/em> 2d8 piercing damage\. Requires at least 10 ft\. of movement directly toward the target before attacking\./;
const powered=/⚡︎ 3<\/strong> <strong><em>Iron-Tipped Lance\.<\/em><\/strong> <em>Melee Weapon Attack:<\/em> \+4 to hit, reach 10 ft\., one target\. <em>Hit:<\/em> 2d8 piercing damage\./;
assert.match(renderOverview(),charge);
assert.match(renderStation(),charge);
renderDetail();assert.doesNotMatch(detail.innerHTML,/Energy Cost/);
S.items.push(arm);
lance.stats_overrides={arm_component_id:arm.id};
assert.match(renderOverview(),powered);
assert.match(renderStation(),powered);
assert.doesNotMatch(renderOverview(),/Requires at least 10 ft\.|<em>Basic Hinged Arm\.<\/em>/);
renderDetail();assert.doesNotMatch(detail.innerHTML,/Arm Component Id|Energy Cost/);
arm.energy_cost_override=2;
assert.match(renderOverview(),/⚡︎ 1<\/strong> <strong><em>Iron-Tipped Lance\./);
arm.is_functional=false;
assert.doesNotMatch(renderOverview(),/<em>Iron-Tipped Lance\.<\/em>/);
assert.doesNotMatch(renderStation(),/<em>Iron-Tipped Lance\.<\/em>/);
arm.is_functional=true;arm.state='workshop';
assert.doesNotMatch(renderOverview(),/<em>Iron-Tipped Lance\.<\/em>/);
arm.state='installed';delete lance.stats_overrides;lance.state='attached';lance.parent_component_id=arm.id;arm.energy_cost_override=6;
assert.match(renderOverview(),powered);
assert.doesNotMatch(renderOverview(),/Requires at least 10 ft\./);
lance.state='installed';delete lance.parent_component_id;
assert.match(renderOverview(),charge);
console.log('Charge-mounted and arm-powered melee actions, station view, efficiency minimum, disabled arms and card energy visibility passed.');
