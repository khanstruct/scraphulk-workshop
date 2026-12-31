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
  .replace(/\bstart\(\);\s*$/,'export {S,renderDetail,renderOverview,renderStation,availableModifiers};');
const {S,renderDetail,renderOverview,renderStation,availableModifiers}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));

const device={id:'gun-def',name:'Scrap Cannon',category:'ranged',subcategory:'cannon',kind:'device',weight:3,hp:6,base_energy_cost:6,stats:{attack_bonus:5},modifier_slots:2};
const modDef={id:'barrel-def',name:'Extended Barrel',category:'ranged',subcategory:'cannon',kind:'modifier',weight:1,hp:1,stats:{},compatibility:{subcategories:['cannon']},modifier_effects:[]};
const freeDef={...modDef,id:'free-def',name:'Reinforced Barrel'};
const stationDef={id:'seat-def',name:'Operator Seat',category:'utility',subcategory:'operator_station',kind:'device',weight:1,hp:1,stats:{operator_capacity:1},modifier_slots:1};
const host={id:'gun',state:'installed',definition_id:device.id,definition:device,is_functional:true};
const attached={id:'barrel',state:'attached',parent_component_id:host.id,modifier_slot:1,definition_id:modDef.id,definition:modDef,is_functional:true};
const free={id:'other',state:'storage',definition_id:freeDef.id,definition:freeDef,is_functional:true};
const seat={id:'seat',state:'installed',definition_id:stationDef.id,definition:stationDef,is_functional:true,operator_ids:['player'],station_links:[host.id]};
Object.assign(S,{team:{name:'Test hulk',scrap:10,oil:10,conduit_crystals:10},member:{role:'crew',display_name:'Player'},userId:'player',items:[host,attached,free,seat],projects:[],repairDefinitions:[],salvageQuotes:{}});
for(const [tab,state,editable] of [['overview','installed',false],['station','installed',false],['storage','storage',false],['overview','workshop',false],['workshop','installed',false],['workshop','storage',false],['workshop','workshop',true]]){
 S.tab=tab;host.state=state;S.selected=host.id;renderDetail();
 assert.match(detail.innerHTML,/class="modifier-slot filled" data-action="open" data-id="barrel"/,tab+' must keep filled slots clickable');
 const empty=detail.innerHTML.match(/<button[^>]*data-action="choose-modifier"[^>]*>/)?.[0];
 assert.ok(empty,'empty modifier slot should be visible');
 assert.equal(!empty.includes(' disabled'),editable,tab+'/'+state+' empty slot editability');
 assert.equal(availableModifiers(host).length,editable?1:0);
 S.selected=attached.id;renderDetail();
 assert.equal(detail.innerHTML.includes('data-action="remove-modifier"'),editable,tab+'/'+state+' removal editability');
 assert.match(detail.innerHTML,/Extended Barrel/);
}
host.state='installed';S.tab='overview';
assert.match(renderOverview(),/data-action="open" data-id="barrel"/,'Overview exposes attached modifier directly');
S.tab='station';
assert.match(renderStation(),/data-action="open" data-id="barrel"/,'Station exposes modifiers on connected devices directly');
console.log('Workshop-only modifier editing and read-only card access passed.');
