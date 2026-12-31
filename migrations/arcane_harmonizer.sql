begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('arcane-harmonizer','Arcane Harmonizer','device','power','regulator',
 'A trio of resonating conduit crystals nestled in bronze tuning forks that amplify harmonies in the engine’s power output.',
 'assets/arcane-harmonizer.webp',1,3,null,'{}'::jsonb,
 '[{"key":"arcane_harmonizer","name":"Arcane Harmonizer","polarity":"positive","description":"Generate 2 additional Energy for each scoring set of three or more matching dice. A set containing four or more matching dice earns this bonus only once. Pairs and straights do not qualify. Only one Arcane Harmonizer’s bonus applies to each scoring set, regardless of how many are mounted."},{"key":"fragile","description":"The exposed resonating crystals are particularly susceptible to damage."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,16,0,true,'{}')
on conflict (slug) do nothing;
with recipes(slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('arcane-harmonizer-construction','Construct Arcane Harmonizer','fabricate','Assemble the resonant tuning forks and harmonically align the conduit crystals.','[]',null,2,0,2,5,16,true),
 ('arcane-harmonizer-discordant-crystal','Discordant Crystal','repair','Replace and retune the discordant conduit crystal to restore operation.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',1,0,1,2,15,false),
 ('arcane-harmonizer-harmonic-alignment','Harmonic Alignment','upgrade','Increase the bonus for each scoring set of three or more matching dice from 2 to 3 Energy.','[{"op":"remove_key","path":"special_features","value":"arcane_harmonizer"},{"op":"append","path":"special_features","value":{"key":"arcane_harmonizer","name":"Arcane Harmonizer","polarity":"positive","description":"Generate 3 additional Energy for each scoring set of three or more matching dice. A set containing four or more matching dice earns this bonus only once. Pairs and straights do not qualify. Only one Arcane Harmonizer’s bonus applies to each scoring set, regardless of how many are mounted."}}]',null,1,0,2,3,17,false),
 ('arcane-harmonizer-protective-cage','Protective Cage','upgrade','Protect the exposed crystals with a wrought-iron cage. Remove Fragile, gain 2 HP, and add 1 Weight.','[{"op":"remove_key","path":"special_features","value":"fragile"},{"op":"add","path":"hp","value":2},{"op":"add","path":"weight","value":1}]',null,2,0,0,2,13,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r cross join public.component_definitions d where d.slug='arcane-harmonizer'
on conflict (slug) do nothing;
-- Ready sample only; regional distribution and resources will be assigned later.
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug='arcane-harmonizer'
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug='arcane-harmonizer' and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
