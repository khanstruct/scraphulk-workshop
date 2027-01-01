import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dialog={open:false,showModal(){this.open=true},close(){this.open=false},addEventListener(){}},detail={innerHTML:''},stub={addEventListener(){}};
globalThis.document={querySelector:s=>s==='#detail'?dialog:s==='#detail-content'?detail:stub,addEventListener(){}};
globalThis.window={addEventListener(){}};
globalThis.location={hash:'',search:'',href:'https://example.test/'};
const source=fs.readFileSync(path.join(dir,'app.js'),'utf8').replace(/from '\.\/model\.js\?[^']+'/, "from '"+pathToFileURL(path.join(dir,'model.js')).href+"'").replace(/\bstart\(\);\s*$/,'export {S,renderDetail,renderOverview,renderStation};');
const {S,renderDetail,renderOverview,renderStation}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function device(id,category,subcategory,stats={},base=4){
 const definition={id:'d-'+id,name:id,kind:'device',category,subcategory,weight:2,hp:4,base_energy_cost:base,stats,modifier_slots:0};
 return {id,definition_id:definition.id,definition,state:'installed',is_functional:true};
}
const engine=device('Engine','power','engine',{efficiency:3});
const chassis=device('Chassis','structure','chassis',{base_ac:10,weight_capacity:25});
const auto=device('Gnomish Volley Gun','ranged','auto',{range_ft:40,long_range_ft:80,attack_bonus:4,damage_dice_count:1,damage_die_sides:4,damage_type:'piercing',attacks_per_activation:3,action_description:'Each attack may target a different scraphulk.'},4);
const spray=device('Dragonmaw','ranged','projector',{area_shape:'cone',area_size_ft:20,save_dc:14,save_ability:'Dexterity',damage_dice_count:3,damage_die_sides:8,damage_type:'fire',save_success:'half'},7);
const oil=device('Oil Sprayer','ranged','projector',{area_shape:'cone',area_size_ft:15,save_dc:12,save_ability:'Dexterity',action_description:'On a failed save, target falls prone.'},4);
const seat=device('Seat','utility','operator_station',{operator_capacity:1});seat.operator_ids=['u'];seat.station_links=[auto.id,spray.id,oil.id];
const arm=device('Arm','utility','manipulation',{},6);
Object.assign(S,{team:{name:'Test',scrap:10,oil:10,conduit_crystals:10},member:{role:'player',display_name:'Pilot'},userId:'u',stationCrew:[{user_id:'u',display_name:'Pilot'}],items:[engine,chassis,auto,spray,oil,seat,arm],selected:auto.id,projects:[],repairDefinitions:[],salvageQuotes:{},tab:'overview'});
for(const html of [renderOverview(),renderStation()]){
 assert.match(html,/Make 3 separate attacks per activation: \+4 to hit, range 40\/80 ft\., one target per attack\./);
 assert.match(html,/1d4 piercing damage per hit\./);
 assert.match(html,/20 ft\. cone must make a DC 14 Dexterity saving throw\. On a failed save, a target takes 3d8 fire damage, or half as much damage on a successful save\./);
 assert.match(html,/15 ft\. cone must make a DC 12 Dexterity saving throw\. On a failed save, target falls prone\./);
}
renderDetail();assert.match(detail.innerHTML,/Attacks per Activation/);assert.match(detail.innerHTML,/Make 3 separate attacks per activation/);
S.projects=[{component_id:spray.id,action_type:'upgrade',status:'completed',effects:[{op:'add',path:'stats.save_dc',value:1},{op:'add',path:'stats.area_size_ft',value:5}]}];
assert.match(renderOverview(),/25 ft\. cone must make a DC 15 Dexterity saving throw/);
spray.stats_overrides={arm_component_id:arm.id};S.selected=spray.id;renderDetail();assert.match(detail.innerHTML,/Energy Cost \(Weapon \+ Arm\)/);assert.match(detail.innerHTML,/10 \(7\)/);assert.match(detail.innerHTML,/25 ft\. cone must make a DC 15 Dexterity saving throw/);
console.log('Ranged catalogue: per-activation multiattacks, saving throw weapons, no-damage projector, dynamic upgrades and mounted Energy passed.');
