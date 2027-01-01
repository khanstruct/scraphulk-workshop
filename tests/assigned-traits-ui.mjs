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
const exposed={key:'exposed_operator',name:'Exposed',polarity:'negative',description:'The seat provides no cover to its operator.'};
const seat=device('Seat','utility','operator_station',1,{operator_capacity:1},1,{operator_ids:['lyra'],station_links:[]});
seat.definition.special_features=[exposed];
const shared=device('Shared Seat','utility','operator_station',1,{operator_capacity:2},1,{operator_ids:['glim','swan'],station_links:[]});
shared.definition.special_features=[exposed];
const engine=device('Engine','power','engine',6,{efficiency:3});
const chassis=device('Chassis','structure','chassis',4,{base_ac:10,weight_capacity:25});
Object.assign(S,{team:{name:'Test Hulk',scrap:10,oil:10,conduit_crystals:10},member:{role:'crew',display_name:'Lyra'},userId:'lyra',stationCrew:[{user_id:'lyra',display_name:'Lyra'},{user_id:'glim',display_name:'Glim'},{user_id:'swan',display_name:'Swan'}],items:[seat,shared,engine,chassis],selected:seat.id,projects:[],repairDefinitions:[],salvageQuotes:{}});
let html=renderOverview();assert.match(html,/Lyra&#39;s seat provides no cover to its operator\. \+1 Vulnerability/);assert.match(html,/Glim and Swan&#39;s shared seat provides no cover to its operators\. \+1 Vulnerability/);
assert.match(renderStation(),/Lyra&#39;s seat provides no cover to its operator/);
renderDetail();assert.match(detail.innerHTML,/Lyra&#39;s seat provides no cover/);
seat.state='workshop';seat.operator_ids=[];renderDetail();assert.match(detail.innerHTML,/The seat provides no cover to its operator/);assert.doesNotMatch(detail.innerHTML,/Lyra&#39;s seat/);
seat.state='installed';seat.operator_ids=['glim'];seat.definition.special_features=[{key:'armored_cockpit',description:'Operators in this station have half cover.'},{key:'misaligned_controls',description:'The operator of this station has disadvantage on attack rolls and ability checks made to operate linked Scraphulk components. Energy generation rolls are unaffected.'}];
html=renderOverview();assert.match(html,/Glim has half cover/);assert.match(html,/Glim has disadvantage on attack rolls/);
console.log('Named station traits, shared seating, unassigned text and current operator changes passed.');
