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
const legs=device('Arachnid Legs','movement','legs',2,{torque:26,base_speed_ft:20},5);
legs.definition.special_features=[{key:'arachnid_climb',name:'Climbing',description:'The scraphulk has a climbing speed equal to its movement speed.'}];
const tread=device('Clamber Treads','movement','treads',3,{torque:30,base_speed_ft:15},5);
tread.definition.special_features=[{key:'climbing',name:'Climbing',description:'Can traverse steep inclines and climb vertical surfaces at half its movement speed.'}];
const seat=device('Control Bench','utility','operator_station',1,{operator_capacity:1},1,{operator_ids:['u'],station_links:['movement']});
const engine=device('Engine','power','engine',6,{efficiency:3});
const chassis=device('Chassis','structure','chassis',4,{base_ac:10,weight_capacity:25});
const balloon=device('Balloon','movement','balloon',3,{lift:40,vertical_speed_ft:5,balloon_count:1});
Object.assign(S,{team:{name:'Test Hulk',scrap:10,oil:10,conduit_crystals:10},member:{role:'crew',display_name:'Pilot'},userId:'u',items:[legs,seat,engine,chassis],selected:legs.id,projects:[],repairDefinitions:[],salvageQuotes:{}});
let html=renderOverview();assert.match(html,/Movement Speed/);assert.match(html,/Climbing Speed/);assert.match(html,/Equal to Movement Speed/);assert.match(renderStation(),/Climbing Speed 30 ft/);
S.projects=[{id:'fault',component_id:legs.id,action_type:'repair',status:'available',damage_effects:[{op:'remove_key',path:'special_features',value:'arachnid_climb'}]}];assert.doesNotMatch(renderOverview(),/Climbing Speed/);
S.items=[tread,seat,engine,chassis,balloon];S.projects=[];html=renderOverview();assert.match(html,/Flying Speed/);assert.match(html,/Half Movement Speed, rounded down/);assert.match(renderStation(),/Climbing Speed 12 ft/);
S.projects=[{id:'upgrade',component_id:tread.id,action_type:'upgrade',status:'completed',effects:[{op:'remove_key',path:'special_features',value:'climbing'},{op:'append',path:'special_features',value:{key:'climbing',description:'Can traverse steep inclines and climb vertical surfaces at its full movement speed.'}}]}];
html=renderOverview();assert.match(html,/Equal to Movement Speed/);assert.match(renderStation(),/Climbing Speed 25 ft/);
console.log('Climbing Speed for Arachnid Legs, Clamber Treads, damage and full-speed upgrades; updated speed labels passed.');
