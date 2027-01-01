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
const sword=device('Emberbrand Sword','melee','slashing',{reach_ft:5,attack_bonus:5,damage_dice_count:2,damage_die_sides:8,damage_type:'slashing',extra_damage_type:'fire',extra_damage_dice_count:1,extra_damage_die_sides:6,extra_damage_enabled:true});
sword.definition.special_features=[{key:'flamebound',name:'Flamebound',polarity:'positive',description:'The blade ignites when making a melee attack.'}];
const engine=device('Engine','power','engine',{efficiency:3});
const chassis=device('Chassis','structure','chassis',{base_ac:10,weight_capacity:25});
const arm=device('Hinged Arm','utility','manipulation',{},{energy_cost_override:6});
const seat=device('Control Bench','utility','operator_station',{operator_capacity:1},{operator_ids:['u'],station_links:[sword.id]});
Object.assign(S,{team:{name:'Test Hulk',scrap:10,oil:10,conduit_crystals:10},member:{role:'player',display_name:'Pilot'},userId:'u',items:[sword,engine,chassis,seat,arm],selected:sword.id,projects:[],repairDefinitions:[],salvageQuotes:{}});
const mixed=/2d8 slashing damage plus 1d6 fire damage\./;
assert.match(renderOverview(),mixed);assert.match(renderStation(),mixed);
renderDetail();assert.match(detail.innerHTML,/Fire Damage<\/div><div class="value value-positive">1d6/);assert.doesNotMatch(detail.innerHTML,/Energy Cost/);
sword.stats_overrides={arm_component_id:arm.id};
assert.match(renderOverview(),/⚡︎ 3<\/strong> <strong><em>Emberbrand Sword\./);
assert.match(renderOverview(),mixed);
assert.doesNotMatch(renderOverview(),/Requires at least 10 ft\. of movement directly toward the target before attacking/);
const upgrade={id:'u1',component_id:sword.id,action_type:'upgrade',status:'completed',effects:[{op:'add',path:'stats.extra_damage_dice_count',value:1}]};
S.projects=[upgrade];assert.match(renderOverview(),/2d8 slashing damage plus 2d6 fire damage\./);
const damage={id:'r1',component_id:sword.id,action_type:'repair',name:'Cracked Flame Conduit',status:'available',effects:[{op:'set',path:'stats.extra_damage_enabled',value:true}],damage_effects:[{op:'set',path:'stats.extra_damage_enabled',value:false},{op:'remove_key',path:'special_features',value:'flamebound'}]};
S.projects.push(damage);let html=renderOverview();assert.match(html,/2d8 slashing damage\./);assert.doesNotMatch(html,/plus [12]d6 fire damage/);assert.doesNotMatch(html,/blade ignites when making/);
renderDetail();assert.match(detail.innerHTML,/Fire Damage<\/div><div class="value value-negative">0/);assert.match(detail.innerHTML,/Damaged/);
damage.status='completed';assert.match(renderOverview(),/2d8 slashing damage plus 2d6 fire damage\./);
S.projects.push({id:'r2',component_id:sword.id,action_type:'repair',status:'available',name:'Fractured Blade',damage_effects:[{op:'set',path:'is_functional',value:false}]});
assert.doesNotMatch(renderOverview(),/<em>Emberbrand Sword\.<\/em>/);
console.log('Mixed damage in Overview, Station, card stats, upgrades, conduit damage and restoration passed.');
