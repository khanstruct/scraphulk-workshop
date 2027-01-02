import assert from 'node:assert/strict';
import {computeOverview,mountedComponents,physicalAbilityScores,weaponAbilityProfile,weaponAttackBonus,weaponDamageBonus,manipulatorActionText} from '../model.js';
const device=(id,category,subcategory,stats={},opts={})=>({id,definition:{id:'d-'+id,kind:'device',name:id,category,subcategory,stats,weight:1,hp:4,base_energy_cost:4},state:'installed',is_functional:true,...opts});
const chassis=device('chassis','structure','chassis',{strength:16,constitution:14,weight_capacity:25,base_ac:12});
const armor=device('armor','structure','armor',{constitution:15});
const strong=device('strong','utility','manipulation',{strength:22,grapple_reach_ft:5});
const weak=device('weak','utility','manipulation',{strength:12});
const precision=device('precision','utility','manipulation',{strength:12,mount_attack_bonus:1});
const legs=device('legs','movement','legs',{dexterity:17,torque:32,base_speed_ft:15});
const wheels=device('wheels','movement','wheels',{dexterity:14,torque:20,base_speed_ft:10,tire_count:2});
const broken=device('broken','movement','legs',{dexterity:4},{is_functional:false});
const stored=device('stored','movement','legs',{dexterity:4},{state:'storage'});
const engine=device('engine','power','engine',{efficiency:3});
const seat=device('seat','utility','operator_station',{operator_capacity:1});
const items=[chassis,armor,strong,weak,precision,legs,wheels,broken,stored,engine,seat];
const mounted=mountedComponents(items,[]);
assert.deepEqual(computeOverview(items,[]).abilities,{
 strength:{score:15,modifier:2,count:4},
 dexterity:{score:15,modifier:2,count:2},
 constitution:{score:14,modifier:2,count:2},
});
assert.deepEqual(physicalAbilityScores([]).dexterity,{score:null,modifier:0,count:0});
const blade={kind:'device',category:'melee',stats:{attack_bonus:2,damage_bonus:1}};
const withArm=(c,id)=>({...c,stats:{...c.stats,arm_component_id:id}});
assert.equal(weaponAttackBonus(withArm(blade,strong.id),mounted),8);
assert.equal(weaponDamageBonus(withArm(blade,strong.id),mounted),7);
assert.equal(weaponAttackBonus(withArm(blade,weak.id),mounted),3);
assert.equal(weaponDamageBonus(withArm(blade,weak.id),mounted),2);
assert.equal(weaponAttackBonus(blade,mounted),5);
assert.equal(weaponDamageBonus(blade,mounted),4);
const rapier={...blade,special_features:[{key:'finesse'}]};
assert.equal(weaponAbilityProfile(withArm(rapier,weak.id),mounted).ability,'DEX');
assert.equal(weaponAttackBonus(withArm(rapier,weak.id),mounted),4);
assert.equal(weaponDamageBonus(withArm(rapier,weak.id),mounted),3);
assert.equal(weaponAbilityProfile(withArm(rapier,strong.id),mounted).ability,'STR');
assert.equal(weaponAttackBonus(withArm(rapier,strong.id),mounted),8);
const gun={kind:'device',category:'ranged',stats:{attack_bonus:3,damage_bonus:1,attacks_per_activation:3}};
assert.equal(weaponAttackBonus(gun,mounted),5);
assert.equal(weaponAttackBonus(withArm(gun,precision.id),mounted),8);
assert.equal(weaponDamageBonus(withArm(gun,precision.id),mounted),1);
assert.equal(weaponAttackBonus(gun,[]),3);
assert.match(manipulatorActionText(mounted.find(c=>c.id===strong.id)),/this arm’s Strength modifier \(\+6\)/);
const upgrade={id:'upgrade',component_id:wheels.id,status:'completed',action_type:'upgrade',effects:[{op:'add',path:'stats.dexterity',value:3}]};
assert.deepEqual(computeOverview(items,[upgrade]).abilities.dexterity,{score:17,modifier:3,count:2});
console.log('Ability averages, inoperable and stored components, specific arm and chassis strength, finesse, ranged damage, upgrades passed.');
