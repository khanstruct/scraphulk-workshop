-- Physical ability ratings and weapon accuracy recalibration.
begin;
with ratings(slug,stats) as (values
('hinged-weapon-mount','{"strength":12}'::jsonb),
('clockwork-arm','{"strength":14}'::jsonb),
('hydraulic-arm','{"strength":18}'::jsonb),
('precision-manipulator','{"strength":12}'::jsonb),
('telescopic-arm','{"strength":14}'::jsonb),
('colossus-arm','{"strength":22}'::jsonb),
('serpentine-arm','{"strength":14}'::jsonb),
('arcane-manipulator','{"strength":16}'::jsonb),
('reinforced-timber-frame','{"strength":12,"constitution":12}'::jsonb),
('prototype-chassis','{"strength":16,"constitution":14}'::jsonb),
('canvas-aerostat','{"dexterity":8}'::jsonb),
('reinforced-dirigible','{"dexterity":8}'::jsonb),
('runic-aetherbag','{"dexterity":14}'::jsonb),
('triple-aerostat','{"dexterity":12}'::jsonb),
('boilerjet-thruster','{"dexterity":10}'::jsonb),
('dragonbreath-thruster','{"dexterity":12}'::jsonb),
('phoenixfire-thruster','{"dexterity":16}'::jsonb),
('arachnid-legs','{"dexterity":16}'::jsonb),
('colossus-legs','{"dexterity":8}'::jsonb),
('piston-legs','{"dexterity":12}'::jsonb),
('springheel-legs','{"dexterity":14}'::jsonb),
('strider-legs','{"dexterity":18}'::jsonb),
('arcane-vortex-propeller','{"dexterity":16}'::jsonb),
('belt-driven-propeller','{"dexterity":12}'::jsonb),
('twin-screw-propellers','{"dexterity":14}'::jsonb),
('clamber-treads','{"dexterity":12}'::jsonb),
('ironlink-treads','{"dexterity":8}'::jsonb),
('monotrack','{"dexterity":14}'::jsonb),
('siege-treads','{"dexterity":6}'::jsonb),
('zephyrglass-treads','{"dexterity":16}'::jsonb),
('forged-iron-wheels','{"dexterity":14}'::jsonb),
('prototype-wheels','{"dexterity":12}'::jsonb),
('reinforced-wooden-wheels','{"dexterity":10}'::jsonb),
('swiftwind-wheels','{"dexterity":18}'::jsonb),
('scavenged-iron-plating','{"constitution":12}'::jsonb),
('prototype-plating','{"constitution":16}'::jsonb)
)
update public.component_definitions d set stats=d.stats||r.stats
from ratings r where d.slug=r.slug and d.kind='device';

-- The catalogue marker makes the accuracy reduction safe to repeat.
update public.components c
set stats_overrides=jsonb_set(c.stats_overrides,'{attack_bonus}',to_jsonb((c.stats_overrides->>'attack_bonus')::int-2))
from public.component_definitions d
where c.definition_id=d.id and d.kind='device' and d.category in ('melee','ranged')
and jsonb_typeof(d.stats->'attack_bonus')='number'
and d.stats->>'ability_attack' is distinct from 'true'
and jsonb_typeof(c.stats_overrides->'attack_bonus')='number';

update public.component_definitions d
set stats=jsonb_set(d.stats,'{attack_bonus}',to_jsonb((d.stats->>'attack_bonus')::int-2))||'{"ability_attack":true}'::jsonb
where d.kind='device' and d.category in ('melee','ranged')
and jsonb_typeof(d.stats->'attack_bonus')='number'
and d.stats->>'ability_attack' is distinct from 'true';

-- New STR modifiers replace old flat arm melee damage bonuses.
update public.component_definitions set stats=stats-'mount_melee_damage_bonus'
where slug in ('hydraulic-arm','colossus-arm');
update public.components c set stats_overrides=c.stats_overrides-'mount_melee_damage_bonus'
from public.component_definitions d
where c.definition_id=d.id and d.slug in ('hydraulic-arm','colossus-arm')
and c.stats_overrides ? 'mount_melee_damage_bonus';

with copy(slug,action_description,features) as (values
('arcane-manipulator','The scraphulk attempts to grapple or shove one target within 5 ft. of it, or lifts or manipulates an object within that reach. The arm must be free of weapons and shields. The scraphulk makes a Strength (Athletics) check using this arm’s Strength modifier (+3), contested by the target’s Strength (Athletics) or Dexterity (Acrobatics) check. A target scraphulk uses its own Strength or Dexterity modifier. On a successful grapple, the target is grappled. On a successful shove, the target is knocked prone or pushed 5 ft. away.'::text,'[{"key":"gripping_claw","name":"Gripping Claw","polarity":"positive","description":"While this arm has no weapon or shield mounted on it, the scraphulk can use it to grapple or shove a target, or to lift or manipulate an object."},{"key":"arcane_articulation","name":"Arcane Articulation","polarity":"positive","description":"Attack rolls made with a weapon mounted on this arm gain an additional +1 bonus. The arm is immune to faults that affect mechanical joints, but its arcane bindings can be disrupted."},{"key":"fragile","name":"Fragile","polarity":"negative","description":"Delicate articulation makes this component more susceptible to damage."}]'::jsonb),
('clockwork-arm','The scraphulk attempts to grapple or shove one target within 5 ft. of it, or lifts or manipulates an object within that reach. The arm must be free of weapons and shields. The scraphulk makes a Strength (Athletics) check using this arm’s Strength modifier (+2), contested by the target’s Strength (Athletics) or Dexterity (Acrobatics) check. A target scraphulk uses its own Strength or Dexterity modifier. On a successful grapple, the target is grappled. On a successful shove, the target is knocked prone or pushed 5 ft. away.'::text,'[{"key":"gripping_claw","name":"Gripping Claw","polarity":"positive","description":"While this arm has no weapon or shield mounted on it, the scraphulk can use it to grapple or shove a target, or to lift or manipulate an object."}]'::jsonb),
('colossus-arm','The scraphulk attempts to grapple or shove one target within 5 ft. of it, or lifts or manipulates an object within that reach. The arm must be free of weapons and shields. The scraphulk makes a Strength (Athletics) check using this arm’s Strength modifier (+6), contested by the target’s Strength (Athletics) or Dexterity (Acrobatics) check. A target scraphulk uses its own Strength or Dexterity modifier. On a successful grapple, the target is grappled. On a successful shove, the target is knocked prone or pushed 5 ft. away. The scraphulk has advantage on Strength (Athletics) checks made to grapple a target with this arm. The scraphulk has advantage on Strength (Athletics) checks made to shove a target with this arm. The arm can lift unusually heavy objects, at the DM’s discretion.'::text,'[{"key":"gripping_claw","name":"Gripping Claw","polarity":"positive","description":"While this arm has no weapon or shield mounted on it, the scraphulk can use it to grapple or shove a target, or to lift or manipulate an object."},{"key":"colossal_force","name":"Colossal Force","polarity":"positive","description":"The scraphulk has advantage on Strength (Athletics) checks made to grapple a target with this arm. The scraphulk has advantage on Strength (Athletics) checks made to shove a target with this arm. The arm can lift unusually heavy objects, at the DM’s discretion."},{"key":"durable","name":"Durable","polarity":"positive","description":"Halves this component’s relative chance of being selected for component damage, after applying Vulnerability."}]'::jsonb),
('hinged-weapon-mount',null::text,'[{"key":"weapon_mount_only","name":"Weapon Mount Only","polarity":"neutral","description":"The scraphulk can use this mount to operate a weapon or shield. The mount cannot grapple, shove, lift, or manipulate objects."}]'::jsonb),
('hydraulic-arm','The scraphulk attempts to grapple or shove one target within 5 ft. of it, or lifts or manipulates an object within that reach. The arm must be free of weapons and shields. The scraphulk makes a Strength (Athletics) check using this arm’s Strength modifier (+4), contested by the target’s Strength (Athletics) or Dexterity (Acrobatics) check. A target scraphulk uses its own Strength or Dexterity modifier. On a successful grapple, the target is grappled. On a successful shove, the target is knocked prone or pushed 5 ft. away. The scraphulk has advantage on Strength (Athletics) checks made to grapple a target with this arm. The arm can lift unusually heavy objects, at the DM’s discretion.'::text,'[{"key":"gripping_claw","name":"Gripping Claw","polarity":"positive","description":"While this arm has no weapon or shield mounted on it, the scraphulk can use it to grapple or shove a target, or to lift or manipulate an object."},{"key":"hydraulic_force","name":"Hydraulic Force","polarity":"positive","description":"The scraphulk has advantage on Strength (Athletics) checks made to grapple a target with this arm. The arm can lift unusually heavy objects, at the DM’s discretion."}]'::jsonb),
('precision-manipulator','The scraphulk attempts to grapple or shove one target within 5 ft. of it, or lifts or manipulates an object within that reach. The arm must be free of weapons and shields. The scraphulk makes a Strength (Athletics) check using this arm’s Strength modifier (+1), contested by the target’s Strength (Athletics) or Dexterity (Acrobatics) check. A target scraphulk uses its own Strength or Dexterity modifier. On a successful grapple, the target is grappled. On a successful shove, the target is knocked prone or pushed 5 ft. away. The scraphulk has advantage on ability checks made to manipulate delicate objects with this arm.'::text,'[{"key":"gripping_claw","name":"Gripping Claw","polarity":"positive","description":"While this arm has no weapon or shield mounted on it, the scraphulk can use it to grapple or shove a target, or to lift or manipulate an object."},{"key":"precision_articulation","name":"Precision Articulation","polarity":"positive","description":"Attack rolls made with a weapon mounted on this arm gain an additional +1 bonus. The scraphulk has advantage on ability checks made to manipulate delicate objects with this arm."},{"key":"fragile","name":"Fragile","polarity":"negative","description":"Delicate articulation makes this component more susceptible to damage."}]'::jsonb),
('serpentine-arm','The scraphulk attempts to grapple or shove one target within 10 ft. of it, or lifts or manipulates an object within that reach. The arm must be free of weapons and shields. The scraphulk makes a Strength (Athletics) check using this arm’s Strength modifier (+2), contested by the target’s Strength (Athletics) or Dexterity (Acrobatics) check. A target scraphulk uses its own Strength or Dexterity modifier. On a successful grapple, the target is grappled. On a successful shove, the target is knocked prone or pushed 5 ft. away. The scraphulk has advantage on Strength (Athletics) checks made to grapple a target with this arm. The arm can reach around corners and through narrow openings.'::text,'[{"key":"gripping_claw","name":"Gripping Claw","polarity":"positive","description":"While this arm has no weapon or shield mounted on it, the scraphulk can use it to grapple or shove a target, or to lift or manipulate an object."},{"key":"flexible_articulation","name":"Flexible Articulation","polarity":"positive","description":"Melee weapon attacks made with a weapon mounted on this arm have their reach increased by 5 ft. The scraphulk has advantage on Strength (Athletics) checks made to grapple a target with this arm. The arm can reach around corners and through narrow openings to manipulate objects."},{"key":"exposed","name":"Exposed","polarity":"negative","description":"The extended mechanism is particularly exposed to enemy attacks."}]'::jsonb),
('telescopic-arm','The scraphulk attempts to grapple or shove one target within 15 ft. of it, or lifts or manipulates an object within that reach. The arm must be free of weapons and shields. The scraphulk makes a Strength (Athletics) check using this arm’s Strength modifier (+2), contested by the target’s Strength (Athletics) or Dexterity (Acrobatics) check. A target scraphulk uses its own Strength or Dexterity modifier. On a successful grapple, the target is grappled. On a successful shove, the target is knocked prone or pushed 5 ft. away.'::text,'[{"key":"gripping_claw","name":"Gripping Claw","polarity":"positive","description":"While this arm has no weapon or shield mounted on it, the scraphulk can use it to grapple or shove a target, or to lift or manipulate an object."},{"key":"telescoping_reach","name":"Telescoping Reach","polarity":"positive","description":"Melee weapon attacks made with a weapon mounted on this arm have their reach increased by 10 ft. The scraphulk can grapple a target within 15 ft. of it by using this arm."},{"key":"exposed","name":"Exposed","polarity":"negative","description":"The extended mechanism is particularly exposed to enemy attacks."}]'::jsonb)
)
update public.component_definitions d set
stats=case when copy.action_description is null then d.stats else jsonb_set(d.stats,'{action_description}',to_jsonb(copy.action_description)) end,
special_features=copy.features
from copy where d.slug=copy.slug;

update public.component_definitions d
set special_features=coalesce(d.special_features,'[]'::jsonb)||'[{"key":"finesse","name":"Finesse","polarity":"positive","description":"When making an attack with this weapon, the scraphulk may use either its Dexterity modifier or the Strength modifier of the component wielding it for both the attack and damage rolls. The same modifier must be used for both rolls."}]'::jsonb
where d.slug='forged-rapier' and not exists (
select 1 from jsonb_array_elements(coalesce(d.special_features,'[]'::jsonb)) f where f->>'key'='finesse');

update public.component_definitions d
set stats=jsonb_set(d.stats,'{action_description}',to_jsonb('On a hit, a grounded scraphulk must succeed on a DC 14 Strength saving throw or fall prone.'::text))
where d.slug='thunderstone-cannon';
commit;
