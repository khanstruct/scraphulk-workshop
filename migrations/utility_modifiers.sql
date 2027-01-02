-- Utility modifiers: separate discoverable cards; fabrication recipes locked by default.
-- Tags are additive and constrain compatibility without changing existing instances.
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'hydraulic_drive')
where kind='device' and slug in ('hydraulic-arm','colossus-arm') and not ('hydraulic_drive'=any(coalesce(tags,'{}')));
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'gripper')
where kind='device' and category='utility' and subcategory='manipulation' and coalesce((stats->>'grapple_reach_ft')::integer,0)>0 and not ('gripper'=any(coalesce(tags,'{}')));
update public.component_definitions set tags=array_append(coalesce(tags,'{}'),'exposed_manipulator')
where kind='device' and category='utility' and subcategory='manipulation' and special_features @> '[{"key":"exposed"}]'::jsonb and not ('exposed_manipulator'=any(coalesce(tags,'{}')));

with designs(slug,name,subcategory,description,weight,salvage_dc,magical,compatibility,modifier_effects) as (values
('reinforced-drive-cables','Reinforced Drive Cables','manipulation','Thick braided drive cables and reinforced turnbuckles increase an articulated arm’s strength.',1,13,false,'{"subcategories":["manipulation"],"magical":false}'::jsonb,'[{"op":"add","path":"stats.strength","value":2}]'::jsonb),
('telescoping-joint','Telescoping Joint','manipulation','Nested steel collars and extension sleeves extend the reach of a mounted weapon and gripper.',1,14,false,'{"subcategories":["manipulation"],"magical":false}'::jsonb,'[{"op":"add","path":"stats.mount_melee_reach_bonus_ft","value":5},{"op":"add","path":"stats.grapple_reach_ft","value":5,"if_positive":true}]'::jsonb),
('precision-gears','Precision Gears','manipulation','A finely balanced gnomish gyroscopic gear assembly steadies an articulated weapon mount.',1,13,false,'{"subcategories":["manipulation"],"magical":false}'::jsonb,'[{"op":"add","path":"stats.mount_attack_bonus","value":1}]'::jsonb),
('reinforced-joints','Reinforced Joints','manipulation','Double-braced articulations and riveted reinforcing plates protect an arm’s joints from damage.',1,13,false,'{"subcategories":["manipulation"],"magical":false}'::jsonb,'[{"op":"append","path":"special_features","if_absent":true,"value":{"key":"durable","name":"Durable","description":"Halves this component’s relative chance of being selected for component damage, after applying Vulnerability.","polarity":"positive"}}]'::jsonb),
('pressure-amplifier','Pressure Amplifier','manipulation','A compact auxiliary piston and hydraulic pressure chamber deliver greater striking force.',1,14,false,'{"subcategories":["manipulation"],"tags":["hydraulic_drive"]}'::jsonb,'[{"op":"add","path":"stats.mount_melee_damage_bonus","value":2}]'::jsonb),
('efficient-gearing','Efficient Gearing','manipulation','Closely meshed gears and smoothly lubricated bearings reduce the effort needed to operate an arm.',1,13,false,'{"subcategories":["manipulation"],"magical":false}'::jsonb,'[{"op":"add","path":"base_energy_cost","value":-1}]'::jsonb),
('grappling-claw','Grappling Claw','manipulation','A reinforced, serrated replacement claw gives a manipulator a secure grip on its enemies.',1,13,false,'{"subcategories":["manipulation"],"tags":["gripper"]}'::jsonb,'[{"op":"set","path":"stats.grapple_advantage","value":true}]'::jsonb),
('quick-release-mount','Quick-Release Mount','manipulation','A stout latch and interchangeable socket let an operator exchange mounted weapons without dismantling the arm.',1,14,false,'{"subcategories":["manipulation"]}'::jsonb,'[{"op":"append","path":"special_features","if_absent":true,"value":{"key":"quick_release_mount","name":"Quick Release","description":"As an action requiring no Energy, an operator controlling this arm or its mounted weapon can fit a working chassis-mounted weapon onto the arm. Its previous weapon, if any, is moved to the chassis. The arm must be operational and cannot be holding a shield. Both weapons remain installed; station links stay with their components.","polarity":"positive"}}]'::jsonb),
('retractable-mount','Retractable Mount','manipulation','A sliding armored housing folds vulnerable parts of a mechanical arm out of harm’s way.',1,14,false,'{"subcategories":["manipulation"],"tags":["exposed_manipulator"]}'::jsonb,'[{"op":"remove_key","path":"special_features","value":"exposed"}]'::jsonb),
('safety-harness','Safety Harness','operator_station','Heavy leather straps and brass buckles anchor the operator securely during violent movement.',0,12,false,'{"subcategories":["operator_station"]}'::jsonb,'[{"op":"append","path":"special_features","if_absent":true,"value":{"key":"safety_harness","name":"Safety Harness","description":"Operators in this station have advantage on ability checks and saving throws made to remain seated during falls, collisions, or when the scraphulk is knocked prone.","polarity":"positive"}}]'::jsonb),
('responsive-controls','Responsive Controls','operator_station','Responsive levers, balanced linkages, and precision bearings give an operator finer control of the scraphulk.',1,13,false,'{"subcategories":["operator_station"]}'::jsonb,'[{"op":"append","path":"special_features","if_absent":true,"value":{"key":"responsive_controls","name":"Responsive Controls","description":"Operators at this station gain a +2 bonus to Piloting (Wisdom) checks made while operating the scraphulk.","polarity":"positive"}}]'::jsonb),
('arcane-control-crystal','Arcane Control Crystal','operator_station','A faceted conduit crystal synchronizes its operator’s movements with the rhythm of the engine.',0,15,true,'{"subcategories":["operator_station"]}'::jsonb,'[{"op":"append","path":"special_features","if_absent":true,"value":{"key":"arcane_control_crystal","name":"Arcane Control Crystal","description":"Once per round, one seated operator using this station can reroll their own Energy die before it is committed to scoring. They must use the new result. This is a shared use if two operators occupy the station.","polarity":"positive"}}]'::jsonb)
)
insert into public.component_definitions
(slug,name,kind,category,subcategory,description,image_url,weight,hp,base_energy_cost,stats,special_features,compatibility,modifier_effects,is_prototype,salvage_dc,modifier_slots,magical,tags)
select slug,name,'modifier','utility',subcategory,description,'assets/'||slug||'.webp',weight,0,null,'{}'::jsonb,'[]'::jsonb,compatibility,modifier_effects,true,salvage_dc,0,magical,'{}'
from designs on conflict(slug) do nothing;

with recipes(slug,description,scrap,oil,crystals,progress,dc) as (values
('reinforced-drive-cables','Braid and tension the reinforced drive cables and forge their end fittings.',2,0,0,3,14),
('telescoping-joint','Forge the sliding sleeves, alignment collars, and lubricated stops.',2,1,0,3,15),
('precision-gears','Cut, balance, and align the precision gears and brass bearings.',1,1,0,3,14),
('reinforced-joints','Forge reinforcement collars and rivet them to the hinge assembly.',2,0,0,3,14),
('pressure-amplifier','Assemble the auxiliary piston, pressure chamber, and sealed oil pipes.',2,1,0,3,15),
('efficient-gearing','Cut the gear teeth, fit the bearings, and lubricate the mechanism.',1,1,0,3,14),
('grappling-claw','Forge the claw jaws, pin them to the mounting plate, and fit the gripping surfaces.',2,1,0,3,14),
('quick-release-mount','Forge the interchangeable socket and collar, and assemble the spring latch.',2,1,0,3,14),
('retractable-mount','Construct the recessed carriage and protective hinged plates.',2,1,0,3,15),
('safety-harness','Cut and stitch the reinforced leather straps and fit their iron anchors.',1,0,0,2,12),
('responsive-controls','Fit and calibrate the control levers, linkages, and lubricated pivots.',1,1,0,3,14),
('arcane-control-crystal','Cut the crystal, inscribe its binding runes, and fit it into its control socket.',1,0,1,3,16)
)
insert into public.upgrade_definitions
(slug,name,action_type,component_definition_id,compatibility,description,effects,damage_effects,scrap_cost,oil_cost,crystal_cost,required_progress,dc,is_prototype,is_blueprint,blueprint_default_enabled)
select r.slug||'-construction','Construct '||d.name,'fabricate',d.id,'{}'::jsonb,r.description,'[]'::jsonb,null,r.scrap,r.oil,r.crystals,r.progress,r.dc,d.is_prototype,true,false
from recipes r join public.component_definitions d on d.slug=r.slug
where not exists(select 1 from public.upgrade_definitions u where u.component_definition_id=d.id and u.action_type='fabricate')
on conflict(slug) do nothing;

insert into public.components(definition_id,state,is_functional,is_prototype)
select d.id,'unclaimed',true,d.is_prototype from public.component_definitions d
where d.slug in ('reinforced-drive-cables','telescoping-joint','precision-gears','reinforced-joints','pressure-amplifier','efficient-gearing','grappling-claw','quick-release-mount','retractable-mount','safety-harness','responsive-controls','arcane-control-crystal')
and not exists(select 1 from public.components c where c.definition_id=d.id);
