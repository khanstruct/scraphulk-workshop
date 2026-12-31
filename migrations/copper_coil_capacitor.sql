begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('copper-coil-capacitor','Copper Coil Capacitor','device','power','energy_storage',
 'Copper windings around insulated ceramic cores, linked through a conduit crystal in a compact iron frame.',
 'assets/copper-coil-capacitor.webp',1,3,null,'{"protected_energy":5}'::jsonb,
 '[{"key":"capacitor","name":"Capacitor","polarity":"positive","description":"Whenever the engine enters Overdrive, protect already-generated Energy up to the Capacitor’s remaining capacity. Protected Energy survives an engine stall in Overdrive. Additional Overdrives can fill any remaining capacity. Protected Energy must be used this round; it cannot be transferred to a Battery and dissipates at the end of the round."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,14,0,false,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('copper-coil-capacitor-construction','Construct Copper Coil Capacitor','fabricate','Fabricate the copper coils, ceramic insulators, and conduit assembly.','[]',null,2,0,1,4,14,true),
 ('copper-coil-capacitor-burnt-coil','Burnt Coil','repair','Replace the burnt winding and restore the Capacitor’s protected Energy capacity.','[{"op":"restore","path":"stats.protected_energy"}]','[{"op":"set","path":"stats.protected_energy","value":0}]',1,0,1,1,13,false),
 ('copper-coil-capacitor-expanded-coil','Expanded Coil','upgrade','Increase the amount of Energy protected during Overdrive.','[{"op":"add","path":"stats.protected_energy","value":2}]',null,2,0,1,3,15,false),
 ('copper-coil-capacitor-reinforced-housing','Reinforced Housing','upgrade','Strengthen the iron casing.','[{"op":"add","path":"hp","value":3}]',null,2,0,0,2,13,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='copper-coil-capacitor'
on conflict (slug) do nothing;
-- Initial ready discovery card, with one extra unit of Scrap. The blueprint remains locked.
insert into public.components(definition_id,state,is_functional,is_prototype,source_region,salvage_scrap,salvage_oil,salvage_crystals)
select d.id,'unclaimed',true,d.is_prototype,'The Heap',1,0,0
from public.component_definitions d where d.slug='copper-coil-capacitor'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='copper-coil-capacitor' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
