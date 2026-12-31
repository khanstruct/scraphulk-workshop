begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('throttle-governor','Throttle Governor','device','power','regulator',
 'A brass throttle valve, spring-loaded cam, and adjustable lever mechanism that meters engine power with greater efficiency.',
 'assets/throttle-governor.webp',2,4,null,'{}'::jsonb,
 '[{"key":"throttle_governor","name":"Throttle Governor","polarity":"positive","description":"Once per round, reduce the adjusted Energy Cost of one powered action by 2 (minimum 1), after applying Engine Efficiency. Actions that cost no Energy are unaffected. Only one Throttle Governor may be used per round, regardless of how many are mounted."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,14,0,false,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('throttle-governor-construction','Construct Throttle Governor','fabricate','Construct the throttle valve, metering cam, and governor linkage.','[]',null,3,1,0,4,14,true),
 ('throttle-governor-jammed-throttle-linkage','Jammed Throttle Linkage','repair','Free and lubricate the throttle linkage to restore operation.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',1,1,0,1,13,false),
 ('throttle-governor-economizer-cam','Economizer Cam','upgrade','Increase the Energy discount from 2 to 3 on one powered action per round.','[{"op":"remove_key","path":"special_features","value":"throttle_governor"},{"op":"append","path":"special_features","value":{"key":"throttle_governor","name":"Throttle Governor","polarity":"positive","description":"Once per round, reduce the adjusted Energy Cost of one powered action by 3 (minimum 1), after applying Engine Efficiency. Actions that cost no Energy are unaffected. Only one Throttle Governor may be used per round, regardless of how many are mounted."}}]',null,2,1,1,3,15,false),
 ('throttle-governor-lightened-frame','Lightened Frame','upgrade','Remove unnecessary metal from the mounting frame.','[{"op":"add","path":"weight","value":-1}]',null,1,0,0,2,13,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='throttle-governor'
on conflict (slug) do nothing;
-- Ready sample only; regional distribution and resources will be assigned later.
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='throttle-governor'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='throttle-governor' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
