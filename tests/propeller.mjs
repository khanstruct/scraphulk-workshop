import assert from 'node:assert/strict';
import {computeOverview,effective} from '../model.js';
function device(id,category,subcategory,weight,stats,cost=1){
 return {id,state:'installed',is_functional:true,definition:{id:'def-'+id,kind:'device',category,subcategory,weight,hp:3,base_energy_cost:cost,stats}};
}
const engine=device('e','power','engine',6,{efficiency:3});
const chassis=device('c','structure','chassis',4,{base_ac:10,weight_capacity:25});
const balloon=device('b','movement','balloon',3,{lift:28,vertical_speed_ft:5,balloon_count:1});
const prop=device('p','movement','propellers',1,{propulsion_speed_ft:10},0);
let parts=[engine,chassis,prop];
let o=computeOverview(parts,[]);assert.equal(o.flyingSpeed,0);assert.equal(o.speed,0);assert.equal(o.canFly,false);
parts=[...parts,balloon];
o=computeOverview(parts,[]);assert.equal(o.flyingSpeed,10);assert.equal(o.flyingEnergy,0);assert.equal(o.speed,0);assert.equal(o.verticalEnergy,1);
const damage={id:'d',component_id:prop.id,action_type:'repair',status:'available',damage_effects:[{op:'set',path:'is_functional',value:false}],effects:[]};
o=computeOverview(parts,[damage]);assert.equal(o.flyingSpeed,0);assert.equal(o.weight,14);
const upgrade={id:'u',component_id:prop.id,action_type:'upgrade',status:'completed',effects:[{op:'add',path:'stats.propulsion_speed_ft',value:5}]};
assert.equal(computeOverview(parts,[upgrade]).flyingSpeed,15);
assert.equal(computeOverview(parts,[{...damage,status:'completed'},upgrade]).flyingSpeed,15);
balloon.stats_overrides={lift:10};assert.equal(computeOverview(parts,[]).flyingSpeed,0);
console.log('Pedal propulsion: zero energy, independent of ground movement, sufficient Lift gate, damage, and upgrades passed.');
balloon.stats_overrides={lift:45};
const twin=device('twin','movement','propellers',3,{propulsion_speed_ft:20},5);
const vortex=device('arcane','movement','propellers',2,{propulsion_speed_ft:30},6);
o=computeOverview([engine,chassis,balloon,prop,twin,vortex],[]);
assert.equal(o.flyingSpeed,60);assert.equal(o.flyingEnergy,5);
const conduit={id:'efficient',component_id:vortex.id,action_type:'upgrade',status:'completed',effects:[{op:'add',path:'base_energy_cost',value:-1}]};
assert.equal(computeOverview([engine,chassis,balloon,prop,twin,vortex],[conduit]).flyingEnergy,4);
console.log('Powered propeller combinations and adjusted activation costs passed.');
