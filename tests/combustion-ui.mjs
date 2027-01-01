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
const thruster=device('Dragonbreath Thruster','movement','combustion',{ground_leap_ft:20,air_burst_ft:30,action_name:'Dragonbreath Burst',action_description:'Activate once per round. Provides no sustained Lift.'},{energy_cost_override:7});
const seat=device('Control Bench','utility','operator_station',{operator_capacity:1},{operator_ids:['u'],station_links:['movement']});
const engine=device('Engine','power','engine',{efficiency:3});
const chassis=device('Chassis','structure','chassis',{base_ac:10,weight_capacity:25});
Object.assign(S,{team:{name:'Test Hulk',scrap:10,oil:10,conduit_crystals:10},member:{role:'crew',display_name:'Pilot'},userId:'u',items:[thruster,seat,engine,chassis],selected:thruster.id,projects:[],repairDefinitions:[],salvageQuotes:{}});
let html=renderOverview();assert.match(html,/⚡︎ 4<\/strong> <strong><em>Dragonbreath Burst\./);assert.match(html,/Rear-Mounted: propel the scraphulk up to 30 ft/);assert.doesNotMatch(html,/Bottom-Mounted: while grounded/);
assert.match(renderStation(),/Rear-Mounted: propel/);
renderDetail();assert.match(detail.innerHTML,/Configuration/);assert.match(detail.innerHTML,/Horizontal Thrust/);assert.doesNotMatch(detail.innerHTML,/Ground Leap/);
thruster.stats_overrides={mount_configuration:'bottom'};
html=renderOverview();assert.match(html,/Bottom-Mounted: while grounded, leap up to 20 ft/);assert.doesNotMatch(html,/Rear-Mounted: propel/);
assert.match(renderStation(),/Bottom-Mounted: while grounded/);
renderDetail();assert.match(detail.innerHTML,/Ground Leap/);assert.doesNotMatch(detail.innerHTML,/Horizontal Thrust/);
S.projects=[{id:'u1',component_id:thruster.id,action_type:'upgrade',status:'completed',effects:[{op:'add',path:'stats.ground_leap_ft',value:5},{op:'add',path:'stats.air_burst_ft',value:5}]}];
assert.match(renderOverview(),/leap up to 25 ft/);thruster.stats_overrides.mount_configuration='rear';assert.match(renderStation(),/up to 35 ft\. horizontally/);
thruster.state='workshop';renderDetail();assert.match(detail.innerHTML,/configuration-install-form/);assert.match(detail.innerHTML,/value="rear"/);assert.match(detail.innerHTML,/value="bottom"/);
assert.match(detail.innerHTML,/Ground Leap/);assert.match(detail.innerHTML,/Horizontal Thrust/);
console.log('Combustion mounted modes, workshop choice, station actions, adjusted Energy and dynamic upgrades passed.');
