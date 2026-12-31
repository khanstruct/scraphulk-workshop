import assert from 'node:assert/strict';
import {effective,computeOverview,energyCost,componentTraits,cardPresentation,visibleRepairProjects} from '../model.js';
const definition={id:'gyre-def',name:'Glittergold Gilded Gyre',kind:'device',category:'power',subcategory:'engine',weight:6,hp:10,stats:{efficiency:3},special_features:[{key:'convert_two_to_one',name:"Fortune's Favor",description:'Change one 2 into a 1.'}]};
const engine={id:'gyre',definition_id:definition.id,definition,state:'installed',is_functional:true};
const shared={component_id:engine.id,component_definition_id:definition.id,action_type:'repair',status:'available'};
const ring={...shared,id:'ring',name:'Warped Gyroscopic Ring',effects:[{op:'add',path:'stats.efficiency',value:1}],damage_effects:[{op:'add',path:'stats.efficiency',value:-1}],created_at:'2026-12-31T00:00:00Z'};
const regulator={...shared,id:'regulator',name:'Shattered Conduit Regulator',effects:[{op:'restore',path:'stats.efficiency'}],damage_effects:[{op:'set',path:'stats.efficiency',value:0}],created_at:'2026-12-31T00:01:00Z'};
const completed=p=>({...p,status:'completed',completed_at:'2026-12-31T00:02:00Z'});
for(const [projects,expected] of [[[],3],[[ring],2],[[ring,regulator],0],[[{...ring,created_at:'2027-01-01T00:00:00Z'},regulator],0],[[regulator],0],[[completed(ring),regulator],0],[[ring,completed(regulator)],2],[[completed(ring),completed(regulator)],3]]){
 const result=effective(engine,[engine],projects);
 assert.equal(result.stats.efficiency,expected);
 assert.equal(computeOverview([engine],projects).efficiency,expected);
 assert.equal(energyCost(6,expected),6-expected);
 assert.equal(result.is_functional,true);
 assert.ok(componentTraits(result).some(t=>t.name==="Fortune's Favor"));
 const damage=cardPresentation(engine,projects,[engine],result);
 assert.equal(damage.ready,true);
 assert.equal(damage.damaged,projects.some(p=>p.status==='available'));
}
assert.equal(visibleRepairProjects(engine,[],[ring,regulator],false).length,0);
assert.equal(visibleRepairProjects(engine,[],[ring,regulator],true).length,2);
console.log('Engine efficiency damage stacking, restoration and retained operation passed.');
