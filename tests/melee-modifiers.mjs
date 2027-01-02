import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {effective,compatibility,weaponAttackBonus,weaponDamageBonus,meleeAttackPower,changePolarity,subcategoryLabel} from '../model.js';

const modifiers = {
  "counterweight": {
    "slug": "counterweight",
    "name": "Counterweight",
    "kind": "modifier",
    "category": "melee",
    "subcategory": "slashing",
    "weight": 1,
    "hp": 0,
    "stats": {},
    "special_features": [],
    "compatibility": {
      "categories": [
        "melee"
      ]
    },
    "modifier_effects": [
      {
        "op": "add",
        "path": "stats.attack_bonus",
        "value": 1
      }
    ]
  },
  "serrated-edge": {
    "slug": "serrated-edge",
    "name": "Serrated Edge",
    "kind": "modifier",
    "category": "melee",
    "subcategory": "slashing",
    "weight": 1,
    "hp": 0,
    "stats": {},
    "special_features": [],
    "compatibility": {
      "subcategories": [
        "slashing"
      ]
    },
    "modifier_effects": [
      {
        "op": "add",
        "path": "stats.damage_bonus",
        "value": 2
      }
    ]
  },
  "heavy-cutting-edge": {
    "slug": "heavy-cutting-edge",
    "name": "Heavy Cutting Edge",
    "kind": "modifier",
    "category": "melee",
    "subcategory": "slashing",
    "weight": 1,
    "hp": 0,
    "stats": {},
    "special_features": [],
    "compatibility": {
      "subcategories": [
        "slashing"
      ],
      "tags": [
        "cutting_edge_step"
      ]
    },
    "modifier_effects": [
      {
        "op": "step_damage_die",
        "path": "stats.damage_die_sides",
        "value": 1
      },
      {
        "op": "add",
        "path": "stats.attack_bonus",
        "value": -1
      }
    ]
  },
  "hardened-point": {
    "slug": "hardened-point",
    "name": "Hardened Point",
    "kind": "modifier",
    "category": "melee",
    "subcategory": "piercing",
    "weight": 0,
    "hp": 0,
    "stats": {},
    "special_features": [],
    "compatibility": {
      "subcategories": [
        "piercing"
      ]
    },
    "modifier_effects": [
      {
        "op": "add",
        "path": "stats.damage_bonus",
        "value": 2
      }
    ]
  },
  "barbed-hook": {
    "slug": "barbed-hook",
    "name": "Barbed Hook",
    "kind": "modifier",
    "category": "melee",
    "subcategory": "piercing",
    "weight": 1,
    "hp": 0,
    "stats": {},
    "special_features": [],
    "compatibility": {
      "subcategories": [
        "piercing"
      ]
    },
    "modifier_effects": [
      {
        "op": "append",
        "path": "special_features",
        "if_absent": true,
        "value": {
          "key": "barbed_hook",
          "name": "Barbed Hook",
          "description": "On a hit, the target must succeed on a DC 12 Strength saving throw or be pulled 5 ft. toward the scraphulk to an unoccupied space, if one is available.",
          "polarity": "positive",
          "action_rider": true
        }
      }
    ]
  },
  "weighted-striking-head": {
    "slug": "weighted-striking-head",
    "name": "Weighted Striking Head",
    "kind": "modifier",
    "category": "melee",
    "subcategory": "bludgeoning",
    "weight": 2,
    "hp": 0,
    "stats": {},
    "special_features": [],
    "compatibility": {
      "subcategories": [
        "bludgeoning"
      ]
    },
    "modifier_effects": [
      {
        "op": "step_damage_die",
        "path": "stats.damage_die_sides",
        "value": 1
      }
    ]
  },
  "concussion-head": {
    "slug": "concussion-head",
    "name": "Concussion Head",
    "kind": "modifier",
    "category": "melee",
    "subcategory": "bludgeoning",
    "weight": 1,
    "hp": 0,
    "stats": {},
    "special_features": [],
    "compatibility": {
      "subcategories": [
        "bludgeoning"
      ]
    },
    "modifier_effects": [
      {
        "op": "append",
        "path": "special_features",
        "if_absent": true,
        "value": {
          "key": "concussion_head",
          "name": "Concussion Head",
          "description": "On a critical hit, the target must succeed on a DC 14 Strength saving throw or fall prone.",
          "polarity": "positive",
          "action_rider": true
        }
      }
    ]
  }
};
const device=(id,category,subcategory,stats,extra={})=>({id,definition_id:'d-'+id,state:'installed',is_functional:true,definition:{id:'d-'+id,name:id,kind:'device',category,subcategory,weight:2,hp:4,stats,special_features:[],modifier_slots:2,...extra}});
const weapon=(id,sub,sides,extra={})=>device(id,'melee',sub,{reach_ft:5,damage_type:sub,damage_dice_count:2,damage_die_sides:sides,attack_bonus:3,damage_bonus:0},extra);
const mod=(slug,state='storage')=>({id:slug,definition_id:'d-'+slug,definition:modifiers[slug],state,is_functional:true});
const attach=(slug,host,slot=1)=>({...mod(slug,'attached'),parent_component_id:host.id,modifier_slot:slot});
const sword=weapon('Iron Longsword','slashing',8,{tags:['cutting_edge_step']});
const ember=weapon('Emberbrand Sword','slashing',8,{tags:['cutting_edge_step'],magical:true});
ember.definition.stats={...ember.definition.stats,extra_damage_dice_count:1,extra_damage_die_sides:6,extra_damage_type:'fire',extra_damage_enabled:true};
const axe=weapon('Great Axe','slashing',12);
const lance=weapon('Iron-Tipped Lance','piercing',8);
const mace=weapon('Spiked Mace','bludgeoning',6);
const hammer=weapon('Warhammer','bludgeoning',10);
const gun=device('Cannon','ranged','cannon',{});
const engine=device('Engine','power','engine',{efficiency:3});
const chassis=device('Chassis','structure','chassis',{base_ac:10,weight_capacity:40,strength:14});
const arm=device('Arm','utility','manipulation',{strength:18},{base_energy_cost:6});
const seat=device('Pilot Seat','utility','operator_station',{operator_capacity:1});
seat.operator_ids=['u'];seat.station_links=[lance.id];
const hosts=[sword,ember,axe,lance,mace,hammer,gun,chassis];
const expected={
 counterweight:[sword,ember,axe,lance,mace,hammer],
 'serrated-edge':[sword,ember,axe],
 'heavy-cutting-edge':[sword,ember],
 'hardened-point':[lance],
 'barbed-hook':[lance],
 'weighted-striking-head':[mace,hammer],
 'concussion-head':[mace,hammer]
};
for(const [slug,allowed] of Object.entries(expected)){
 assert.deepEqual(hosts.filter(h=>compatibility(modifiers[slug],h.definition)),allowed,slug);
}
assert.equal(subcategoryLabel(modifiers.counterweight),'Universal');
const mounted=(host,...parts)=>[host,engine,chassis,arm,...parts];
const test=(host,slug)=>effective(host,mounted(host,attach(slug,host)),[]);
assert.equal(test(sword,'counterweight').stats.attack_bonus,4);
assert.equal(test(sword,'serrated-edge').stats.damage_bonus,2);
assert.equal(test(sword,'heavy-cutting-edge').stats.damage_die_sides,10);
assert.equal(test(sword,'heavy-cutting-edge').stats.attack_bonus,2);
assert.equal(test(ember,'heavy-cutting-edge').stats.extra_damage_die_sides,6);
assert.equal(test(axe,'heavy-cutting-edge').stats.damage_die_sides,12);
assert.equal(test(lance,'hardened-point').stats.damage_bonus,2);
assert.equal(test(mace,'weighted-striking-head').stats.damage_die_sides,8);
assert.equal(test(hammer,'weighted-striking-head').stats.damage_die_sides,12);
assert.equal(changePolarity(modifiers['heavy-cutting-edge'].modifier_effects[0]),'positive');
assert.equal(changePolarity(modifiers['heavy-cutting-edge'].modifier_effects[1]),'negative');
const armed={...sword,stats_overrides:{arm_component_id:arm.id}};
const heavy=attach('heavy-cutting-edge',armed),serrated=attach('serrated-edge',armed,2);
const actual=effective(armed,mounted(armed,heavy,serrated),[]);
assert.equal(weaponAttackBonus(actual,[arm.definition,chassis.definition].map((a,i)=>({...a,id:i?chassis.id:arm.id,state:'installed',is_functional:true}))),6);
assert.equal(actual.stats.damage_bonus,2);
assert.equal(actual.base_energy_cost,null);
const damaged={...sword,is_functional:false};
assert.equal(test(damaged,'serrated-edge').stats.damage_bonus,0);
assert.equal(test(damaged,'heavy-cutting-edge').stats.damage_die_sides,8);
assert.equal(effective(sword,[sword,mod('serrated-edge')],[]).stats.damage_bonus,0);
assert.match(test(lance,'barbed-hook').special_features.find(f=>f.key==='barbed_hook').description,/DC 12 Strength saving throw/);
assert.match(test(hammer,'concussion-head').special_features.find(f=>f.key==='concussion_head').description,/critical hit.*DC 14 Strength saving throw/);

// Exercise both stat block surfaces and the mounted component detail.
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dialog={open:false,showModal(){this.open=true},close(){this.open=false},addEventListener(){}};
const detail={innerHTML:''},stub={addEventListener(){}};
globalThis.document={querySelector:s=>s==='#detail'?dialog:s==='#detail-content'?detail:stub,addEventListener(){}};
globalThis.window={addEventListener(){}};
globalThis.location={hash:'',search:'',href:'https://example.test/'};
const source=fs.readFileSync(path.join(dir,'app.js'),'utf8')
 .replace(/from '\.\/model\.js\?[^']+'/, "from '"+pathToFileURL(path.join(dir,'model.js')).href+"'")
 .replace(/\bstart\(\);\s*$/,'export {S,renderDetail,renderOverview,renderStation,availableModifiers};');
const {S,renderDetail,renderOverview,renderStation,availableModifiers}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const baseState={team:{name:'Test Hulk',scrap:10,oil:10,conduit_crystals:10},member:{role:'crew',display_name:'Pilot'},userId:'u',projects:[],repairDefinitions:[],salvageQuotes:{}};
const hook=attach('barbed-hook',lance);
Object.assign(S,{...baseState,items:[...mounted(lance,hook),seat],selected:lance.id,tab:'overview'});
for(const html of [renderOverview(),renderStation()]){
 assert.match(html,/<em>Iron-Tipped Lance\.<\/em><\/strong>.*?<em>Hit:<\/em> 2d8 \+ 2 piercing damage\. On a hit, the target must succeed on a DC 12 Strength saving throw/);
 assert.match(html,/Requires at least 10 ft\. of movement/);
}
renderDetail();assert.match(detail.innerHTML,/<h3>Action<\/h3>.*?DC 12 Strength saving throw/);
lance.stats_overrides={arm_component_id:arm.id};
assert.match(renderOverview(),/⚡︎ 3<\/strong> <strong><em>Iron-Tipped Lance\./);
assert.match(renderStation(),/<em>Hit:<\/em> 2d8 \+ 4 piercing damage\. On a hit/);
assert.doesNotMatch(renderStation(),/Requires at least 10 ft\. of movement/);
delete lance.stats_overrides;
seat.station_links=[hammer.id];
Object.assign(S,{items:[...mounted(hammer,attach('concussion-head',hammer),attach('weighted-striking-head',hammer,2)),seat],selected:hammer.id});
assert.match(renderOverview(),/<em>Hit:<\/em> 2d12 \+ 2 bludgeoning damage\. On a critical hit, the target must succeed on a DC 14 Strength saving throw/);
assert.match(renderStation(),/On a critical hit, the target must succeed on a DC 14 Strength saving throw/);
renderDetail();assert.match(detail.innerHTML,/2d12 \+ 2 bludgeoning damage/);
S.items=[{...axe,state:'workshop'},mod('heavy-cutting-edge'),mod('counterweight')];S.tab='workshop';S.selected=axe.id;
assert.deepEqual(availableModifiers(S.items[0]).map(m=>m.id),['counterweight']);
S.selected='heavy-cutting-edge';renderDetail();
assert.match(detail.innerHTML,/Increase damage die by one step \(maximum d12\)/);
assert.match(detail.innerHTML,/Damage die below d12/);
assert.match(detail.innerHTML,/trait-name">Damage Die<\/div><p>Increase damage die by one step \(maximum d12\): d4 → d6 → d8 → d10 → d12\./);
assert.match(detail.innerHTML,/trait-name">Attack Rolls<\/div><p>−1 to hit\./);
assert.doesNotMatch(detail.innerHTML,/Damage Die Sides Modifier|Damage Die Sides when attached/);
S.items.push(mod('weighted-striking-head'));
S.selected='weighted-striking-head';renderDetail();
assert.match(detail.innerHTML,/trait-name">Damage Die<\/div><p>Increase damage die by one step \(maximum d12\)/);
assert.doesNotMatch(detail.innerHTML,/Damage Die Sides Modifier|−1 to hit/);
console.log('Seven melee modifiers: compatibility, attack/damage, die step cap, elemental damage, trigger text, energy costs and modifier picker passed.');
