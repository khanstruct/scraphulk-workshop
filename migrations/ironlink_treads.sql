begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('ironlink-treads','Ironlink Treads','device','movement','treads',
 'A pair of heavy articulated iron tracks driven by large toothed sprockets.',
 'assets/ironlink-treads.webp',5,12,6,'{"torque":28,"base_speed_ft":15}'::jsonb,
 '[{"key":"ignore_difficult_terrain","name":"Terrain Adaptation","polarity":"positive","description":"Ignores difficult terrain movement penalties."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,15,2,false,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('ironlink-treads-construction','Construct Ironlink Treads','fabricate','Forge and assemble the articulated iron tracks, stationary frame, rollers, and drive sprockets.','[]',null,4,2,0,6,15,true),
 ('ironlink-treads-broken-track-link','Broken Track Link','repair','Replace the damaged track links to restore 18 Torque.','[{"op":"add","path":"stats.torque","value":18}]','[{"op":"add","path":"stats.torque","value":-18}]',2,1,0,2,14,false),
 ('ironlink-treads-lightened-links','Lightened Links','upgrade','Reduce Weight by 1.','[{"op":"add","path":"weight","value":-1}]',null,2,0,0,3,14,false),
 ('ironlink-treads-improved-bearings','Improved Bearings','upgrade','Increase Base Speed by 5 feet.','[{"op":"add","path":"stats.base_speed_ft","value":5}]',null,1,2,0,3,15,false),
 ('ironlink-treads-reinforced-drive-sprockets','Reinforced Drive Sprockets','upgrade','Increase Torque by 4.','[{"op":"add","path":"stats.torque","value":4}]',null,3,1,0,3,15,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='ironlink-treads'
on conflict (slug) do nothing;
-- Ready sample only; regional distribution and resources will be assigned later.
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='ironlink-treads'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='ironlink-treads' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
