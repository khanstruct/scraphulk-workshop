begin;
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
values
('monotrack','Monotrack','device','movement','treads',
 'One exceptionally broad continuous iron track with a gnomish clockwork gyroscope for balance.',
 'assets/monotrack.webp',3,6,5,'{"torque":29,"base_speed_ft":25}'::jsonb,
 '[{"key":"ignore_difficult_terrain","name":"Terrain Adaptation","polarity":"positive","description":"Ignores difficult terrain movement penalties."},{"key":"precarious_balance","name":"Precarious Balance","polarity":"negative","description":"Upon taking a critical hit, the operator controlling locomotion must succeed on a DC 14 Dexterity check or the scraphulk tips over, becoming prone."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,15,2,false,'{}'),
('siege-treads','Siege Treads','device','movement','treads',
 'A pair of immense crawler tracks with thick, overlapping iron shoes and heavily reinforced underslung frames designed to support siege engines.',
 'assets/siege-treads.webp',7,18,8,'{"torque":44,"base_speed_ft":5}'::jsonb,
 '[{"key":"ignore_difficult_terrain","name":"Terrain Adaptation","polarity":"positive","description":"Ignores difficult terrain movement penalties."},{"key":"anchored","name":"Anchored","polarity":"positive","description":"Advantage on checks made to resist forced movement."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,15,2,false,'{}'),
('clamber-treads','Clamber Treads','device','movement','treads',
 'A pair of articulated crawler treads with hooked iron cleats that bite into stone, rubble, and steep surfaces.',
 'assets/clamber-treads.webp',4,8,6,'{"torque":30,"base_speed_ft":15}'::jsonb,
 '[{"key":"ignore_difficult_terrain","name":"Terrain Adaptation","polarity":"positive","description":"Ignores difficult terrain movement penalties."},{"key":"climbing","name":"Climbing","polarity":"positive","description":"Can traverse steep inclines and climb vertical surfaces at half its movement speed."}]'::jsonb,
 '{}'::jsonb,'[]'::jsonb,true,15,2,false,'{}')
on conflict (slug) do nothing;
with recipes(device,slug,name,action_type,description,effects,damage_effects,scrap,oil,crystals,progress,dc,blueprint) as (values
 ('monotrack','monotrack-construction','Construct Monotrack','fabricate','Forge the wide linked track, build the drive train, and assemble its clockwork balancing mechanism.','[]',null,3,2,0,6,16,true),
 ('monotrack','monotrack-jammed-balancing-assembly','Jammed Balancing Assembly','repair','Repair the jammed gyroscope and balancing gears. The damaged component provides no benefits until repaired.','[{"op":"set","path":"is_functional","value":true}]','[{"op":"set","path":"is_functional","value":false}]',2,1,0,2,15,false),
 ('monotrack','monotrack-gyroscopic-stabilization','Gyroscopic Stabilization','upgrade','Remove Precarious Balance.','[{"op":"remove_key","path":"special_features","value":"precarious_balance"}]',null,2,2,0,3,16,false),
 ('monotrack','monotrack-lightened-track-plates','Lightened Track Plates','upgrade','Reduce Weight by 1.','[{"op":"add","path":"weight","value":-1}]',null,2,0,0,3,14,false),
 ('monotrack','monotrack-drive-gear-overhaul','Drive Gear Overhaul','upgrade','Increase Torque by 4.','[{"op":"add","path":"stats.torque","value":4}]',null,2,1,0,3,15,false),
 ('siege-treads','siege-treads-construction','Construct Siege Treads','fabricate','Forge the heavy overlapping tread shoes, reinforced frames, drive sprockets, and rollers.','[]',null,5,2,0,7,16,true),
 ('siege-treads','siege-treads-seized-drive-sprocket','Seized Drive Sprocket','repair','Repair the seized drive sprocket to restore 32 Torque.','[{"op":"add","path":"stats.torque","value":32}]','[{"op":"add","path":"stats.torque","value":-32}]',3,1,0,2,15,false),
 ('siege-treads','siege-treads-reinforced-track-shoes','Reinforced Track Shoes','upgrade','Gain 4 HP and add 1 Weight.','[{"op":"add","path":"hp","value":4},{"op":"add","path":"weight","value":1}]',null,3,1,0,3,14,false),
 ('siege-treads','siege-treads-high-torque-drive','High-Torque Drive','upgrade','Increase Torque by 6 at the expense of 1 additional Energy Cost.','[{"op":"add","path":"stats.torque","value":6},{"op":"add","path":"base_energy_cost","value":1}]',null,3,2,0,3,16,false),
 ('siege-treads','siege-treads-precision-rollers','Precision Rollers','upgrade','Increase Base Speed by 5 feet.','[{"op":"add","path":"stats.base_speed_ft","value":5}]',null,2,2,0,3,15,false),
 ('clamber-treads','clamber-treads-construction','Construct Clamber Treads','fabricate','Forge articulated tread links and hooked traction cleats, then assemble the supporting rollers and gear train.','[]',null,4,2,0,6,16,true),
 ('clamber-treads','clamber-treads-sheared-cleats','Sheared Cleats','repair','Replace the sheared cleats to restore 20 Torque and the component’s climbing capability.','[{"op":"add","path":"stats.torque","value":20},{"op":"append","path":"special_features","value":{"key":"climbing","name":"Climbing","polarity":"positive","description":"Can traverse steep inclines and climb vertical surfaces at half its movement speed."}}]','[{"op":"add","path":"stats.torque","value":-20},{"op":"remove_key","path":"special_features","value":"climbing"}]',2,1,0,2,15,false),
 ('clamber-treads','clamber-treads-deep-bite-cleats','Deep-Bite Cleats','upgrade','Increase climbing speed from half to full movement speed.','[{"op":"remove_key","path":"special_features","value":"climbing"},{"op":"append","path":"special_features","value":{"key":"climbing","name":"Climbing","polarity":"positive","description":"Can traverse steep inclines and climb vertical surfaces at its full movement speed."}}]',null,3,1,0,3,16,false),
 ('clamber-treads','clamber-treads-reinforced-track-links','Reinforced Track Links','upgrade','Increase HP by 3.','[{"op":"add","path":"hp","value":3}]',null,2,0,0,3,14,false),
 ('clamber-treads','clamber-treads-regeared-drive','Regeared Drive','upgrade','Increase Torque by 4.','[{"op":"add","path":"stats.torque","value":4}]',null,2,1,0,3,15,false)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug,r.name,r.action_type,d.id,'{}'::jsonb,r.description,r.effects::jsonb,r.damage_effects::jsonb,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,r.blueprint,false
from recipes r join public.component_definitions d on d.slug=r.device
on conflict (slug) do nothing;
-- One ready unclaimed card per definition; regional distribution/resources and variants come later.
insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d where d.slug in ('monotrack','siege-treads','clamber-treads')
and not exists(select 1 from public.components c where c.definition_id=d.id);
insert into public.construction_projects(component_id,upgrade_definition_id,name,action_type,description,effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc)
select c.id,u.id,u.name,u.action_type,u.description,u.effects,u.scrap_cost,u.oil_cost,u.crystal_cost,u.required_progress,u.dc
from public.components c join public.component_definitions d on d.id=c.definition_id join public.upgrade_definitions u on u.component_definition_id=d.id
where d.slug in ('monotrack','siege-treads','clamber-treads') and c.state='unclaimed' and u.action_type='upgrade'
and not exists(select 1 from public.construction_projects p where p.component_id=c.id and p.upgrade_definition_id=u.id);
commit;
