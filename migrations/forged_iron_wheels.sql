begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('forged-iron-wheels','Forged Iron Wheels','device','movement','wheels',
 'A pair of solid forged iron wheels with broad ribbed rims and reinforced brass hubs.',
 'assets/forged-iron-wheels.webp',3,8,5,'{"torque":22,"wheel_count":2,"base_speed_ft":25}'::jsonb,
 '[{"key":"solid_rims","name":"Solid Rims","polarity":"positive","description":"These solid metal wheels cannot suffer flat tires."},{"key":"unstable_firing","name":"Unstable Firing","polarity":"negative","description":"Attacks have Disadvantage until stabilized."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,14,2,false,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('forged-iron-wheels-construction','Construct Forged Iron Wheels','fabricate','Forge the iron rims and spokes and assemble the reinforced pair of hubs and axle.','[]',null,4,1,0,5,14,true),
 ('forged-iron-wheels-bent-axle','Bent Axle','repair','Straighten and lubricate the heavy axle to restore lost Torque.','[{"op":"add","path":"stats.torque","value":14}]','[{"op":"add","path":"stats.torque","value":-14}]',2,1,0,2,15,false),
 ('forged-iron-wheels-spring-suspension','Spring Suspension','upgrade','Stabilize the wheel assembly to remove Unstable Firing.','[{"op":"remove_key","path":"special_features","value":"unstable_firing"}]',null,3,2,0,4,15,false),
 ('forged-iron-wheels-lightened-spokes','Lightened Spokes','upgrade','Reduce Weight by 1 without compromising load-bearing capacity.','[{"op":"add","path":"weight","value":-1}]',null,2,0,0,3,14,false),
 ('forged-iron-wheels-reinforced-hubs','Reinforced Hubs','upgrade','Improve the drivetrain’s Torque by 3.','[{"op":"add","path":"stats.torque","value":3}]',null,2,1,0,3,14,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='forged-iron-wheels'
on conflict (slug) do nothing;
-- Ready sample only; regional distribution and resources will be assigned later.
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='forged-iron-wheels'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='forged-iron-wheels' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
