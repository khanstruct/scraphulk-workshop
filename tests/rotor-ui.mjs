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
const rotor=device('Arcane Vortex','movement','propellers',2,{propulsion_speed_ft:30,action_name:'Propeller',action_description:'The operator channels energy.'},6,{stats_overrides:{mount_configuration:'top'}});
const seat=device('Control Bench','utility','operator_station',1,{operator_capacity:1},1,{operator_ids:['u'],station_links:['movement']});
const engine=device('Engine','power','engine',6,{efficiency:3});
const chassis=device('Chassis','structure','chassis',4,{base_ac:10,weight_capacity:25});
Object.assign(S,{team:{name:'Test Hulk',scrap:10,oil:10,conduit_crystals:10},member:{role:'crew',display_name:'Pilot'},userId:'u',items:[rotor,seat,engine,chassis],selected:rotor.id,projects:[],repairDefinitions:[],salvageQuotes:{}});
let html=renderOverview();assert.match(html,/Lift \(potential\)/);assert.match(html,/Passive 0 \+ powered 30/);assert.match(html,/Powered Lift required/);assert.match(html,/Top-Mounted: activate each round to provide 30 powered Lift/);
assert.match(renderStation(),/Top-Mounted: activate each round/);
renderDetail();assert.match(detail.innerHTML,/Powered Lift/);assert.match(detail.innerHTML,/Top-Mounted/);assert.match(detail.innerHTML,/Base Vertical Speed/);assert.doesNotMatch(detail.innerHTML,/Propulsion Speed/);
rotor.stats_overrides.mount_configuration='rear';html=renderOverview();assert.doesNotMatch(html,/Lift \(potential\)/);assert.match(html,/Rear-Mounted: Unavailable until sufficient Lift is maintained/);
rotor.state='workshop';renderDetail();assert.match(detail.innerHTML,/configuration-install-form/);assert.match(detail.innerHTML,/value="rear"/);assert.match(detail.innerHTML,/value="top"/);
console.log('Rotor card, mount choice, Overview and Station conditional lift display passed.');
rotor.state='installed';rotor.stats_overrides.mount_configuration='top';assert.match(renderOverview(),/Arcane Vortex \(Top-Mounted\)/);
renderDetail();assert.match(detail.innerHTML,/<h2>Arcane Vortex \(Top-Mounted\)<\/h2>/);
rotor.state='workshop';renderDetail();assert.match(detail.innerHTML,/<h2>Arcane Vortex<\/h2>/);
console.log('Configuration suffix appears only while installed.');
