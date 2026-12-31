-- Ironlink Treads: trade base speed for capacity.
update public.component_definitions set stats = stats || '{"torque":34,"base_speed_ft":10}'::jsonb where slug = 'ironlink-treads' returning name,weight,hp,base_energy_cost,stats;
