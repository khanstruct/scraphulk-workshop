import assert from 'node:assert/strict';
import {computeOverview,legDamageCheck,legDamageCheckText,legStabilityTrait,componentTraits,overviewTraits,effective} from '../model.js';
function part(id,subcategory,stats={},state='installed',weight=2){
  return {id,state,is_functional:true,definition:{id:'d-'+id,kind:'device',category:'movement',subcategory,weight,hp:4,base_energy_cost:5,stats:{torque:26,base_speed_ft:20,...stats}}};
}
function fault(item){return {id:'f-'+item.id,component_id:item.id,status:'available',action_type:'repair',name:'Damage',effects:[{op:'add',path:'stats.torque',value:18}],damage_effects:[{op:'add',path:'stats.torque',value:-18}]};}
const strider=part('strider','legs',{leg_damage_dc:16,leg_stability_bonus:2,ac_bonus:2});
const piston=part('piston','legs',{leg_damage_dc:14,leg_stability_bonus:2,ac_bonus:1});
const colossus=part('colossus','legs',{leg_damage_dc:12,leg_stability_bonus:4});
const wheel=part('wheel','wheels',{tire_count:2});
const balloon=part('balloon','balloon');
const tread=part('tread','treads');
const storedWheel={...wheel,state:'storage'};
const flatWheel={...wheel,stats_overrides:{flat_tire_slots:[1]}};
const p=fault(strider);
assert.equal(legDamageCheck(strider,[strider],[p]).dc,16);
assert.equal(legDamageCheck(strider,[strider,piston,colossus],[p]).dc,10);
assert.equal(legDamageCheck(strider,[strider,piston,colossus],[p,fault(colossus)]).dc,14);
assert.equal(legDamageCheck(strider,[strider,piston,colossus],[p,fault(colossus),fault(piston)]).dc,16);
for(const support of [wheel,balloon,tread]){
 assert.equal(legDamageCheck(strider,[strider,piston,support],[p]).dc,1);
 assert.equal(legDamageCheck(strider,[strider,piston,support],[p,fault(support)]).dc,14);
}
assert.equal(legDamageCheck(strider,[strider,piston,flatWheel],[p]).dc,14);
assert.equal(legDamageCheck(strider,[strider,piston,storedWheel],[p]).dc,14);
assert.equal(legDamageCheck(strider,[strider,piston,colossus],[{...p,status:'completed'}]),null);
assert.equal(legDamageCheck(strider,[strider,piston,colossus],[]),null);
assert.equal(legDamageCheck({...strider,state:'workshop'},[{...strider,state:'workshop'},piston],[p]),null);
assert.match(legDamageCheckText(strider,[strider,piston,colossus],[p]),/DC 10 Piloting \(Wisdom\) check or the scraphulk falls prone/);
assert.match(legDamageCheckText(strider,[strider,piston],[p],['Lyra']),/Lyra must succeed on a DC 14 Piloting/);
assert.match(legDamageCheckText(strider,[strider,piston],[p],['Lyra','Glim']),/One of the assigned Movement operators \(Lyra, Glim\) must succeed/);
assert.match(legStabilityTrait(effective(colossus,[colossus],[])).description,/DC 12 Piloting/);
assert.match(legStabilityTrait(effective(colossus,[colossus],[])).description,/other legs’ damage checks by 4/);
assert.equal(componentTraits(effective(strider,[strider],[])).filter(t=>t.name==='Stability').length,1);
assert.equal(overviewTraits([strider,piston,colossus],[p]).filter(t=>t.name==='Stability').length,1);

assert.equal(legDamageCheck(strider,[strider,...Array.from({length:4},(_,i)=>part('c'+i,'legs',{leg_stability_bonus:4}))],[p]).dc,0);
const chassis={id:'chassis',state:'installed',definition:{category:'structure',subcategory:'chassis',kind:'device',weight:3,stats:{weight_capacity:25,base_ac:10}}};
const engine={id:'engine',state:'installed',definition:{category:'power',subcategory:'engine',kind:'device',weight:6,stats:{efficiency:3}}};
assert.equal(computeOverview([chassis,engine,strider,piston],[]).ac,13);
console.log('Leg check DC, undamaged Colossus, other locomotion, flat tires, repair and AC passed.');
