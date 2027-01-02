begin;
-- Registered engines, storage devices and regulators can each accept one modifier.
update public.component_definitions
set modifier_slots=greatest(coalesce(modifier_slots,0),1)
where kind='device' and category='power'
  and subcategory in ('engine','energy_storage','regulator');

with designs(slug,name,subcategory,description,weight,magical,salvage_dc,compatibility,modifier_effects) as (values
('reinforced-engine-housing','Reinforced Engine Housing','engine','A stout, open frame of thick iron ribs and brass fasteners that bolts around a registered engine.',2,false,14,
 '{"subcategories":["engine"]}'::jsonb,
 '[{"op":"add","path":"hp","value":4},{"op":"append","path":"special_features","value":{"key":"durable","name":"Durable","polarity":"positive","description":"Halves this component’s relative chance of being selected for component damage, after applying Vulnerability."}}]'::jsonb),
('auxiliary-flywheel','Auxiliary Flywheel','engine','A weighted spoked flywheel and geared axle that can give an exhausted engine one last burst of power.',1,false,14,
 '{"subcategories":["engine"]}'::jsonb,
 '[{"op":"append","path":"special_features","value":{"key":"auxiliary_flywheel","name":"Auxiliary Flywheel","polarity":"positive","description":"Once per combat, when the engine stalls, the scraphulk generates 2 Energy after resolving the stall. This does not restart Energy generation. The Energy is available for the remainder of the current round and may be stored in a Battery as normal."}}]'::jsonb),
('expansion-cell','Expansion Cell','energy_storage','A faceted energy-bearing crystal held between copper-wound terminals, designed to enlarge an existing storage core.',1,true,15,
 '{"subcategories":["energy_storage"]}'::jsonb,
 '[{"op":"add","path":"stats.energy_capacity","value":3,"if_positive":true},{"op":"add","path":"stats.protected_energy","value":3,"if_positive":true}]'::jsonb),
('insulated-casing','Insulated Casing','energy_storage','A compact enclosure of thick ceramic insulators, leather straps and reinforced iron corners.',1,false,12,
 '{"subcategories":["energy_storage","regulator"]}'::jsonb,
 '[{"op":"add","path":"hp","value":2},{"op":"remove_key","path":"special_features","value":"fragile"}]'::jsonb),
('emergency-bypass','Emergency Bypass','regulator','A compact arcane switch that redirects a little of the current when power generation fails.',0,true,15,
 '{"subcategories":["regulator"]}'::jsonb,
 '[{"op":"append","path":"special_features","value":{"key":"emergency_bypass","name":"Emergency Bypass","polarity":"positive","description":"Once per combat, when the engine stalls, preserve up to 2 Energy generated during the current round that would otherwise be lost, after resolving any Capacitor protection. This does not restart Energy generation. The Energy is available for the remainder of the round and may be stored in a Battery as normal. Only one Emergency Bypass can protect Energy from the same stall."}}]'::jsonb)
)
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
select slug,name,'modifier','power',subcategory,description,'assets/'||slug||'.webp',weight,0,null,'{}'::jsonb,'[]'::jsonb,compatibility,modifier_effects,true,salvage_dc,0,magical,'{}'
from designs on conflict(slug) do nothing;

with recipes(component_slug,description,scrap,oil,crystals,progress,dc) as (values
('reinforced-engine-housing','Forge and rivet the protective frame, then align the engine-mounting ribs.',3,1,0,3,14),
('auxiliary-flywheel','Cast the flywheel and balance the axle and geared mounting bracket.',2,1,0,4,15),
('expansion-cell','Set the conduit crystal between wound copper terminals and fit the mounting frame.',2,0,1,4,15),
('insulated-casing','Fit the insulating ceramic panels into a leather-bound iron frame.',2,0,0,3,13),
('emergency-bypass','Assemble the brass switching contacts, lever, and arcane conductor.',1,1,1,3,15)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.component_slug||'-construction','Construct '||d.name,'fabricate',d.id,'{}'::jsonb,r.description,'[]'::jsonb,null,r.scrap,r.oil,r.crystals,r.progress,r.dc,true,true,false
from recipes r join public.component_definitions d on d.slug=r.component_slug
on conflict(slug) do nothing;

-- One ready sample card each; actual regional variants/resources are assigned later.
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d
where d.slug in ('reinforced-engine-housing','auxiliary-flywheel','expansion-cell','insulated-casing','emergency-bypass')
  and not exists(select 1 from public.components c where c.definition_id=d.id);
commit;
