begin;
-- Physical drive compatibility is explicit; elemental hover treads and pedal drives are excluded where appropriate.
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'mechanical_ground_drive')
where kind='device' and category='movement' and subcategory in ('wheels','treads','legs') and slug<>'zephyrglass-treads'
and not ('mechanical_ground_drive'=any(coalesce(tags,'{}')));
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'mechanical_track')
where kind='device' and category='movement' and subcategory='treads' and slug<>'zephyrglass-treads'
and not ('mechanical_track'=any(coalesce(tags,'{}')));
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'pneumatic_tires'),
stats=jsonb_set(stats,'{flat_tire_dc}',to_jsonb(case when slug='swiftwind-wheels' then 16 else 12 end))
where kind='device' and slug in ('prototype-wheels','reinforced-wooden-wheels','swiftwind-wheels')
and not ('pneumatic_tires'=any(coalesce(tags,'{}')));
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'powered_propeller')
where kind='device' and slug in ('arcane-vortex-propeller','twin-screw-propellers')
and not ('powered_propeller'=any(coalesce(tags,'{}')));
with designs(slug,name,subcategory,description,weight,salvage_dc,compatibility,modifier_effects) as (values
('high-torque-gearbox','High-Torque Gearbox','wheels','A heavy gear train that increases the driving force of mechanical locomotion at the expense of Energy.',1,14,'{"subcategories":["wheels","treads","legs"],"tags":["mechanical_ground_drive"]}'::jsonb,'[{"op":"add","path":"stats.torque","value":5,"if_positive":true},{"op":"add","path":"base_energy_cost","value":1}]'::jsonb),
('speed-gearbox','Speed Gearbox','wheels','A closely spaced transmission designed to increase the speed of a mechanical ground drive at the expense of Torque.',1,14,'{"subcategories":["wheels","treads","legs"],"tags":["mechanical_ground_drive"]}'::jsonb,'[{"op":"add","path":"stats.base_speed_ft","value":5,"if_positive":true},{"op":"add","path":"stats.torque","value":-4}]'::jsonb),
('suspension-assembly','Suspension Assembly','wheels','A set of iron leaf springs and articulated shock-dampening linkages that steady weapons while travelling.',1,13,'{"subcategories":["wheels"]}'::jsonb,'[{"op":"remove_key","path":"special_features","value":"unstable_firing"}]'::jsonb),
('reinforced-tire-liners','Reinforced Tire Liners','wheels','Flexible, reinforced bands fitted inside a pair of tires to resist punctures.',0,12,'{"subcategories":["wheels"],"tags":["pneumatic_tires"]}'::jsonb,'[{"op":"add","path":"stats.flat_tire_dc","value":-3}]'::jsonb),
('reinforced-track-links','Reinforced Track Links','treads','Heavier iron track links that improve traction and reinforce a mechanical tread assembly.',1,13,'{"subcategories":["treads"],"tags":["mechanical_track"]}'::jsonb,'[{"op":"add","path":"stats.torque","value":4,"if_positive":true},{"op":"add","path":"hp","value":2}]'::jsonb),
('articulated-track-shoes','Articulated Track Shoes','treads','Hinged, clawed track shoes that grip steep and even vertical surfaces.',2,14,'{"subcategories":["treads"],"tags":["mechanical_track"]}'::jsonb,'[{"op":"append","path":"special_features","if_absent":true,"value":{"key":"climbing","name":"Climbing","description":"The scraphulk has a climbing speed equal to half its movement speed.","polarity":"positive"}}]'::jsonb),
('joint-braces','Joint Braces','legs','Riveted splints and articulated brackets that help damaged leg assemblies remain stable.',1,12,'{"subcategories":["legs"]}'::jsonb,'[{"op":"add","path":"stats.leg_damage_dc","value":-2}]'::jsonb),
('counterbalanced-joints','Counterbalanced Joints','legs','Adjustable counterweights and geared joints that make a leg assembly more responsive.',1,13,'{"subcategories":["legs"]}'::jsonb,'[{"op":"add","path":"stats.dexterity","value":2}]'::jsonb),
('expansion-bellows','Expansion Bellows','balloon','A leather bellows and sealed valve assembly that increases a balloon system’s buoyant capacity.',1,13,'{"subcategories":["balloon"]}'::jsonb,'[{"op":"add","path":"stats.lift","value":8,"if_positive":true}]'::jsonb),
('protective-netting','Protective Netting','balloon','A woven rope harness that protects a balloon envelope without concealing its exposure.',1,12,'{"subcategories":["balloon"]}'::jsonb,'[{"op":"append","path":"special_features","if_absent":true,"value":{"key":"durable","name":"Durable","description":"Halves this component’s relative chance of being selected for component damage, after applying Vulnerability.","polarity":"positive"}}]'::jsonb),
('variable-pitch-blades','Variable-Pitch Blades','propellers','Adjustable wooden blades with brass pitch collars, providing greater propulsion or powered Lift depending on mounting configuration.',1,14,'{"subcategories":["propellers"]}'::jsonb,'[{"op":"add","path":"stats.propulsion_speed_ft","value":5,"if_positive":true}]'::jsonb),
('reduction-gearbox','Reduction Gearbox','propellers','A compact transmission that reduces the Energy needed to activate a powered propeller.',1,13,'{"subcategories":["propellers"],"tags":["powered_propeller"]}'::jsonb,'[{"op":"add","path":"base_energy_cost","value":-1}]'::jsonb),
('expansion-chamber','Expansion Chamber','combustion','A widened iron chamber that increases the distance of a thruster’s burst or leap.',1,14,'{"subcategories":["combustion"]}'::jsonb,'[{"op":"add","path":"stats.ground_leap_ft","value":10,"if_positive":true},{"op":"add","path":"stats.air_burst_ft","value":10,"if_positive":true}]'::jsonb),
('reinforced-combustion-chamber','Reinforced Combustion Chamber','combustion','A stout chamber clad in riveted iron bands that increases the durability of a thruster.',2,13,'{"subcategories":["combustion"]}'::jsonb,'[{"op":"add","path":"hp","value":3},{"op":"append","path":"special_features","if_absent":true,"value":{"key":"durable","name":"Durable","description":"Halves this component’s relative chance of being selected for component damage, after applying Vulnerability.","polarity":"positive"}}]'::jsonb)
)
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
select slug,name,'modifier','movement',subcategory,description,'assets/'||slug||'.webp',weight,0,null,'{}'::jsonb,'[]'::jsonb,compatibility,modifier_effects,true,salvage_dc,0,false,'{}'
from designs on conflict(slug) do nothing;

with recipes(component_slug,description,scrap,oil,crystals,progress,dc) as (values
('high-torque-gearbox','Forge and mesh the high-torque gears; fit the lubricated transmission housing.',2,1,0,4,15),
('speed-gearbox','Forge the speed gears and align the drive shaft.',2,1,0,4,15),
('suspension-assembly','Temper the leaf springs and fit the pivoting brackets.',2,1,0,3,14),
('reinforced-tire-liners','Bind reinforced leather and metal mesh into two flexible tire liners.',1,0,0,3,12),
('reinforced-track-links','Forge reinforced links and fit their lubricated pins.',2,1,0,3,14),
('articulated-track-shoes','Forge the articulated track shoes and fit their hinged cleats.',3,1,0,4,15),
('joint-braces','Fit the iron braces and their pivoting joints.',2,0,0,3,13),
('counterbalanced-joints','Balance the joint counterweights and lubricate their pivots.',2,1,0,3,14),
('expansion-bellows','Seal the expansion bellows and assemble the valve fittings.',2,1,0,4,14),
('protective-netting','Weave a stout rope harness and fit its fastening rings.',1,0,0,3,12),
('variable-pitch-blades','Carve, balance and fit the adjustable blades and pitch collars.',2,1,0,4,15),
('reduction-gearbox','Forge reduction gears and align the lubricated transmission.',2,1,0,3,14),
('expansion-chamber','Form and rivet the expanded chamber and seal its mounting flanges.',2,1,0,4,15),
('reinforced-combustion-chamber','Forge and rivet a heavy protective chamber casing.',3,0,0,3,14)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.component_slug||'-construction','Construct '||d.name,'fabricate',d.id,'{}'::jsonb,r.description,'[]'::jsonb,null,r.scrap,r.oil,r.crystals,r.progress,r.dc,true,true,false
from recipes r join public.component_definitions d on d.slug=r.component_slug
on conflict(slug) do nothing;

insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d
where d.slug in ('high-torque-gearbox','speed-gearbox','suspension-assembly','reinforced-tire-liners','reinforced-track-links','articulated-track-shoes','joint-braces','counterbalanced-joints','expansion-bellows','protective-netting','variable-pitch-blades','reduction-gearbox','expansion-chamber','reinforced-combustion-chamber')
and not exists(select 1 from public.components c where c.definition_id=d.id);
commit;
