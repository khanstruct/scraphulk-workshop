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
function device(id,category,subcategory,weight,stats={},others={}){
 const definition={id:'d-'+id,name:id,kind:'device',category,subcategory,weight,hp:4,base_energy_cost:1,stats,modifier_slots:0};
 return {id,definition_id:definition.id,definition,state:'installed',is_functional:true,...others};
}
const balloon=device('Triple Aerostat','movement','balloon',4,{lift:36,vertical_speed_ft:10,balloon_count:3});
const seat=device('Control Bench','utility','operator_station',1,{operator_capacity:1},{operator_ids:['u'],station_links:['movement']});
const engine=device('Engine','power','engine',6,{efficiency:3});
const chassis=device('Chassis','structure','chassis',4,{base_ac:10,weight_capacity:25});
const fault=(i)=>({id:'f'+i,component_id:balloon.id,name:'Ruptured Balloon #'+i,action_type:'repair',status:'available',effects:[{op:'set',path:'stats.balloon_'+i+'_ruptured',value:false}],damage_effects:[{op:'set',path:'stats.balloon_'+i+'_ruptured',value:true}],required_progress:1,dc:14});
Object.assign(S,{team:{name:'Test Hulk',scrap:10,oil:10,conduit_crystals:10},member:{role:'crew',display_name:'Pilot',can_engineer:true},userId:'u',items:[balloon,seat,engine,chassis],selected:balloon.id,projects:[],repairDefinitions:[],salvageQuotes:{}});
let overview=renderOverview();assert.match(overview,/Vertical Movement/);assert.match(overview,/36 \/ 36/);
assert.equal((overview.match(/data-balloon-rupture=/g)||[]).length,3);
assert.match(renderStation(),/Vertical Movement/);assert.match(renderStation(),/Ascend or descend/);
S.projects=[fault(2)];overview=renderOverview();assert.match(overview,/24 \/ 36/);assert.match(overview,/Ruptured Balloon #2/);
renderDetail();assert.match(detail.innerHTML,/Lift \(current \/ base\)/);assert.match(detail.innerHTML,/Ruptured Balloon #2/);
S.projects=[fault(1),fault(2)];assert.match(renderOverview(),/Insufficient Lift to stay airborne/);
S.member.can_engineer=false;overview=renderOverview();assert.match(overview,/data-balloon-rupture="Triple Aerostat" data-balloon-index="1"[^>]+disabled/);
S.items[0].state='workshop';renderDetail();assert.match(detail.innerHTML,/Ruptured Balloon #1/);assert.match(detail.innerHTML,/data-action="record-result"/);assert.doesNotMatch(detail.innerHTML,/data-balloon-rupture=/);
console.log('Balloon Overview, station controls, engineer checkboxes and workshop repairs passed.');
