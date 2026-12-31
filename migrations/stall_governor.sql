begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('stall-governor','Stall Governor','device','power','regulator',
 'A spring-loaded flyweight governor that steadies the engine during sudden drops in power.',
 'assets/stall-governor.webp',1,3,null,'{}'::jsonb,
 '[{"key":"stall_governor","name":"Stall Governor","polarity":"positive","description":"Once per round, when the engine would stall during Energy generation, reroll one die from the roll that caused the stall before resolving it. If the modified roll scores Energy, continue generating as normal; otherwise the engine stalls. Only one Stall Governor may be used per round, regardless of how many are mounted."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,14,0,false,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('stall-governor-construction','Construct Stall Governor','fabricate','Construct and calibrate the mechanical flyweight regulator.','[]',null,2,1,0,4,14,true),
 ('stall-governor-seized-flyweights','Seized Flyweights','repair','Free and lubricate the flyweights to restore operation.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',1,1,0,1,13,false),
 ('stall-governor-calibrated-flyweights','Calibrated Flyweights','upgrade','Reroll up to two dice instead of one when using Stall Governor.','[{"op":"remove_key","path":"special_features","value":"stall_governor"},{"op":"append","path":"special_features","value":{"key":"stall_governor","name":"Stall Governor","polarity":"positive","description":"Once per round, when the engine would stall during Energy generation, reroll up to two dice from the roll that caused the stall before resolving it. If the modified roll scores Energy, continue generating as normal; otherwise the engine stalls. Only one Stall Governor may be used per round, regardless of how many are mounted."}}]',null,2,1,0,3,15,false),
 ('stall-governor-reinforced-housing','Reinforced Housing','upgrade','Strengthen the iron mounting assembly.','[{"op":"add","path":"hp","value":3}]',null,2,0,0,2,13,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='stall-governor'
on conflict (slug) do nothing;
-- Create a ready sample discovery card. Regional distribution and resources are assigned later.
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='stall-governor'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='stall-governor' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
