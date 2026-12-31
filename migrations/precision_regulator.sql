begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('precision-regulator','Precision Regulator','device','power','regulator',
 'A delicate clockwork assembly of graduated dials, fine-pitched gears and adjustable linkages that fine-tunes the engine’s power output.',
 'assets/precision-regulator.webp',2,4,null,'{}'::jsonb,
 '[{"key":"precision_regulator","name":"Precision Regulator","polarity":"positive","description":"Once per round during Energy generation, after rolling and before scoring, increase or decrease the value of one rolled die by 1. The result must remain between 1 and 8. Only one Precision Regulator may be used per round, regardless of how many are mounted."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,15,0,false,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('precision-regulator-construction','Construct Precision Regulator','fabricate','Machine the fine gearing and assemble the calibration mechanism.','[]',null,3,1,0,5,15,true),
 ('precision-regulator-slipped-calibration-gear','Slipped Calibration Gear','repair','Realign and lubricate the slipped gear to restore operation.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',1,1,0,2,14,false),
 ('precision-regulator-fine-pitch-gearing','Fine-Pitch Gearing','upgrade','Increase the adjustment range from 1 to up to 2 on one die.','[{"op":"remove_key","path":"special_features","value":"precision_regulator"},{"op":"append","path":"special_features","value":{"key":"precision_regulator","name":"Precision Regulator","polarity":"positive","description":"Once per round during Energy generation, after rolling and before scoring, increase or decrease the value of one rolled die by up to 2. The result must remain between 1 and 8. Only one Precision Regulator may be used per round, regardless of how many are mounted."}}]',null,2,1,1,3,16,false),
 ('precision-regulator-lightened-housing','Lightened Housing','upgrade','Trim excess metal from the mounting frame without weakening the mechanism.','[{"op":"add","path":"weight","value":-1}]',null,1,0,0,2,14,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='precision-regulator'
on conflict (slug) do nothing;
-- Ready sample only; regional distribution and resources will be assigned later.
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='precision-regulator'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='precision-regulator' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
