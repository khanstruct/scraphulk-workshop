import assert from 'node:assert/strict';
import {balloonProfile,computeOverview,effective,cardPresentation,componentVulnerability} from '../model.js';
function make(id,category,subcategory,weight,stats,extra={}){
 return {id,state:'installed',is_functional:true,definition:{id:'def-'+id,kind:'device',category,subcategory,weight,hp:4,base_energy_cost:1,stats,...extra}};
}
const eng=make('eng','power','engine',6,{efficiency:3});
const chassis=make('chassis','structure','chassis',4,{weight_capacity:26,base_ac:11});
const payload=make('payload','utility','operator_station',8,{operator_capacity:7});
const a=make('a','movement','balloon',4,{lift:36,vertical_speed_ft:10,balloon_count:3},{special_features:[{key:'exposed'}]});
const base=[eng,chassis,payload,a];
function rupture(item,i,single=false){
 const effect=[{op:'set',path:'stats.balloon_'+i+'_ruptured',value:true}];
 if(single)effect.push({op:'set',path:'is_functional',value:false});
 return {id:'r'+item.id+i,component_id:item.id,status:'available',action_type:'repair',name:'Ruptured Balloon #'+i,damage_effects:effect,effects:[]};
}
const p1=rupture(a,1),p2=rupture(a,2),p3=rupture(a,3);
let o=computeOverview(base,[]);
assert.equal(o.weight,22);assert.equal(o.lift,36);assert.equal(o.verticalSpeed,20);assert.equal(o.verticalEnergy,1);assert.equal(o.speed,0);
assert.equal(componentVulnerability(effective(a,base,[])),1);
o=computeOverview(base,[p1]);assert.equal(o.lift,24);assert.equal(o.verticalSpeed,10);assert.equal(o.fallRisk,false);
assert.equal(balloonProfile(effective(a,base,[p1])).rupturedSlots[0],1);
assert.equal(cardPresentation(a,[p1],base).damaged,true);
assert.equal(cardPresentation(a,[p1],base).ready,true);
o=computeOverview(base,[p1,p2]);assert.equal(o.lift,12);assert.equal(o.verticalSpeed,0);assert.equal(o.fallRisk,true);
assert.match(o.warnings.join(' '),/1d6 per 10 ft\. fallen \+ Total Weight \(22\)/);
assert.equal(effective(a,base,[p1,p2,p3]).is_functional,false);
assert.equal(computeOverview(base,[p1,p2,p3]).lift,0);
assert.equal(computeOverview(base,[{...p1,status:'completed'},p2]).lift,24);
const upgraded={id:'u',component_id:a.id,status:'completed',action_type:'upgrade',effects:[{op:'add',path:'stats.lift',value:6}]};
assert.equal(balloonProfile(effective(a,base,[upgraded,p1])).lift,28);
const single=make('single','movement','balloon',3,{lift:28,vertical_speed_ft:5,balloon_count:1});
o=computeOverview([...base,single],[]);assert.equal(o.lift,64);assert.equal(o.verticalEnergy,2);assert.equal(o.verticalBaseSpeed,5);
o=computeOverview([...base,single],[rupture(single,1,true)]);assert.equal(o.lift,36);assert.equal(o.verticalEnergy,1);
const spring=make('spring','movement','legs',2,{torque:25,base_speed_ft:15},{special_features:[{key:'shock_absorption'}]});
o=computeOverview([...base,spring],[p1,p2]);assert.equal(o.fallReduction,0.5);assert.match(o.warnings.join(' '),/Halve the resulting damage/);
console.log('Balloon Lift, vertical costs, independent ruptures, upgrade scaling, and falling damage passed.');
