begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('zephyrglass-treads','Zephyrglass Treads','device','movement','treads',
 'A broad, glass-bottomed chamber bolted beneath a scraphulk. A captive air elemental sustains a cushion of air that lifts the vehicle just above the surface.',
 'assets/zephyrglass-treads.webp',2,4,7,'{"torque":26,"base_speed_ft":20}'::jsonb,
 '[{"key":"elemental_hover","name":"Elemental Hover","polarity":"positive","description":"Ignores difficult terrain movement penalties and can travel over water and other liquid surfaces as though they were solid ground. This does not grant flight."},{"key":"fragile","description":"The glass elemental containment chamber is particularly susceptible to damage."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,16,2,true,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('zephyrglass-treads-construction','Construct Zephyrglass Treads','fabricate','Assemble the glass-bottomed chamber, engrave the binding runes, and bind an air elemental using conduit crystals.','[]',null,2,0,3,7,17,true),
 ('zephyrglass-treads-cracked-containment-chamber','Cracked Containment Chamber','repair','Repair the glass and restore the elemental binding. The damaged component provides no benefits until repaired.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',1,0,2,2,16,false),
 ('zephyrglass-treads-reinforced-zephyrglass','Reinforced Zephyrglass','upgrade','Remove Fragile, gain 3 HP, and add 1 Weight.','[{"op":"remove_key","path":"special_features","value":"fragile"},{"op":"add","path":"hp","value":3},{"op":"add","path":"weight","value":1}]',null,2,0,1,3,15,false),
 ('zephyrglass-treads-elemental-expansion','Elemental Expansion','upgrade','Strengthen the elemental air cushion to increase Torque by 4.','[{"op":"add","path":"stats.torque","value":4}]',null,1,0,2,3,17,false),
 ('zephyrglass-treads-runic-flow-channels','Runic Flow Channels','upgrade','Improve the magical energy transfer to reduce Energy Cost by 1.','[{"op":"add","path":"base_energy_cost","value":-1}]',null,1,0,1,3,16,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='zephyrglass-treads'
on conflict (slug) do nothing;
-- Ready sample only; regional distribution and resources will be assigned later.
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='zephyrglass-treads'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='zephyrglass-treads' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
