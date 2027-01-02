import {categoryInfo,labelize,subcategoryLabel,effective,computeOverview,energyCost,compatibility,cardPresentation,statChanges,traitInfo,valuePolarity,changePolarity,mountedComponents,operationalMountedComponents,flatTireProfile,flatTireRepairProjects,componentTraits,overviewTraits,missingWorkMaterials,resourceList,hitLocationTable,hitRange,visibleRepairProjects,legDamageCheckText,legStabilityTrait,legStabilityRule,balloonProfile,configurationOptions,mountConfiguration,isManipulator,isWeapon,isPoweredMelee,isShield,isArmAttachment,shieldPower,protectionProfile,weaponArmId,meleeAttackPower,availableWeaponArms,weaponMountOperational,rangedMountBonus,weaponAttackBonus,rangedAttackPower,weaponMountModifiers,manipulatorActionText,physicalAbilityKeys,componentAbilityScore,abilityModifier,weaponAbilityProfile,weaponDamageBonus,quickReleaseProfile} from './model.js?v=industrial-drill-20270102';

const SUPABASE_URL='https://ldvphdtvuwemmnolnsjy.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_KX1j-PNq_AylKzphq_YCUQ_uzAHvJMR';
const app=document.querySelector('#app'), tabs=document.querySelector('#tabs'), dialog=document.querySelector('#detail'), dc=document.querySelector('#detail-content'), conn=document.querySelector('#connection'), toastEl=document.querySelector('#toast');
const S={api:null,team:null,member:null,userId:null,crew:[],stationCrew:[],blueprints:[],repairDefinitions:[],salvageQuotes:{},buildView:false,dmView:'crew',blueprintFilter:'all',items:[],projects:[],tab:'overview',selected:null,preview:null,modifierPicker:null,filter:'all',search:'',busy:false,live:false,channel:null,refreshTimer:null,invite:readInvite(),card:readCard()};
const memberFields='team_id,user_id,role,display_name,can_pilot,can_engineer';
const isDM=(m=S.member)=>m?.role==='dm';
const canPilot=(m=S.member)=>isDM(m)||m?.can_pilot===true;
const canEngineer=(m=S.member)=>isDM(m)||m?.can_engineer===true;
function crewRole(m){return isDM(m)?'DM':[m?.can_pilot?'Pilot':'',m?.can_engineer?'Engineer':''].filter(Boolean).join(' · ')||'Crew'}
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esc=x=>String(x??'').replace(/[&<>"']/g,y=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[y]));
const n=x=>Number(x)||0;
const stat=(label,value,bad=false)=>`<div class="stat${bad?' bad':''}"><div class="label">${esc(label)}</div><div class="value">${esc(value??'—')}</div></div>`;
const btn=(label,action,id='',style='secondary',extra='')=>`<button type="button" class="btn ${style}" data-action="${esc(action)}" data-id="${esc(id)}" ${extra}>${esc(label)}</button>`;
function readInvite(){return new URLSearchParams(location.hash.slice(1)).get('join')??new URLSearchParams(location.search).get('join')??''}
function readCard(){return new URLSearchParams(location.search).get('card')??new URLSearchParams(location.hash.slice(1)).get('card')??''}
const readLocal=k=>{try{return localStorage.getItem(k)}catch{return null}};
const writeLocal=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
function getImage(raw){try{const u=new URL(raw,location.href);if(/\/assets\/(repeating-ballista|gnomish-volley-gun|rotary-bolt-thrower|shardstorm|storm-conductor)\.webp$/.test(u.pathname))u.searchParams.set('v','auto-art-2');return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}}
const cName=c=>c.name_override??c.definition?.name??'Component';
const perItem=(id)=>S.items.find(x=>x.id===id);
const ownProjects=(id)=>S.projects.filter(p=>p.component_id===id);
const effectiveItem=(c)=>effective(c,S.items,S.projects);
let toastTimer;
function toast(message,error=false){toastEl.textContent=message;toastEl.className=error?'error':'';toastEl.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastEl.hidden=true,4500)}
function setStatus(text,live=false){conn.textContent=text;conn.classList.toggle('live',live)}
function requireResult(res){if(res.error)throw new Error(res.error.message);return res.data}
async function rpc(name,args){return requireResult(await S.api.rpc(name,args))}
function niceError(e){const m=e?.message??String(e);if(/anonymous sign-ins are disabled|anonymous provider/i.test(m))return 'Anonymous sign-ins are not enabled in Supabase. Ask the DM to enable them.';return m}
function clearUrl(field){const u=new URL(location.href);u.searchParams.delete(field);const h=new URLSearchParams(u.hash.slice(1));h.delete(field);u.hash=h.toString();history.replaceState({},'',u)}
function showJoin(note=''){tabs.hidden=true;app.innerHTML=`<section class="entry panel"><h1>Join the workshop</h1><p class="muted">Use your private invitation and character name. This browser will remember your session.</p>${note?`<div class="notice error" role="alert">${esc(note)}</div>`:''}
<form class="form" id="join-form"><label>Character name<input name="name" required maxlength="40" autocomplete="nickname" placeholder="e.g. Lyra"></label><label>Workshop invitation<input name="invite" required autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(S.invite)}" placeholder="Paste your invitation code"></label><button class="btn full" type="submit">Join Workshop</button></form>${S.card?'<p class="footer-note">Your salvage card will open after you join.</p>':''}</section>`;setStatus('Not joined')}
async function getMembership(){
 const session=requireResult(await S.api.auth.getSession()).session;
 if(!session)return false;
 S.userId=session.user.id;
 const membership=requireResult(await S.api.from('team_members').select(memberFields).eq('user_id',S.userId));
 if(!membership?.length)return false;
 const last=readLocal('scraphulk.activeTeam');
 S.member=membership.find(m=>m.team_id===last)??membership[0];writeLocal('scraphulk.activeTeam',S.member.team_id);return true;
}
async function refresh(render=true){
 if(!S.member)return;
 const tid=S.member.team_id;
 const previous=perItem(S.selected);
 const [teamRes,itemRes,memberRes,blueprints,salvageQuotes,stationCrew]=await Promise.all([
   S.api.from('teams').select('*').eq('id',tid).single(),
   S.api.from('components').select('*,definition:component_definitions(*)').eq('team_id',tid).order('created_at'),
   S.api.from('team_members').select(memberFields).eq('team_id',tid).eq('user_id',S.userId).single(),
   rpc('list_blueprints',{p_team:tid}),
   rpc('list_salvage_quotes',{p_team:tid}),
   rpc('list_station_crew',{p_team:tid})
 ]);
 const member=requireResult(memberRes);
 const [crew,repairDefinitions]=isDM(member)?await Promise.all([
   S.api.from('team_members').select(memberFields).eq('team_id',tid).order('created_at').then(requireResult),
   rpc('list_repair_definitions',{p_team:tid})
 ]):[[],[]];
 const team=requireResult(teamRes),items=requireResult(itemRes)??[];
 const ids=items.map(x=>x.id);
 const projects=ids.length?requireResult(await S.api.from('construction_projects').select('*').in('component_id',ids).order('created_at')):[];
 S.team=team;S.member=member;S.crew=crew??[];S.stationCrew=stationCrew??[];S.blueprints=blueprints??[];S.repairDefinitions=repairDefinitions??[];S.salvageQuotes=salvageQuotes??{};S.items=items;S.projects=projects??[];
 if(render){if(dialog.open&&previous&&((previous.state==='building'&&perItem(previous.id)?.state==='workshop')||(previous.state==='workshop'&&perItem(previous.id)?.state==='salvaged')))closeTransferredItem();renderPage();if(dialog.open&&!S.preview&&S.selected&&!dialog.contains(document.activeElement?.closest('form')))renderDetail();}
}
function subscribe(){
 if(S.channel)S.api.removeChannel(S.channel);
 const team=S.member.team_id;
 const update=()=>{clearTimeout(S.refreshTimer);S.refreshTimer=setTimeout(()=>refresh().catch(e=>toast(niceError(e),true)),120)};
 S.channel=S.api.channel('workshop-'+team)
 .on('postgres_changes',{event:'*',schema:'public',table:'teams',filter:'id=eq.'+team},update)
 .on('postgres_changes',{event:'*',schema:'public',table:'team_members',filter:'team_id=eq.'+team},update)
 .on('postgres_changes',{event:'*',schema:'public',table:'components',filter:'team_id=eq.'+team},update)
 .on('postgres_changes',{event:'*',schema:'public',table:'construction_projects'},update)
 .subscribe(s=>{S.live=s==='SUBSCRIBED';setStatus(S.live?'● Live':s==='CHANNEL_ERROR'?'Sync interrupted':'Connecting…',S.live)});
}
async function enter(){
 await refresh();tabs.hidden=false;subscribe();setStatus('Connecting…');
 if(S.card){await openCard(S.card);}
}
async function join(form){
 const formData=new FormData(form);const name=String(formData.get('name')??'').trim(),code=String(formData.get('invite')??'').trim();
 // Accept both raw codes and complete invitation links.
 const parsed=parseCode(code,'join');if(!parsed)throw new Error('Enter a valid workshop invitation.');
 const session=requireResult(await S.api.auth.getSession()).session;
 if(!session)requireResult(await S.api.auth.signInAnonymously());
 const teamId=await rpc('join_workshop',{p_code:parsed,p_name:name});
 writeLocal('scraphulk.activeTeam',teamId);S.invite='';clearUrl('join');
 if(!await getMembership())throw new Error('Could not load your workshop membership.');
 await enter();toast('Welcome, '+name+'.');
}
function parseCode(raw,key='card'){
 if(UUID.test(raw))return raw;
 try{const u=new URL(raw);const val=u.searchParams.get(key)??new URLSearchParams(u.hash.slice(1)).get(key);return UUID.test(val??'')?val:null}catch{return null}
}
const resourceTypes=[['scrap','Scrap','salvage_scrap'],['oil','Oil','salvage_oil'],['conduit_crystals','Conduit Crystals','salvage_crystals']];
function resourceBar(){
 return `<div class="resourcebar">${resourceTypes.map(([key,name])=>{
   const amount=n(S.team[key]);
   const arrows=canEngineer()?`<div class="resource-arrows" role="group" aria-label="Adjust ${name}"><button type="button" data-action="adjust-resource" data-id="${key}" data-delta="1" aria-label="Increase ${name}">▲</button><button type="button" data-action="adjust-resource" data-id="${key}" data-delta="-1" aria-label="Decrease ${name}"${amount<=0?' disabled':''}>▼</button></div>`:'';
   return `<div class="resource${arrows?' resource-adjust':''}"><div class="resource-amount"><strong>${amount}</strong><span>${name}</span></div>${arrows}</div>`;
 }).join('')}</div>`;
}
function salvageBundle(item){
 return resourceTypes.map(([key,name,column])=>({key,name,amount:n(item?.[column])})).filter(x=>x.amount>0);
}
function salvageBundleView(item){
 const bundle=salvageBundle(item);
 if(!bundle.length)return item.salvage_collected_at?'<section class="salvage-resources collected"><p class="muted small">Resources already collected.</p></section>':'';
 return `<section class="salvage-resources"><h3>Salvage resources</h3><div class="salvage-resource-list">${bundle.map(({name,amount})=>`<div><strong>+${amount}</strong> ${name}</div>`).join('')}</div></section>`;
}
function collectedResourceText(result){
 return resourceTypes.map(([key,name])=>n(result[key])>0?`+${n(result[key])} ${name}`:'').filter(Boolean).join(', ');
}
let resourceQueue=Promise.resolve();
function effectiveState(c){return c.state==='attached'?perItem(c.parent_component_id)?.state??'attached':c.state}
const signedBonus=v=>(v>=0?'+':'−')+Math.abs(v);
const abilityTone=mod=>mod>0?'positive':mod<0?'negative':'neutral';
const abilityText=score=>score==null?'—':score+' ('+signedBonus(abilityModifier(score))+')';
function statSummary(c){
 const active=effectiveState(c)==='installed'&&c.is_functional!==false;
 let display=c;
 if(active&&isWeapon(c)){
   const mounted=operationalMountedComponents(mountedComponents(S.items,S.projects)),mods=weaponMountModifiers(c,mounted);
   display={...c,stats:{...c.stats,damage_bonus:weaponDamageBonus(c,mounted)}};
   if(c.category==='melee'&&c.stats.reach_ft!=null)display.stats.reach_ft=n(c.stats.reach_ft)+mods.reach;
 }
 const scores=physicalAbilityKeys.map(key=>{
   const score=componentAbilityScore(c,key);
   return score==null||c.is_functional===false?null:key.slice(0,3).toUpperCase()+' '+abilityText(score);
 }).filter(Boolean);
 return [componentStatSummary(display),...scores].filter(Boolean).join(' · ');
}
function componentStatSummary(c){
 const s=c.stats;
 if(c.is_functional===false&&['installed','attached'].includes(c.state))return c.weight+' Wt · Inoperable';
 if(c.kind==='modifier')return 'Transferable modifier';
 if(balloonProfile(c))return `Lift ${balloonProfile(c).lift} / ${balloonProfile(c).nominalLift} · ${n(s.vertical_speed_ft)} ft. base vertical`;
 if(c.category==='movement'&&c.subcategory==='propellers')return c.state==='installed'?(mountConfiguration(c).value==='top'?'Lift '+n(s.propulsion_speed_ft):n(s.propulsion_speed_ft)+' ft. horizontal') : n(s.propulsion_speed_ft)+' ft. propulsion / '+n(s.propulsion_speed_ft)+' Lift';
 if(c.category==='movement'&&c.subcategory==='combustion')return c.state==='installed'?(mountConfiguration(c).value==='bottom'?n(s.ground_leap_ft)+' ft. leap':n(s.air_burst_ft)+' ft. thrust'):n(s.ground_leap_ft)+' ft. leap · '+n(s.air_burst_ft)+' ft. thrust';
 if(c.category==='movement')return `Torque ${Math.max(0,n(s.torque)-(flatTireProfile(c)?.loss??0))} · ${n(s.base_speed_ft)} ft. base`;
 if(c.category==='structure'&&c.subcategory==='chassis')return `Capacity ${s.weight_capacity??'—'} · AC ${s.base_ac??'—'}`;
 if(c.subcategory==='engine')return `Efficiency ${s.efficiency??'—'}`;
 if(c.category==='power'&&(s.energy_capacity!=null||s.protected_energy!=null))return [
   s.energy_capacity!=null?`${s.energy_capacity} Energy capacity`:null,
   s.protected_energy!=null?`${s.protected_energy} Protected energy`:null
 ].filter(Boolean).join(' · ');
 if(c.subcategory==='operator_station')return `${s.operator_capacity??1} operator${s.operator_capacity===1?'':'s'}`;
 if(s.ac_bonus!=null)return `+${s.ac_bonus} AC`;
 if(s.save_dc!=null){return `DC ${s.save_dc} ${s.save_ability??'Dexterity'} · ${s.area_size_ft??'—'} ft. ${s.area_shape??'area'}${s.damage_dice_count!=null?' · '+damageString(s):''}`;}
 if(s.damage_dice_count!=null){const extra=extraDamage(s);return `${Number(s.attacks_per_activation)>1?s.attacks_per_activation+' × ':''}${damageString(s)}${extra?' '+String(s.damage_type??'').toLowerCase()+' + '+extra+' '+String(s.extra_damage_type??'').toLowerCase():''} · ${s.range_ft??s.reach_ft??'—'} ft.`;}
 if(c.kind==='modifier')return 'Transferable modifier';
 return `${c.weight} Wt · ${c.hp} HP`;
}
function conditionText(meta){
 if(meta.location==='Blueprint'||meta.building||meta.condition==='Destroyed')return `<span class="condition ${meta.building?'building':meta.damaged||meta.condition==='Destroyed'?'damaged':'ready'}">${esc(meta.condition)}</span>`;
 return (meta.damaged?'<span class="condition damaged">Damaged</span>':'')+(meta.damaged&&meta.ready?' · ':'')+(meta.ready?'<span class="condition ready">Ready</span>':'');
}
function attachedDamage(item){
 return S.items.filter(x=>x.state==='attached'&&x.parent_component_id===item.id).flatMap(x=>cardPresentation(x,S.projects,S.items).damageNames.map(name=>cName(x)+': '+name));
}
function weaponOnArm(armId){
 return S.items.find(item=>item.state==='installed'&&isArmAttachment(item.definition)&&weaponArmId(effectiveItem(item))===armId);
}
function armMountName(id){
 const arm=perItem(id);
 if(!arm)return 'Unavailable arm';
 const name=cName(arm),same=S.items.filter(x=>x.state==='installed'&&isManipulator(effectiveItem(x))&&cName(x)===name);
 return name+(same.length>1?' #'+(same.findIndex(x=>x.id===id)+1):'');
}
function weaponMountName(c){
 const id=weaponArmId(c);
 return id?armMountName(id):isShield(c)?'Arm required':'Chassis';
}
function renderWeaponInstall(item,c,o){
 const arms=availableWeaponArms(S.items,S.projects);
 const disabled=c.is_functional===false?' disabled':'',melee=c.category==='melee',shield=isShield(c);
 const hasAttack=c.stats.attack_bonus!=null&&Number.isFinite(Number(c.stats.attack_bonus));
 const mounted=operationalMountedComponents(mountedComponents(S.items,S.projects));
 const chassisWeapon={...c,stats:{...c.stats,arm_component_id:null}};
 const mountPreview=weapon=>{
   const rating=weaponAbilityProfile(weapon,mounted);
   if(!hasAttack||rating.score==null)return null;
   const hit=weaponAttackBonus(weapon,mounted),damage=weaponDamageBonus(weapon,mounted);
   return ' · '+signedBonus(hit)+' to hit'+(melee&&weapon.stats.damage_dice_count!=null?' · '+damageString({...weapon.stats,damage_bonus:damage})+' damage':'')+' ('+rating.ability+')';
 };
 const chassisLabel=(melee?'Chassis — '+(isPoweredMelee(c)?'⚡ '+(meleeAttackPower(chassisWeapon,mounted,o.efficiency).cost??'—')+' Energy + 10 ft. charge · Grants Burrowing Speed':'requires a 10 ft. charge'):'Chassis — ⚡ '+(rangedAttackPower(chassisWeapon,[],o.efficiency).cost??'—')+' Energy')+(mountPreview(chassisWeapon)??'');
 return `<form id="weapon-install-form" class="form" data-component="${esc(item.id)}" style="width:100%"><label>Mounting location<select name="mount" required${disabled}><option value="">${shield?'Choose an available arm':'Choose where to mount this weapon'}</option>${shield?'':`<option value="chassis">${esc(chassisLabel)}</option>`}${arms.map(a=>{
   const hypothetical={...c,stats:{...c.stats,arm_component_id:a.id}};
   const cost=melee?meleeAttackPower(hypothetical,[a],o.efficiency).cost:shield?energyCost(a.base_energy_cost,o.efficiency):rangedAttackPower(hypothetical,[a],o.efficiency).cost;
   const bonuses=weaponMountModifiers(hypothetical,[a]),preview=mountPreview(hypothetical);
   return `<option value="${esc(a.id)}">${esc(armMountName(a.id)+' — ⚡ '+(cost??'—')+' Energy'+(preview??((!shield&&hasAttack&&bonuses.attack?' · +'+bonuses.attack+' to hit':'')+(melee&&bonuses.damage?' · +'+bonuses.damage+' damage':'')))+(melee&&bonuses.reach?' · +'+bonuses.reach+' ft. reach':'')+(hasAttack&&bonuses.disadvantage?' · Disadvantage':''))}</option>`;
 }).join('')}</select></label><button type="submit" class="btn full"${disabled}>Install on Scraphulk</button></form>`;
}
// Modifier styling is semantic, not tied to a category or condition.
const modifierClass=c=>c?.kind==='modifier'?' modifier-card':'';
const modifierIcon=c=>c?.kind==='modifier'?'<span class="modifier-gear" aria-hidden="true">⚙</span> ':'';
function itemCard(item,hit=null){
 const c=effectiveItem(item),cat=categoryInfo[c.category]??['Component','◇'],image=c.image_url?getImage(c.image_url):null;
 const sub=subcategoryLabel(c)+(item.state==='installed'&&isArmAttachment(c)?' · '+weaponMountName(c):''),host=item.state==='attached'?perItem(item.parent_component_id):null,mod=c.kind==='modifier'?' · Modifier':'',count=S.items.filter(x=>x.parent_component_id===item.id).length,meta=cardPresentation(item,S.projects,S.items,c);
 const damages=[...meta.damageNames,...attachedDamage(item),legDamageNotice(item)].filter(Boolean);
 const operators=componentOperatorNames(item,c);
 return `<button type="button" class="component-card category-${esc(c.category)}${modifierClass(c)}" data-action="open" data-id="${esc(item.id)}"><span class="thumb">${image?`<img src="${esc(image)}" alt="">`:esc(cat[1])}</span><span><span class="name">${hit?`<span class="hit-number" title="Hit location ${esc(hitRange(hit.first,hit.last))}${hit.vulnerability>0?' · +'+esc(hit.vulnerability)+' Vulnerability':''}${hit.durable?' · Durable':''}">${esc(hitRange(hit.first,hit.last))}</span> `:''}${modifierIcon(c)}${esc((meta.upgraded?'Upgraded ':'')+c.name)}</span><br><span class="kind">${esc(sub+mod+(host?' · '+cName(host):''))}${count?' · '+count+' attached':''}</span><br>${operators!==null?operatorAssignment(operators):''}<span class="meta">${esc(statSummary(c))} · ${conditionText(meta)}</span>${damages.length?`<span class="component-damage value-negative">${esc(damages.join(' · '))}</span>`:''}</span><span class="arrow" aria-hidden="true">›</span></button>`
}
function attachedModifierCards(hostIds){
 const ids=new Set(hostIds),items=sortItems(S.items.filter(x=>x.state==='attached'&&ids.has(x.parent_component_id)));
 return items.length?`<section class="hulk-traits"><h2>Attached modifiers</h2>${listCards(items,'')}</section>`:'';
}
function listCards(items,empty){return items.length?`<div class="component-grid">${items.map(item=>itemCard(item)).join('')}</div>`:`<div class="empty">${esc(empty)}</div>`}
const sortItems=items=>[...items].sort((a,b)=>String(a.definition?.category??'').localeCompare(String(b.definition?.category??''))||cName(a).localeCompare(cName(b)));
function sourceLabels(sources=[]){
 const counts=new Map();for(const s of sources)counts.set(s.name,(counts.get(s.name)??0)+1);
 return [...counts].map(([name,count])=>name+(count>1?' ×'+count:'')).join(' · ');
}
function tireCheckboxes(c,title=''){
 const tire=flatTireProfile(c);if(!tire)return '';
 return `<div class="tire-check-group"><div class="tire-check-head">${title?`<strong>${esc(title)}</strong>`:''}<span class="${tire.flats?'value-negative':'muted'}">${tire.flats} / ${tire.count} flat · −${tire.perTire} Torque each${tire.flats?' · −'+tire.loss+' total':''}</span></div>
 <div class="tire-checks">${Array.from({length:tire.count},(_,i)=>i+1).map(index=>`<label class="tire-check${tire.flatSlots.includes(index)?' is-flat':''}${canEngineer()?'':' is-readonly'}"><input type="checkbox" data-flat-tire="${esc(c.id)}" data-tire-index="${index}" aria-label="${esc((title||c.name)+' tire '+index+' flat')}" ${tire.flatSlots.includes(index)?'checked':''}${canEngineer()?'':' disabled'}><span>Tire ${index}</span></label>`).join('')}</div></div>`;
}
function balloonCheckboxes(c,title=''){
 const b=balloonProfile(c);if(!b)return '';
 return `<div class="tire-check-group"><div class="tire-check-head">${title?`<strong>${esc(title)}</strong>`:''}<span class="${b.ruptured?'value-negative':'muted'}">${b.ruptured} / ${b.count} ruptured · ${b.lift} / ${b.nominalLift} Lift</span></div>
 <div class="tire-checks">${Array.from({length:b.count},(_,i)=>i+1).map(index=>`<label class="tire-check${b.rupturedSlots.includes(index)?' is-flat':''}${canEngineer()?'':' is-readonly'}"><input type="checkbox" data-balloon-rupture="${esc(c.id)}" data-balloon-index="${index}" aria-label="${esc((title||c.name)+' balloon '+index+' ruptured')}" ${b.rupturedSlots.includes(index)?'checked':''}${canEngineer()?'':' disabled'}><span>Balloon ${index}</span></label>`).join('')}</div></div>`;
}
function protectiveCheckboxes(c,title=''){
 const p=protectionProfile(c);if(!p)return '';
 const label=p.mode==='damage'?'Ablative Layer':'Protective Layer';
 const checks=Array.from({length:p.count},(_,i)=>i+1).map(index=>`<label class="tire-check${p.spentSlots.includes(index)?' is-flat':''}${canEngineer()?'':' is-readonly'}"><input type="checkbox" data-protective-damage="${esc(c.id)}" data-layer-index="${index}" aria-label="${esc((title||c.name)+' layer '+index+' spent')}" ${p.spentSlots.includes(index)?'checked':''}${canEngineer()?'':' disabled'}><span>${label}${p.count>1?' '+index:''}</span></label>`).join('');
 return `<div class="tire-check-group"><div class="tire-check-head">${title?`<strong>${esc(title)}</strong>`:''}<span class="${p.spent?'value-negative':'muted'}">${p.remaining} / ${p.count} ready${p.mode==='damage'?' · '+p.amount+' damage absorbed':''}</span></div><div class="tire-checks">${checks}</div></div>`;
}
function statBlockTraits(){
 const traits=overviewTraits(S.items,S.projects,assignedOperatorName);
 const mounted=mountedComponents(S.items,S.projects);
 // Include the effects of attached modifiers, and identify the host they affect.
 for(const c of operationalMountedComponents(mounted).filter(x=>x.kind==='modifier')){
    const host=mounted.find(x=>x.id===c.parent_component_id);
    const effects=(c.modifier_effects??[]).filter(e=>!(e.op==='append'&&e.path==='special_features')&&(!e.if_positive||Number(host?.stats?.[String(e.path).replace(/^stats\./,'')])>0));
    if(!host||!effects.length)continue;
    const polarities=new Set(effects.map(changePolarity));
    traits.push({name:c.name,kind:'modifier',description:effects.map(effectText).join(' · ')+' on '+host.name+'.',
     polarity:polarities.size===1?[...polarities][0]:'neutral',sources:[]});
 }
 const tireComponents=mounted.filter(c=>flatTireProfile(c)),tracked=new Set();
 const tireName=c=>c.name+' · Pair '+(tireComponents.findIndex(x=>x.id===c.id)+1);
 const rows=traits.map(t=>{
   let controls='';
   if(t.key==='flat_tire'){
     const sources=tireComponents.filter(c=>t.sources?.some(s=>s.id===c.id));
     controls=sources.map(c=>{tracked.add(c.id);return tireCheckboxes(c,tireName(c))}).join('');
   }
   return `<article class="hulk-trait ${esc(t.polarity)}${modifierClass(t)}"><p><strong class="hulk-trait-name">${modifierIcon(t)}${esc(t.name)}.</strong> ${t.kind==='modifier'?`<span class="effect-${esc(t.polarity)}">${esc(t.description)}</span>`:traitDescriptionHTML(t)}</p>${t.sources?.length&&!controls?`<div class="hulk-trait-source">${esc(sourceLabels(t.sources))}</div>`:''}${controls}</article>`;
 });
 const otherTires=tireComponents.filter(c=>!tracked.has(c.id));
 if(otherTires.length)rows.push(`<article class="hulk-trait"><p><strong class="hulk-trait-name">Tire condition.</strong></p>${otherTires.map(c=>tireCheckboxes(c,tireName(c))).join('')}</article>`);
 const protective=mounted.filter(c=>protectionProfile(c));
 for(const c of protective){const p=protectionProfile(c),trait=componentTraits(c).find(t=>t.key==='protective_layer');rows.push(`<article class="hulk-trait ${p.remaining?'positive':'negative'}"><p><strong class="hulk-trait-name">${esc(c.name)}.</strong> ${esc(trait?.description??'')}</p>${protectiveCheckboxes(c)}</article>`);}
 const balloons=mounted.filter(c=>balloonProfile(c));
 if(balloons.length)rows.push(`<article class="hulk-trait"><p><strong class="hulk-trait-name">Balloon condition.</strong> If hit, mark one intact balloon as ruptured. Insufficient Lift causes a fall if airborne.</p>${balloons.map((c,i)=>balloonCheckboxes(c,c.name+(balloons.length>1?' #'+(i+1):''))).join('')}</article>`);
 return `<section class="hulk-traits"><h2>Traits</h2><div class="hulk-trait-list">${rows.join('')||'<p class="muted">No active component traits.</p>'}</div></section>`;
}
// Attacks use effective mounted component stats, including completed projects and attached modifiers.
function actionDamage(stats){
 const count=Number(stats.damage_dice_count),sides=Number(stats.damage_die_sides),bonus=Number(stats.damage_bonus)||0;
 if(!(count>0&&sides>0))return stats.damage!=null&&Number.isFinite(Number(stats.damage))?String(stats.damage):null;
 return count+'d'+sides+(bonus>0?' + '+bonus:bonus<0?' − '+Math.abs(bonus):'');
}
// Structured fields keep attack/save text in sync with upgrades, repairs and
// modifiers, rather than embedding the original DC or area in a description.
function saveWeaponText(s){
 const size=Math.max(0,n(s.area_size_ft)),range=Math.max(0,n(s.range_ft));
 const shape=String(s.area_shape??'').toLowerCase();
 const area=shape==='radius'?'a '+size+' ft. radius centered on a point up to '+range+' ft. away':
   shape==='cone'?'a '+size+' ft. cone':shape==='line'?'a '+size+' ft. line':'the affected area';
 const dc=Math.max(0,n(s.save_dc)),ability=labelize(s.save_ability??'Dexterity');
 const dice=actionDamage(s),type=String(s.damage_type??'').trim().toLowerCase();
 const damage=dice?' On a failed save, a target takes '+dice+(type?' '+type:'')+' damage'+(s.save_success==='half'?', or half as much damage on a successful save':', and no damage on a successful save')+'.':'';
 const tail=String(s.action_description??'').trim();
 return 'Each target in '+area+' must make a DC '+dc+' '+ability+' saving throw.'+damage+(tail?' '+tail:'');
}
function weaponActionProfile(c,mounted){
 const mount=weaponMountModifiers(c,mounted),s={...c.stats};
 if(c.category==='melee'){s.reach_ft=(Number(s.reach_ft)||5)+mount.reach;s.damage_bonus=weaponDamageBonus(c,mounted);}
 if(c.category==='ranged'&&s.save_dc!=null)return {custom:saveWeaponText(s)};
 if(c.category==='ranged'&&weaponAttackBonus(c,mounted)==null&&typeof s.action_description==='string'&&s.action_description.trim())return {custom:s.action_description.trim()};
 const spell=c.subcategory==='spell'||c.subcategory==='spell_attack'||String(s.attack_type??'').toLowerCase().includes('spell');
 const type=s.attack_type?labelize(s.attack_type):((c.category==='melee'?'Melee':'Ranged')+' '+(spell?'Spell':'Weapon')+' Attack');
 const melee=type.toLowerCase().includes('melee'),isSpell=type.toLowerCase().includes('spell');
 const range=Number(s.range_ft)||0,explicitLong=Number(s.long_range_ft)||0;
 const long=explicitLong>0?Math.max(range,explicitLong):isSpell?0:range*2;
 const distance=melee?'reach '+(Number(s.reach_ft)||5)+' ft.':range>0?'range '+range+(long>range?'/'+long:'')+' ft.':'range —';
 const attack=weaponAttackBonus(c,mounted),hitBonus=attack==null?'—':attack>=0?'+'+attack:'−'+Math.abs(attack);
 const attacks=Math.max(1,Math.floor(Number(s.attacks_per_activation)||1));
 const target=String(s.target_text??(attacks>1?'one target per attack':'one target')).trim().replace(/\.$/,'');
 const dice=actionDamage(s),damageType=String(s.damage_type??'').trim().toLowerCase();
 const secondary=extraDamage(s),secondaryType=String(s.extra_damage_type??'').trim().toLowerCase();
 const hitDamage=[dice==null?null:dice+(damageType?' '+damageType:'')+' damage',secondary==null?null:secondary+(secondaryType?' '+secondaryType:'')+' damage'].filter(Boolean);
 const description=typeof s.action_description==='string'?s.action_description.trim():'';
 const riders=(c.special_features??[]).filter(f=>f.action_rider===true).map(f=>String(f.description??'').trim());
 const efficiency=n(mounted.find(x=>x.category==='power'&&x.subcategory==='engine')?.stats.efficiency);
 const boringTrait=isPoweredMelee(c)?componentTraits(c,null,efficiency).find(t=>t.key==='continuous_boring'):null;
 const charge=c.category==='melee'&&!weaponArmId(c)?'Requires at least 10 ft. of movement directly toward the target before attacking. This counts as a ramming attack.':'';
 return {type,boringTrait,details:(attacks>1?'Make '+attacks+' separate attacks per activation: ':'')+hitBonus+' to hit, '+distance+', '+target+'.',damage:hitDamage.length?hitDamage.join(' plus ')+(attacks>1?' per hit.':'.'):null,afterHit:[description,...riders,charge,mount.disadvantage&&attack!=null?'Attack rolls made with this arm have disadvantage.':''].filter(Boolean).join(' ')};
}
function isReactionComponent(c){return isShield(c)||String(c.stats?.activation_type??'').trim().toLowerCase()==='reaction';}
const activationHeading=c=>isReactionComponent(c)?'Reaction':'Action';
const isSpellConduit=c=>c?.kind==='device'&&c?.stats?.spell_channeling===true;
const channelReactionText='When able to cast an eligible spell with a casting time of a reaction, the linked operator can channel it through the conduit as that reaction. The spell affects the scraphulk instead of the caster.';
function defenseActionText(c){
 const s=c.stats??{};
 if(isShield(c)){
  const bonus=Math.max(0,n(s.reaction_ac_bonus)),ranged=s.ranged_reaction_ac_bonus==null?null:Math.max(0,n(s.ranged_reaction_ac_bonus));
  const spell=Math.max(0,n(s.ranged_spell_reaction_ac_bonus));
  return 'When an attack hits, but before damage is rolled, use the linked operator’s reaction to gain +'+bonus+' AC against that attack'+(ranged!=null?' (+'+ranged+' AC instead against ranged attacks)':'')+'.'+(spell?' Against a ranged spell attack, gain +'+((ranged??bonus)+spell)+' AC instead.':'')+(s.spell_save_advantage?' Alternatively, before rolling a saving throw against a magical attack, use the reaction to gain advantage on that saving throw.':'')+' Costs the mounted arm’s adjusted Energy Cost. Shield AC bonuses do not stack; use the highest bonus.';
 }
 if(s.reduction_dice_count!=null)return 'When the scraphulk would take damage, use the linked operator’s reaction to reduce the incoming damage by '+Math.max(0,n(s.reduction_dice_count))+'d'+Math.max(0,n(s.reduction_die_sides))+' (minimum 0).';
 return String(s.action_description??'').trim();
}
function traitDescriptionHTML(t){
 const description=esc(t?.description??'');
 return t?.key==='continuous_boring'?description.replace(/(Doing so requires )(\d+ energy)/,'$1<strong>$2</strong>'):description;
}
function actionProfileHTML(a){
 return a.custom?esc(a.custom):`<em>${esc(a.type)}:</em> ${esc(a.details)}${a.damage?' <em>Hit:</em> '+esc(a.damage):''}${a.afterHit?' '+esc(a.afterHit):''}${a.boringTrait?' <strong>'+esc(a.boringTrait.name)+'.</strong> '+traitDescriptionHTML(a.boringTrait):''}`;
}
function extraDamage(s){
 if(s.extra_damage_enabled===false)return null;
 return actionDamage({damage_dice_count:s.extra_damage_dice_count,damage_die_sides:s.extra_damage_die_sides,damage_bonus:s.extra_damage_bonus});
}
function combustionActionText(c,configured=c.state==='installed',flight=null){
 const s=c.stats,mode=mountConfiguration(c)?.value,tail=' '+String(s.action_description??'').trim();
 const rear='Rear-Mounted: propel the scraphulk up to '+Math.max(0,n(s.air_burst_ft))+' ft. horizontally while airborne or along the ground. Ground thrust requires operational ground locomotion with sufficient Torque; difficult terrain applies.';
 const bottom='Bottom-Mounted: while grounded, leap up to '+Math.max(0,n(s.ground_leap_ft))+' ft., clearing obstacles and difficult terrain, and land on a supporting surface.';
 return (configured?(mode==='bottom'?bottom:rear+(flight&&!flight.canFly&&!flight.canGroundMove?' Currently unavailable: requires sufficient Lift or working ground locomotion.':'')):rear+' '+bottom)+tail;
}
function propellerActionText(c,configured=c.state==='installed',flight=null){
 const s=c.stats,distance=Math.max(0,n(s.propulsion_speed_ft)),mode=mountConfiguration(c)?.value,tail=' '+String(s.action_description??'').trim();
 const rear='Rear-Mounted: '+(configured&&flight&&!flight.canFly?'Unavailable until sufficient Lift is maintained.':'While airborne, move horizontally up to '+distance+' ft. once per round.');
 const top='Top-Mounted: activate each round to provide '+distance+' powered Lift. Base Vertical Speed 5 ft. Activate enough Lift sources to support Total Weight; otherwise fall. Rotor activation also permits vertical movement as part of the shared Vertical Movement action, without paying for the rotor twice.';
 return (configured?mode==='top'?top:rear:rear+' '+top)+tail;
}
function verticalActionText(o){
 return 'Ascend or descend up to '+o.verticalSpeed+' ft. once per round with all working lift sources active. '+(o.hasRotors?'Shown cost includes all rotor activations and 1 Energy per working balloon. Do not pay again for rotors activated this round. Balloons hover for free; powered Lift requires activation every round.':'Hovering on balloons costs no Energy.');
}
function overviewActions(items,projects){
 const physical=mountedComponents(items,projects).filter(c=>c.kind!=='modifier');
 const mounted=operationalMountedComponents(physical);
 const efficiency=n(mounted.find(c=>c.category==='power'&&c.subcategory==='engine')?.stats.efficiency);
 const flight=computeOverview(items,projects);
 // A weapon takes the place of its arm's activation, rather than listing an
 // additional arm action or charging the arm separately.
 const armed=new Set(physical.filter(isArmAttachment).map(weaponArmId).filter(Boolean));
 const weapons=mounted.filter(c=>c.is_functional!==false&&(!isManipulator(c)||!armed.has(c.id))&&
   (!isArmAttachment(c)||weaponMountOperational(c,mounted))&&
   (['melee','ranged'].includes(c.category)||typeof c.stats.action_description==='string'&&c.stats.action_description.trim()));
 const actions=weapons.map(c=>{
   const s=c.stats,name=String(s.action_name??c.name);
   const meleePower=c.category==='melee'?meleeAttackPower(c,mounted,efficiency):null;
   const result={id:c.id,name,reaction:isReactionComponent(c),cost:isShield(c)?shieldPower(c,mounted,efficiency).cost:meleePower?meleePower.cost:c.category==='ranged'?rangedAttackPower(c,physical,efficiency).cost:energyCost(s.action_energy_cost??c.base_energy_cost,efficiency)};
   if(c.subcategory==='propellers'&&s.propulsion_speed_ft!=null){
     return {...result,custom:propellerActionText(c,true,flight)};
   }
   if(c.subcategory==='combustion'&&(s.ground_leap_ft!=null||s.air_burst_ft!=null)){
     return {...result,custom:combustionActionText(c,true,flight)};
   }
   if(isWeapon(c))return {...result,...weaponActionProfile(c,mounted)};
   if(isManipulator(c))return {...result,custom:manipulatorActionText(c)};
   if(c.category==='defense')return {...result,custom:defenseActionText(c)};
   if(typeof s.action_description==='string'&&s.action_description.trim())return {...result,custom:s.action_description.trim()};
   return {...result,custom:String(s.action_description??'')};
 });
 // The conduit has separate casting-time options, but only one station control link.
 for(const part of weapons.filter(isSpellConduit)){
   actions.push({id:part.id,controlId:part.id,channelReaction:true,name:'Channel Spell (Reaction)',cost:energyCost(part.base_energy_cost,efficiency),reaction:true,custom:channelReactionText});
 }
 for(const arm of physical.filter(isManipulator)){
   const profile=quickReleaseProfile(arm.id,items,projects);
   if(!profile||profile.blocked)continue;
   actions.push({id:arm.id,controlId:profile.current?.id??arm.id,quickRelease:true,name:'Quick Release ('+arm.name+')',cost:0,reaction:false,custom:'Fit a working chassis-mounted weapon onto this arm. Move its previous weapon, if any, to the chassis. Both weapons remain installed, and control links stay with their components. Uses the operator’s action.'});
 }
 const totals=new Map(),seen=new Map();
 for(const a of actions)totals.set(a.name,(totals.get(a.name)??0)+1);
 return actions.map(a=>{
   const index=(seen.get(a.name)??0)+1;seen.set(a.name,index);
   return {...a,name:a.name+(totals.get(a.name)>1?' #'+index:'')};
 });
}
function statBlockActions(){
 const actions=overviewActions(S.items,S.projects);
 const renderRow=a=>{
   const energy=`<strong class="value-negative" style="white-space:nowrap" title="Adjusted Energy cost" aria-label="${a.cost==null?'Unconfigured':esc(a.cost)} Energy">⚡︎ ${esc(a.cost??'—')}</strong>`;
   return `<article class="hulk-trait"><p>${energy} <strong><em>${esc(a.name)}.</em></strong> ${actionProfileHTML(a)}</p>${operatorAssignment(functionOperatorNames(actionControlTarget(a)))}</article>`;
 };
 const rows=actions.filter(a=>!a.reaction).map(renderRow),reactions=actions.filter(a=>a.reaction).map(renderRow);
 return `<section class="hulk-traits hulk-actions"><h2>Actions</h2><p class="muted small">Each linked operator may activate a component at its listed Energy Cost, using their action unless otherwise specified.</p><div class="hulk-trait-list">${rows.join('')||'<p class="muted">No mounted attack or action components.</p>'}</div></section>${reactions.length?`<section class="hulk-traits hulk-reactions" aria-label="Reactions"><h2>Reactions</h2><p class="muted small">Each linked operator may use their reaction at the listed Energy Cost.</p><div class="hulk-trait-list">${reactions.join('')}</div></section>`:''}`;
}
function hulkCore(label,value,tone='neutral',cost=null,baseCost=null,note='',operators=null){
 const energy=cost==null?'':` <span class="value-negative" style="white-space:nowrap" title="${baseCost==null?'Energy required for the displayed action':'Movement energy: '+esc(baseCost)+' base − engine efficiency (minimum 1)'}" aria-label="${esc(cost)} Energy per Movement action">⚡︎ ${esc(cost)}</span>`;
 return `<div class="hulk-core-stat"><dt>${esc(label)}${energy}</dt><dd class="value-${esc(tone)}">${esc(value)}${note?`<small style="display:block;margin-top:6px;color:var(--muted);font:400 11px/1.3 system-ui,sans-serif">${esc(note)}</small>`:''}${operators!==null?operatorAssignment(operators):''} </dd></div>`;
}
function hulkSpec(label,value,tone='neutral',note=''){
 return `<div class="hulk-spec"><dt>${esc(label)}</dt><dd><span class="value-${esc(tone)}">${esc(value)}</span>${note?`<small>${esc(note)}</small>`:''}</dd></div>`;
}

const isStation=item=>item?.definition?.kind==='device'&&item?.definition?.subcategory==='operator_station';
const installedStations=()=>S.items.filter(c=>c.state==='installed'&&isStation(c));
const assignedOperatorName=id=>S.stationCrew.find(m=>m.user_id===id)?.display_name??(id===S.userId?S.member?.display_name:null);
const stationOperatorName=id=>assignedOperatorName(id)??'Crew member';
function operatorNames(ids){
 return [...new Set((ids??[]).filter(Boolean))].map(stationOperatorName);
}
function functionOperatorNames(target){
 return operatorNames(installedStations().filter(s=>(s.station_links??[]).includes(target)).flatMap(s=>s.operator_ids??[]));
}
function legDamageNotice(item){return legDamageCheckText(item,S.items,S.projects,functionOperatorNames('movement'));}
function actionControlTarget(action){
 if(action.controlId)return action.controlId;
 return perItem(action.id)?.definition?.category==='movement'||['vertical-movement','burrowing-movement'].includes(action.id)?'movement':action.id;
}
function operatorAssignment(names){
 const text=names.length?'Assigned to '+(names.length===1?names[0]:names.length===2?names.join(' and '):names.slice(0,-1).join(', ')+', and '+names.at(-1)):'(Unassigned)';
 return `<span class="operator-assignment${names.length?'':' value-negative'}">${esc(text)}</span>`;
}
function componentOperatorNames(item,c){
 if(item.state!=='installed'||c.kind!=='device')return null;
 if(isStation(item))return operatorNames(item.operator_ids);
 if(c.category==='movement')return functionOperatorNames('movement');
 if(isManipulator(c)){
   const weapon=weaponOnArm(item.id);
   if(weapon)return functionOperatorNames(weapon.id);
   if(c.special_features.some(f=>f.key==='quick_release_mount'))return functionOperatorNames(item.id);
 }
 if(['melee','ranged'].includes(c.category)||(typeof c.stats.action_description==='string'&&c.stats.action_description.trim())||
   installedStations().some(s=>(s.station_links??[]).includes(item.id)))return functionOperatorNames(item.id);
 // Passive components do not require an operator or count as unassigned.
 return null;
}
function unassignedFunctions(){
 return stationTargets().filter(a=>functionOperatorNames(actionControlTarget(a)).length===0).map(a=>a.name);
}

const stationCouplers=station=>S.items.filter(c=>c.state==='attached'&&c.parent_component_id===station.id&&c.definition?.slug==='station-coupler'&&c.is_functional).length;
function stationTargets(){
 const actions=overviewActions(S.items,S.projects).filter(a=>!a.channelReaction&&perItem(a.id)?.definition?.category!=='movement'),o=computeOverview(S.items,S.projects);
 if(operationalMountedComponents(mountedComponents(S.items,S.projects)).some(x=>x.category==='movement'&&x.kind==='device')){
   actions.unshift(o.hasLiftSystems&&!o.hasGroundLocomotion?{id:'movement',name:'Vertical Movement',cost:o.verticalEnergy,custom:verticalActionText(o)}:o.hasPropellers&&!o.hasGroundLocomotion?{id:'movement',name:'Flying Speed',cost:o.flyingEnergy,custom:'Horizontal propulsion requires sufficient Lift.'}:{id:'movement',name:'Movement',cost:o.movementEnergy,custom:'Move up to '+o.speed+' ft. Torque '+o.torque+'; Total Weight '+o.weight+'.'+(o.hasClimbing?' Climbing Speed '+o.climbingSpeed+' ft.':'')});
 }
 return actions.filter(a=>!a.quickRelease||!actions.some(x=>!x.quickRelease&&actionControlTarget(x)===actionControlTarget(a))).map(a=>a.quickRelease?{...a,id:actionControlTarget(a)}:a);
}
function stationActionRow(a){
 const cost=a.cost==null?'—':a.cost;
 const parts=a.id==='vertical-movement'?S.items.filter(x=>x.state==='installed'&&x.definition?.subcategory==='balloon'):a.id==='movement'?S.items.filter(x=>x.state==='installed'&&x.definition?.category==='movement'):[perItem(a.id)].filter(Boolean);
 const engine=S.items.find(x=>x.state==='installed'&&x.definition?.subcategory==='engine'),workingEngine=engine?effectiveItem(engine):null,efficiency=workingEngine?.is_functional!==false?n(workingEngine?.stats.efficiency):0;
 const details=[...new Map(parts.map(effectiveItem).filter(p=>p.is_functional!==false).flatMap(c=>componentTraits(c,assignedOperatorName,efficiency)).filter(t=>!(a.channelReaction&&(t.key==='spell_channeling'||t.key==='fragile'))&&t.key!=='leg_stability'&&!(t.key==='continuous_boring'&&a.boringTrait)&&!(t.description&&a.afterHit?.includes(t.description))).map(t=>[t.key,t])).values()];
 return `<article class="hulk-trait station-action"><p><strong class="value-negative" title="Adjusted energy cost">⚡︎ ${esc(cost)}</strong> <strong><em>${esc(a.name)}.</em></strong> ${actionProfileHTML(a)}</p>${details.map(t=>`<p class="small"><strong>${esc(t.name)}.</strong> ${traitDescriptionHTML(t)}</p>`).join('')}${['movement','vertical-movement','burrowing-movement'].includes(a.id)?'':btn(a.quickRelease?'Exchange weapon':'View component','open',a.id,'secondary small')}</article>`;
}
function renderStationControls(item,c){
 const installing=item.state==='workshop',capacity=Math.max(1,Math.floor(n(c.stats.operator_capacity)||1));
 if(c.is_functional===false)return '';
 const taken=new Set(installedStations().filter(s=>s.id!==item.id).flatMap(s=>s.operator_ids??[])),available=S.stationCrew.filter(m=>!taken.has(m.user_id));
 const selected=item.operator_ids?.length?item.operator_ids:[available.find(m=>m.user_id===S.userId)?.user_id??available[0]?.user_id??''];
 const fields=Array.from({length:capacity},(_,i)=>`<label>Operator${capacity>1?' '+(i+1):''}<select name="operator" ${i===0?'required':''}><option value="">${i===0?'Choose an operator':'Unoccupied'}</option>${available.map(m=>`<option value="${esc(m.user_id)}"${selected[i]===m.user_id?' selected':''}>${esc(m.display_name)}</option>`).join('')}</select></label>`).join('');
 const assignment=`<section class="station-controls"><h3>${installing?'Assign operator and install':'Assigned operators'}</h3>${available.length?`<form id="station-operator-form" class="form" data-station="${esc(item.id)}" data-install="${installing}">${fields}<button type="submit" class="btn">${installing?'Install on Scraphulk':'Save operator assignment'}</button></form>`:'<p class="muted">No unassigned player profiles. Have the crew join the workshop first.</p>'}${btn('Refresh crew','refresh-station-crew',item.id,'secondary small')}</section>`;
 if(installing)return assignment;
 const targets=stationTargets(),links=item.station_links??[],shared=item.coupled_links??[],free=stationCouplers(item)-shared.length;
 const linked=links.map(key=>{const target=targets.find(x=>x.id===key);return `<div class="station-link-row"><div><strong>${esc(target?.name??(key==='movement'?'Movement':cName(perItem(key)??{})))}</strong><small class="muted">${shared.includes(key)?'Shared via Coupler':'Primary control'}${target?'':' · Unavailable'}</small></div>${btn('Unlink','station-unlink',item.id,'secondary small','data-target="'+esc(key)+'"')}</div>`}).join('');
 const options=targets.filter(t=>!links.includes(t.id)).map(t=>{const other=installedStations().find(s=>s.id!==item.id&&(s.station_links??[]).includes(t.id));return `<option value="${esc(t.id)}"${other&&free<1?' disabled':''}>${esc(t.name+(other?(free>0?' · Shared control':' · Requires Coupler'):''))}</option>`}).join('');
 return assignment+`<section class="station-controls"><h3>Connected actions</h3><p class="muted small">Couplers: ${shared.length} / ${stationCouplers(item)} shared links</p>${linked||'<p class="muted">No actions connected.</p>'}${options?`<form id="station-link-form" class="form" data-station="${esc(item.id)}"><label>Connect action<select name="target" required><option value="">Choose an action</option>${options}</select></label><button type="submit" class="btn">Link to station</button></form>`:'<p class="muted small">No additional mounted actions to connect.</p>'}</section>`;
}
function renderStation(){
 const seat=installedStations().find(s=>(s.operator_ids??[]).includes(S.userId));
 const header='<div class="toolbar"><h1>Operator Station</h1>'+btn('Open salvage card','scan','','secondary')+'</div>';
 if(!seat)return header+'<div class="panel empty"><h2>No station assigned</h2><p>Install an operator station from the Workshop and select your character, or ask your crew to assign you to an installed station.</p>'+btn('Refresh station','refresh-station-crew','','secondary')+'</div>';
 const c=effectiveItem(seat),functional=c.is_functional!==false,links=seat.station_links??[],actions=stationTargets().filter(a=>links.includes(a.id)&&!a.quickRelease),traits=functional?componentTraits(c,assignedOperatorName):[],other=(seat.operator_ids??[]).filter(id=>id!==S.userId);
 actions.push(...overviewActions(S.items,S.projects).filter(a=>(a.quickRelease||a.channelReaction)&&links.includes(actionControlTarget(a))));
 // Movement-linked stations also control special actions supplied by locomotion parts.
 if(links.includes('movement')){
   actions.push(...overviewActions(S.items,S.projects).filter(a=>perItem(a.id)?.definition?.category==='movement'));
   const o=computeOverview(S.items,S.projects);
   if(o.hasBurrowing)actions.push({id:'burrowing-movement',name:'Burrowing Movement',cost:o.burrowingEnergy,custom:'Burrow up to '+o.burrowingSpeed+' ft. through earth, sand, or loose scrap, but not solid stone or intact metal structures. Uses the Movement action; cost includes locomotion and the drill.'});
   if(o.hasLiftSystems&&o.hasGroundLocomotion)actions.push({id:'vertical-movement',name:'Vertical Movement',cost:o.verticalEnergy,custom:verticalActionText(o)});
 }
 const modifierHosts=[seat.id,...S.items.filter(x=>x.state==='installed'&&(links.includes(x.id)||(links.includes('movement')&&x.definition?.category==='movement'))).map(x=>x.id),...S.items.filter(x=>x.state==='installed'&&links.includes(x.id)&&isArmAttachment(x.definition)).map(x=>weaponArmId(effectiveItem(x))).filter(Boolean)];
 const legParts=links.includes('movement')?S.items.filter(item=>item.state==='installed'&&legStabilityTrait(effectiveItem(item))):[];
 const legWarnings=legParts.map(item=>({name:cName(item),check:legDamageNotice(item)})).filter(x=>x.check);
 const stabilitySection=legParts.length?`<section class="hulk-traits"><h2>Stability</h2><p class="small">${esc(legStabilityRule)}</p>${legWarnings.map(x=>`<p class="notice error"><strong>${esc(x.name)}:</strong> ${esc(x.check)}</p>`).join('')}</section>`:'';

 return header+`<article class="hulk-statblock station-statblock"><header class="hulk-statblock-header"><div><h2>${esc(S.member.display_name)}</h2><p>${esc(c.name)}</p>${other.length?'<p class="muted">Shared with '+esc(other.map(stationOperatorName).join(', '))+'</p>':''}</div>${btn('Manage Station','open',seat.id,'secondary small')}</header><dl class="hulk-core">${hulkCore('Operators',functional?(seat.operator_ids??[]).length+' / '+(c.stats.operator_capacity??1):'0 / 0')}${hulkCore('HP','+'+(functional?c.hp:0),'positive')}${hulkCore('Weight',c.weight,'negative')}</dl>${!functional?'<div class="notice error">Station is inoperable.</div>':''}${stabilitySection}${traits.length?`<section class="hulk-traits"><h2>Station traits</h2>${traits.map(t=>traitCard(t)).join('')}</section>`:''}<section class="hulk-traits hulk-actions"><h2>Actions</h2>${functional&&actions.some(a=>!a.reaction)?actions.filter(a=>!a.reaction).map(stationActionRow).join(''):'<p class="muted">No available connected actions. Open Manage Station to link installed components.</p>'}</section>${functional&&actions.some(a=>a.reaction)?`<section class="hulk-traits hulk-reactions" aria-label="Reactions"><h2>Reactions</h2>${actions.filter(a=>a.reaction).map(stationActionRow).join('')}</section>`:''}${attachedModifierCards(modifierHosts)}</article>`;
}

function renderHitLocations(installed){
 const table=hitLocationTable(installed.map(effectiveItem));
 if(!table)return '<div class="section-head"><h2>Installed components</h2></div>'+listCards(installed,'Nothing installed. Add a component from the Workshop.');
 const {count,sides,outcomes,entries,rerollStart}=table;
 const roll=count+'d'+sides;
 const reroll=rerollStart==null?'':', Reroll '+(rerollStart===outcomes?rerollStart+'s':hitRange(rerollStart,outcomes));
 const summary=`<div class="section-head hit-location-head"><h2>Installed components</h2><strong class="hit-roll">Hit: ${esc(roll+(count>1?' (ordered)':'')+reroll)}</strong></div>`;
 let instructions='';
 if(count>1){
   const indexFormula=count===2?`(${sides} × (first die − 1)) + second die`:
     `Starting at 0, for each die multiply the running number by ${sides} and add the die result minus 1. Add 1 at the end.`;
   const lookup=count===2&&sides<=12?`<div class="hit-lookup-scroll"><table class="hit-lookup"><caption>First die = row; second die = column</caption><thead><tr><th scope="col">Die</th>${Array.from({length:sides},(_,i)=>'<th scope="col">'+(i+1)+'</th>').join('')}</tr></thead><tbody>${Array.from({length:sides},(_,i)=>'<tr><th scope="row">'+(i+1)+'</th>'+Array.from({length:sides},(_,j)=>{const number=i*sides+j+1;return '<td'+(rerollStart!=null&&number>=rerollStart?' class="hit-reroll-cell"':'')+'>'+number+'</td>'}).join('')+'</tr>').join('')}</tbody></table></div>`:'';
   instructions=`<details class="hit-roll-help"><summary>How to read ${esc(roll)}</summary><p class="muted small">Roll the dice in order (do not add their faces). ${count===2?'Hit number = ':''}${esc(indexFormula)}. ${rerollStart!=null?'If the result is in the reroll range, reroll all dice.':''}</p>${lookup}</details>`;
 }
 const byId=new Map(entries.map(e=>[e.id,e]));
 return summary+instructions+`<div class="component-grid">${installed.map(item=>itemCard(item,byId.get(item.id))).join('')}</div>`;
}
function overviewDamage(){
 const mounted=mountedComponents(S.items,S.projects),totals=new Map(),seen=new Map();
 const tireComponents=mounted.filter(c=>flatTireProfile(c));
 for(const c of mounted)totals.set(c.name,(totals.get(c.name)??0)+1);
 const rows=mounted.map(c=>{
   const index=(seen.get(c.name)??0)+1;seen.set(c.name,index);
   const item=perItem(c.id),meta=cardPresentation(item,S.projects,S.items,c);
   if(!meta.damageNames.length)return '';
   const host=c.state==='attached'?mounted.find(x=>x.id===c.parent_component_id):null;
   const title=c.name+(flatTireProfile(c)?' · Pair '+(tireComponents.findIndex(x=>x.id===c.id)+1):(totals.get(c.name)>1?' #'+index:''))+(host?' ('+host.name+')':'');
   const check=legDamageNotice(item);
   return `<p><strong>${esc(title)}:</strong> ${esc(meta.damageNames.join(' · '))}${meta.inoperable&&!meta.damageNames.includes('Inoperable')?' <span class="small">(Inoperable)</span>':''}${check?' · '+esc(check):''}</p>`;
 }).filter(Boolean);
 return rows.length?`<section class="hulk-damage value-negative" aria-label="Component damage"><h2>Damage</h2>${rows.join('')}</section>`:'';
}
function physicalAbilityBlock(abilities){
 return `<dl class="hulk-core hulk-abilities" aria-label="Physical ability scores">${physicalAbilityKeys.map(key=>{
   const a=abilities[key],tone=abilityTone(a.modifier);
   return `<div class="hulk-core-stat" title="${esc(labelize(key)+' — '+(a.count?'average of '+a.count+' working component'+(a.count===1?'':'s')+', rounded down':'no working component provides this score'))}"><dt>${esc(key.slice(0,3).toUpperCase())}</dt><dd class="value-${esc(tone)}">${a.score==null?'—':esc(a.score)}${a.score!=null?`<span class="ability-modifier">(${esc(signedBonus(a.modifier))})</span>`:''}</dd></div>`;
 }).join('')}</dl>`;
}
function renderOverview(){
 const o=computeOverview(S.items,S.projects);
 const installed=sortItems(S.items.filter(c=>c.state==='installed'));
 const hasMounted=sub=>installed.some(c=>c.definition?.subcategory===sub&&c.definition?.kind!=='modifier');
 const hasStorageStat=stat=>installed.some(item=>item.definition?.kind==='device'&&item.definition?.category==='power'&&effectiveItem(item).stats[stat]!=null);
 const loaded=o.capacity!==null&&o.load>o.capacity,underpowered=o.weight>o.torque;
 const unassigned=unassignedFunctions(),movementOperators=functionOperatorNames('movement');
 return `<div class="toolbar"><div><h1>Scraphulk Overview</h1></div>${btn('Open salvage card','scan','','secondary')}</div>
 <article class="hulk-statblock">
 <header class="hulk-statblock-header"><div><div class="hulk-name-row"><h2>${esc(S.team.name)}</h2>${canPilot()?'<button class="hulk-name-edit" type="button" data-action="rename-hulk" aria-label="Edit Scraphulk name" title="Edit Scraphulk name">✎</button>':''}</div>${o.missing.length?`<p class="muted value-negative"><strong>${esc(o.missing.join(' • '))}</strong></p>`:''}${unassigned.length?`<p class="muted value-negative unassigned-functions"><strong>Unassigned Functions: ${esc(unassigned.join(' • '))}</strong></p>`:''}</div></header>
 ${hasMounted('engine')?`<dl class="hulk-core">${hulkCore('Armor Class',o.ac??'—',o.ac==null?'neutral':'positive')}${hulkCore('Hit Points',o.hp,'positive')}${hulkCore('Movement Speed',o.speed+' ft.',o.speed?'positive':'negative',o.movementEnergy,o.movementBaseEnergy,'Base Speed + 5 ft. for every full 5 Torque above Total Weight',movementOperators)}${o.hasClimbing?hulkCore('Climbing Speed',o.climbingSpeed+' ft.',o.climbingSpeed?'positive':'negative',o.movementEnergy,o.movementBaseEnergy,(o.climbFactor===1?'Equal to Movement Speed.':'Half Movement Speed, rounded down.')+' Uses the same Movement action.',movementOperators):''}${o.hasBurrowing?hulkCore('Burrowing Speed',o.burrowingSpeed+' ft.',o.burrowingSpeed?'positive':'negative',o.burrowingEnergy,o.burrowingBaseEnergy,'Half Movement Speed, rounded down. Combined Movement and Drill Energy Cost.',movementOperators):''}${o.hasLiftSystems?hulkCore('Vertical Movement',o.verticalSpeed+' ft.',o.verticalSpeed?'positive':'negative',o.verticalSpeed?o.verticalEnergy:null,null,o.hasRotors?'Base Vertical Speed + 5 ft. per full 5 Lift above Total Weight (all working lift sources active).':'Base Vertical Speed + 5 ft. per full 5 Lift above Total Weight; 1 Energy per working balloon component',movementOperators):''}${(o.hasLiftSystems||o.hasPropellers)?hulkCore('Flying Speed',o.flyingSpeed+' ft.',o.flyingSpeed?'positive':'neutral',o.flyingEnergy,null,o.hasPropellers?(o.canFly?'Combined horizontal distance from working propellers. See their actions for activation costs.':'Requires sufficient Lift to fly.'):'Requires horizontal propulsion.',movementOperators):''}</dl>
 <dl class="hulk-specs">
 ${hulkSpec('Chassis Load',o.load+' / '+(o.capacity??'—'),loaded?'negative':'neutral')}
 ${hulkSpec('Total Weight',o.weight,o.weight?'negative':'neutral')}
 ${(!o.hasLiftSystems||o.hasGroundLocomotion)?hulkSpec('Torque',o.torque,underpowered?'negative':'positive',o.tireLoss?'−'+o.tireLoss+' from flat tires':''):''}
 ${o.hasLiftSystems?hulkSpec(o.hasRotors?'Lift (potential)':'Lift',o.lift+' / '+o.maxLift,o.fallRisk?'negative':'positive',o.hasRotors?'Passive '+o.passiveLift+' + powered '+o.poweredLift+' · all working rotors: '+o.rotorEnergy+' Energy/round'+(o.maxLift>o.lift?' · '+(o.maxLift-o.lift)+' lost to damage':''):o.maxLift>o.lift?'−'+(o.maxLift-o.lift)+' from ruptures or damage':''):''}
 ${hulkSpec('Engine Efficiency',o.efficiency,o.efficiency?'positive':'neutral')}
 ${hasStorageStat('energy_capacity')?hulkSpec('Battery',o.battery+' E',o.battery?'positive':'neutral'):''}
 ${hasStorageStat('protected_energy')?hulkSpec('Capacitor',o.capacitor+' E',o.capacitor?'positive':'neutral'):''}
 ${hulkSpec('Operators',o.operators,o.operators?'positive':'neutral')}
 </dl>${physicalAbilityBlock(o.abilities)}`:''}
 ${o.warnings.length?`<div class="warnings"><ul>${o.warnings.map(w=>'<li>'+esc(w)+'</li>').join('')}</ul></div>`:''}
 ${overviewDamage()}
 ${hasMounted('engine')?`${statBlockTraits()}${statBlockActions()}`:''}
 </article>
 ${attachedModifierCards(installed.map(x=>x.id))}
 ${renderHitLocations(installed)}`;
}
function renderInventory(){
 const inShop=S.tab==='workshop',base=S.items.filter(x=>x.state===S.tab),active=inShop?S.items.filter(x=>x.state==='building'):[],catOptions=Object.entries(categoryInfo).map(([k,[l]])=>`<option value="${k}" ${S.filter===k?'selected':''}>${l}</option>`).join('');
 const filtered=sortItems(base.filter(x=>(S.filter==='all'||x.definition?.category===S.filter)&&(!S.search||cName(x).toLowerCase().includes(S.search.toLowerCase())||subcategoryLabel(x.definition??{}).toLowerCase().includes(S.search.toLowerCase()))));
 return `<div class="toolbar"><div><h1>${inShop?'Workshop':'Storage'}</h1><p class="muted">${base.length} component${base.length===1?'':'s'}${inShop?' · Repair, upgrade and install.':''}</p></div><div class="inventory-toolbar-actions">${inShop?btn('Build Component','build-catalogue','',''):''}${btn('Open salvage card','scan','','secondary')}</div></div>${resourceBar()}
 ${active.length?`<section class="active-construction"><div class="section-head"><h2>Under Construction</h2><span class="muted">${active.length} in progress</span></div>${listCards(sortItems(active),'')}</section>`:''}
 <div class="tools"><input id="search" aria-label="Search components" placeholder="Search components" value="${esc(S.search)}"><select id="filter" aria-label="Component category"><option value="all">All categories</option>${catOptions}</select></div><div id="inventory-list">${listCards(filtered,inShop?'Move a component here from Storage to begin work.':'No matching components in Storage.')}</div>`;
}
function renderCrew(){
 const players=S.crew.filter(m=>!isDM(m));
 const toggle=(m,key,label,checked)=>`<label class="crew-toggle"><span>${label}</span><input type="checkbox" role="switch" data-crew-permission="${key}" data-user="${esc(m.user_id)}" aria-label="${esc((m.display_name||'Crew member')+' '+label+' permission')}"${checked?' checked':''}></label>`;
 const rows=S.crew.map(m=>`<article class="crew-row"><div class="crew-person"><strong>${esc(m.display_name||'Unnamed crew member')}${m.user_id===S.userId?' <span class="muted small">(You)</span>':''}</strong><span class="crew-role">${esc(crewRole(m))}</span></div>${isDM(m)?'<span class="muted small crew-all">All permissions</span>':`<div class="crew-permissions">${toggle(m,'pilot','Pilot',m.can_pilot)}${toggle(m,'engineer','Engineer',m.can_engineer)}</div>`}</article>`).join('');
 return `<div class="toolbar"><div><h1>Crew</h1><p class="muted">${players.length} registered player${players.length===1?'':'s'}</p></div>${btn('Refresh','refresh-crew','','secondary')}</div>
 <section class="panel crew-panel"><p class="crew-guide"><strong>Pilot:</strong> Rename the Scraphulk. <strong>Engineer:</strong> Adjust resources and mark damage.</p><div class="crew-list">${rows||'<div class="empty">No registered crew yet.</div>'}</div></section>`;
}
function blueprintStats(b){
 const category=categoryInfo[b.category]?.[0]??labelize(b.category),summary=statSummary({...b,kind:b.kind??'device',stats:b.stats??{}});
 const basic='Weight '+n(b.weight)+' · +'+n(b.hp)+' HP';
 return [category,subcategoryLabel(b)+(b.kind==='modifier'?' · Modifier':''),summary===n(b.weight)+' Wt · '+n(b.hp)+' HP'?basic:summary+' · '+basic].filter(Boolean);
}
function blueprintCosts(b){return `<div class="costs blueprint-costs"><span class="cost-label">Per attempt</span><span>Scrap ${n(b.scrap_cost)}</span><span>Oil ${n(b.oil_cost)}</span><span>Crystals ${n(b.crystal_cost)}</span><span>DC ${n(b.dc)}</span></div>`}
function renderBuildCatalogue(){
 const designs=S.blueprints.filter(b=>b.enabled||b.active_component_id);
 const cards=designs.map(b=>{
   const active=!!b.active_component_id,image=b.image_url?getImage(b.image_url):null,[category,sub,detail]=blueprintStats(b),percent=active?Math.min(100,Math.floor(100*n(b.progress)/Math.max(1,n(b.required_progress)))):0;
   return `<article class="blueprint-card category-${esc(b.category)}${modifierClass(b)}${active?' building':''}"><div class="blueprint-card-head"><span class="blueprint-thumb">${image?`<img src="${esc(image)}" alt="">`:esc(categoryInfo[b.category]?.[1]??'◇')}</span><div><h3>${modifierIcon(b)}${esc(b.name)}</h3><div class="muted small">${esc(category+' · '+sub)}</div><div class="blueprint-stats">${esc(detail)}</div></div></div>
   ${blueprintCosts(b)}<div class="blueprint-progress"><div class="progressbar"><span style="width:${percent}%"></span></div><p class="muted small">${active?n(b.progress):0} / ${n(b.required_progress)} Progress${active&&!b.enabled?' · Finish existing build only':''}</p></div>
   ${active?btn('Continue Construction','open',b.active_component_id,'full'):btn('Start Construction','start-blueprint',b.id,'full')}</article>`;
 }).join('');
 return `<div class="toolbar"><div><h1>Build Component</h1><p class="muted">Construct an available design from raw materials.</p></div>${btn('Back to Workshop','workshop-inventory','','secondary')}</div>${resourceBar()}<div class="blueprint-grid">${cards||'<div class="empty">No blueprints are available.</div>'}</div>`;
}
function blueprintFilterOptions(){
 const categories=Object.entries(categoryInfo).map(([key,[label]])=>[key,label]);
 const known=new Set(categories.map(([key])=>key));
 const extra=[...new Set(S.blueprints.map(b=>b.category))].filter(key=>key&&!known.has(key)).map(key=>[key,labelize(key)]);
 return [['all','All Components (A–Z)'],['weapons','Weapons (A–Z)'],...categories.concat(extra).map(([key,label])=>[key,label+' (A–Z)'])];
}
function filteredBlueprints(){
 const filter=S.blueprintFilter;
 return S.blueprints.filter(b=>filter==='all'||(filter==='weapons'?['melee','ranged'].includes(b.category):b.category===filter))
  .sort((a,b)=>String(a.name).localeCompare(String(b.name),undefined,{sensitivity:'base',numeric:true}));
}
function renderBlueprintManager(){
 const designs=filteredBlueprints();
 const rows=designs.map(b=>`<article class="crew-row blueprint-manager-row${modifierClass(b)}"><div class="crew-person"><strong>${modifierIcon(b)}${esc(b.name)}</strong><span class="muted small">${esc((categoryInfo[b.category]?.[0]??labelize(b.category))+' · '+subcategoryLabel(b)+(b.kind==='modifier'?' · Modifier':''))}</span><span class="crew-role">${b.active_component_id?'In progress · '+n(b.progress)+'/'+n(b.required_progress):b.enabled?'Available':'Locked'}${b.active_component_id&&!b.enabled?' · No new copies':''}</span></div><div class="blueprint-manager-actions">${btn('View','view-blueprint',b.id,'secondary small','aria-label="'+esc('View '+b.name)+'"')}<label class="crew-toggle"><span>Available</span><input type="checkbox" role="switch" data-blueprint-toggle="${esc(b.id)}" aria-label="${esc(b.name+' blueprint availability')}"${b.enabled?' checked':''}></label></div></article>`).join('');
 return `<div class="toolbar"><div><h1>Blueprints</h1></div>${btn('Refresh','refresh-crew','','secondary')}</div><section class="panel crew-panel"><p class="crew-guide">Enable designs the crew can construct. Disabling a design blocks new copies, but does not cancel any work underway.</p><div class="blueprint-filter"><label for="blueprint-filter">Filter & sort</label><select id="blueprint-filter">${blueprintFilterOptions().map(([key,label])=>`<option value="${esc(key)}"${S.blueprintFilter===key?' selected':''}>${esc(label)}</option>`).join('')}</select></div><div class="crew-list">${rows||`<div class="empty">${S.blueprints.length?'No blueprints in this category.':'No blueprints have been defined.'}</div>`}</div></section>`;
}
function renderDM(){
 return `<nav class="dm-switcher" aria-label="DM views"><button type="button" class="btn secondary" data-action="dm-view" data-id="crew" aria-pressed="${S.dmView==='crew'}">Crew Permissions</button><button type="button" class="btn secondary" data-action="dm-view" data-id="blueprints" aria-pressed="${S.dmView==='blueprints'}">Blueprints</button></nav>${S.dmView==='blueprints'?renderBlueprintManager():renderCrew()}`;
}
function syncMemberUI(){
 const crewTab=tabs.querySelector('[data-tab="crew"]');
 if(crewTab)crewTab.hidden=!isDM();
 const stationTab=tabs.querySelector('[data-tab="station"]');if(stationTab)stationTab.hidden=isDM();
 if(S.tab==='station'&&isDM())S.tab='overview';
 if(S.tab==='crew'&&!isDM())S.tab='overview';
 const identity=document.querySelector('#member-identity');
 if(identity){identity.hidden=!S.member;identity.textContent=S.member?((S.member.display_name||'Crew member')+' · '+crewRole(S.member)):'';identity.title=identity.textContent;}
}
function renderPage(){
 if(!S.team)return;
 syncMemberUI();
 // Leave an authorized name editor intact during real-time inventory updates.
 if(S.tab==='overview'&&canPilot()&&app.querySelector('#hulk-name-form'))return;
 const old=document.activeElement?.id==='search'?[document.activeElement.selectionStart,document.activeElement.selectionEnd]:null;
 app.innerHTML=S.tab==='station'?renderStation():S.tab==='overview'?renderOverview():S.tab==='crew'?renderDM():S.tab==='workshop'&&S.buildView?renderBuildCatalogue():renderInventory();tabs.querySelectorAll('button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===S.tab)));
 if(old){const input=document.querySelector('#search');if(input){input.focus();input.setSelectionRange(...old)}}
}
function editHulkName(){
 if(S.busy||S.tab!=='overview'||!S.team||!canPilot())return;
 const row=app.querySelector('.hulk-name-row');
 if(!row||row.querySelector('#hulk-name-form'))return;
 row.innerHTML=`<form class="hulk-name-form" id="hulk-name-form"><input id="hulk-name-input" name="name" type="text" required maxlength="64" inputmode="text" autocapitalize="words" enterkeyhint="done" aria-label="Scraphulk name" value="${esc(S.team.name)}"><button class="btn" type="submit">Save</button><button class="btn secondary" type="button" data-action="cancel-rename">Cancel</button></form>`;
 const input=row.querySelector('input');
 // Focus synchronously inside the tap handler so mobile browsers open the keyboard.
 input.focus();input.select();
}
function cancelHulkName(){
 const form=app.querySelector('#hulk-name-form');
 if(!form||S.busy)return;
 form.remove();renderPage();
}
async function saveHulkName(form){
 if(S.busy||!canPilot())return;
 const input=form.querySelector('input'),name=input.value.trim();
 if(!name||name.length>64){input.setCustomValidity('Enter a name of 1 to 64 characters.');input.reportValidity();return}
 input.setCustomValidity('');
 if(name===S.team.name){cancelHulkName();return}
 const buttons=[...form.querySelectorAll('button')];
 buttons.forEach(b=>b.disabled=true);input.readOnly=true;
 perform(async()=>{
   try{
     const team=requireResult(await S.api.from('teams').update({name}).eq('id',S.member.team_id).select('name').single());
     S.team={...S.team,name:team.name};
     if(form.isConnected)form.remove();
     renderPage();toast('Scraphulk renamed.');
     // Other clients receive the change through the existing teams subscription.
   }finally{
     if(form.isConnected){buttons.forEach(b=>b.disabled=false);input.readOnly=false;}
   }
 });
}
function damageString(s){if(s.damage_dice_count==null||s.damage_die_sides==null)return '—';const b=n(s.damage_bonus);return s.damage_dice_count+'d'+s.damage_die_sides+(b>0?'+'+b:b<0?String(b):'')}
function effectText(e){
 if(/^stats\.balloon_\d+_ruptured$/.test(e.path??'')&&e.op==='set')return (e.value?'Rupture':'Restore')+' Balloon #'+e.path.match(/\d+/)[0];
 if(/^stats\.protection_\d+_spent$/.test(e.path??'')&&e.op==='set')return (e.value?'Spend':'Restore')+' Protective Layer #'+e.path.match(/\d+/)[0];
 if(e.path==='is_functional'&&e.op==='set')return e.value?'Restore Operation':'Disable Operation';
 if(e.path==='stats.mount_attack_disadvantage'&&e.op==='set')return e.value?'Mounted weapon attacks have disadvantage':'Restore normal mounted weapon attacks';
 if(e.path==='stats.grapple_advantage'&&e.op==='set')return e.value?'Advantage on Strength (Athletics) checks to grapple':'Remove advantage on grapple checks';
 if(e.path==='stats.shove_advantage'&&e.op==='set')return e.value?'Advantage on Strength (Athletics) checks to shove':'Remove advantage on shove checks';
 const labels={'stats.mount_attack_bonus':'Mounted Weapon Attack Rolls','stats.mount_melee_damage_bonus':'Mounted Melee Damage Rolls','stats.mount_melee_reach_bonus_ft':'Mounted Melee Reach','stats.grapple_reach_ft':'Grapple Reach','stats.attack_bonus':'Accuracy Bonus','stats.strength':'Strength','stats.dexterity':'Dexterity','stats.constitution':'Constitution','stats.range_ft':'Range','stats.long_range_ft':'Long Range','stats.area_size_ft':'Area Size','stats.save_dc':'Save DC','stats.attacks_per_activation':'Attacks per Activation','stats.damage_bonus':'Damage','stats.damage_die_sides':'Damage Die','stats.damage_dice_count':'Damage dice','stats.extra_damage_dice_count':'Bonus damage dice','stats.extra_damage_die_sides':'Bonus damage die size','stats.extra_damage_bonus':'Bonus damage','stats.flat_tire_dc':'Flat Tire DC','stats.leg_damage_dc':'Leg Damage Check DC','stats.lift':'Lift','stats.base_speed_ft':'Base Speed','stats.propulsion_speed_ft':'Propulsion Speed','stats.ground_leap_ft':'Ground Leap','stats.air_burst_ft':'Aerial Burst','stats.torque':'Torque','stats.weight_capacity':'Weight Capacity','stats.base_ac':'AC','stats.ac_bonus':'AC','stats.energy_capacity':'Battery Capacity','stats.operator_capacity':'Operator Capacity','stats.occupant_size':'Occupant size','stats.protected_energy':'Protected Energy','base_energy_cost':'Energy Cost','weight':'Weight','hp':'HP','special_features':'Feature'};
 const label=labels[e.path]??labelize(String(e.path??'').replace(/^stats\./,''));
 if(e.op==='restore')return 'Restore '+label;
 if(e.op==='remove_key')return 'Remove '+traitInfo({key:e.value}).name;
 if(e.op==='append'&&e.path==='special_features')return 'Add '+traitInfo(e.value).name;
 if(e.op==='step_damage_die')return 'Increase damage die by one step (maximum d12)';
 if(e.op==='add'&&e.path==='weight'&&Number.isFinite(e.minimum))return signedBonus(n(e.value))+' Weight (minimum '+e.minimum+')';
 if(e.op==='add'&&e.path==='stats.attack_bonus')return signedBonus(n(e.value))+' to hit';
 if(e.op==='add'&&['stats.protection_slots','protection_slots'].includes(e.path))return signedBonus(n(e.value))+' Protective Layer'+(Math.abs(n(e.value))===1?'':'s');
 if(e.op==='add')return (n(e.value)>=0?'+':'')+e.value+(e.path?.endsWith('_ft')?' ft.':'')+' '+label+(e.if_positive?' (if working)':'');
 if(e.path==='stats.extra_damage_enabled'&&e.op==='set')return e.value?'Restore bonus damage':'Disable bonus damage';
 if(e.op==='set')return label+': '+labelize(e.value);return label;
}
function salvageStat(label,value,meta,paths=[],tone='neutral'){
 const changes=statChanges(meta,paths);
 const upgrades=changes.upgrade.map(x=>x.name).join(', '),repairs=changes.repair.map(x=>x.name).join(', ');
 return `<div class="stat salvage-stat${upgrades?' upgradeable':''}"><div class="label">${esc(label)}</div><div class="value value-${esc(tone)}">${esc(value??'—')}</div>${upgrades||repairs?`<div class="stat-markers">${upgrades?`<span class="stat-upgrade" title="${esc(upgrades)}">↑ Upgradeable</span>`:''}${repairs?`<span class="stat-repair" title="${esc(repairs)}">Damaged</span>`:''}</div>`:''}</div>`;
}
function traitCard(f,notes=[]){
 const polarity=f.polarity??'neutral';
 const mark=polarity==='positive'?'+':polarity==='negative'?'−':'•';
 return `<div class="trait-card ${esc(polarity)}"><span class="trait-mark" aria-label="${esc(labelize(polarity))} trait">${mark}</span><div class="trait-copy"><div class="trait-name">${esc(f.name)}</div><p>${traitDescriptionHTML(f)}</p>${notes.length?`<div class="trait-note">${notes.map(esc).join(' · ')}</div>`:''}</div></div>`;
}
function renderTraits(c,meta,efficiency=null){
 const current=componentTraits(c,assignedOperatorName,efficiency);
 const pending=meta.upgrades.flatMap(p=>(p.effects??[]).map(e=>({e,p})));
 const removals=pending.filter(({e})=>e.path==='special_features'&&e.op==='remove_key');
 const addable=pending.filter(({e})=>e.path==='special_features'&&e.op==='append'&&e.value&&typeof e.value==='object');
 const active=current.map(f=>traitCard(f,removals.filter(({e})=>e.value===f.key).map(({p})=>'Can be removed: '+p.name)));
 // A modifier applies these effects to its compatible host, not to itself.
 const modifierCopy={
 'reinforced-crossbeams':['Reinforced Crossbeams','Increases the chassis’s Weight Capacity by 3.'],
 'structural-braces':['Structural Braces','Increases the chassis’s Constitution score by 2. The scraphulk’s Constitution is recalculated from its working components.'],
 'hardened-facing':['Hardened Facing','Increases the armor’s AC bonus by 1.'],
 'layered-backing':['Layered Backing','Increases the armor’s HP contribution by 4.'],
 'lightweight-mounting-brackets':['Lightweight Mounting Brackets','Reduces the attached chassis or armor’s Weight by 1, to a minimum of 1.'],
 'reinforced-drive-cables':['Drive Cables','Increases the arm’s Strength score by 2.'],
 'telescoping-joint':['Extended Reach','Increases mounted melee weapon reach by 5 ft. and, if the arm has a gripper, its grapple, shove, and object-manipulation reach by 5 ft.'],
 'precision-gears':['Precision Gears','Grants a +1 bonus to attack rolls made with weapons mounted on the arm.'],
 'pressure-amplifier':['Pressure Amplifier','Grants a +2 bonus to damage rolls made with melee weapons mounted on the arm.'],
 'efficient-gearing':['Efficient Gearing','Reduces the arm’s base Energy Cost by 1 (minimum 1).'],
 'grappling-claw':['Secure Grip','The scraphulk has advantage on Strength (Athletics) checks made to grapple a target with this arm while it is free of weapons and shields.'],
 'retractable-mount':['Retractable Mount','Removes the Exposed trait from the attached arm.'],
 'reinforced-shield-rim':['Reinforced Shield Rim','The shield grants an additional +1 AC when activated, including against ranged attacks.'],
 'reflective-runic-inlay':['Reflective Runic Inlay','When the shield is activated against a ranged spell attack, it grants an additional +1 AC.'],
 'quick-release-mechanism':['Quick Release','Reduces the attached countermeasure’s base Energy Cost by 1 (minimum 1).'],
 'additional-protective-layer':['Additional Protective Layer','The attached device gains one additional expendable protective layer. A spent layer must be repaired before it can be used again or the modifier can be removed.']
 }[c.slug];
 const mods=modifierCopy?[traitCard({name:modifierCopy[0],polarity:'positive',description:modifierCopy[1]})]:c.slug==='expansion-cell'?[traitCard({name:'Capacity Extension',polarity:'positive',description:'Increases each working Battery or Capacitor capacity of the attached device by 3. Does not create a new type of storage or restore a damaged core.'})]:(c.modifier_effects??[]).map(e=>{
   if(e.op==='append'&&e.path==='special_features')return traitCard(traitInfo(e.value));
   const path=String(e.path??'');
   const polarity=changePolarity(e);
   if(e.op==='step_damage_die')return traitCard({name:'Damage Die',description:'Increase damage die by one step (maximum d12): d4 → d6 → d8 → d10 → d12.',polarity});
   if(e.op==='add'&&path==='stats.attack_bonus')return traitCard({name:'Attack Rolls',description:signedBonus(n(e.value))+' to hit.',polarity});
   if(c.category==='ranged'&&c.kind==='modifier'&&e.op==='add'){
     const copy={
       'stats.damage_bonus':['Damage',signedBonus(n(e.value))+' damage per hit.'],
       'stats.range_ft':['Normal Range',signedBonus(n(e.value))+' ft. to normal range. For area weapons, increase the targeting distance instead.'],
       'stats.long_range_ft':['Long Range',signedBonus(n(e.value))+' ft. to long range, if applicable.'],
       'stats.attacks_per_activation':['Rapid Fire',signedBonus(n(e.value))+' separate attack per activation.'],
       'base_energy_cost':['Energy Cost',signedBonus(n(e.value))+' base Energy Cost per activation, before engine efficiency.'],
       'stats.save_dc':['Saving Throw DC',signedBonus(n(e.value))+' to the weapon’s primary saving throw DC.'],
       'stats.area_size_ft':['Area of Effect',signedBonus(n(e.value))+' ft. to the length of the weapon’s cone or line.']
     }[path];
     if(copy)return traitCard({name:copy[0],description:copy[1],polarity});
   }
   const names={'stats.attack_bonus':'Accuracy','stats.damage_bonus':'Damage','stats.damage_die_sides':'Damage Die','stats.flat_tire_dc':'Flat Tire Resistance','stats.leg_damage_dc':'Joint Stability','stats.propulsion_speed_ft':'Propulsion / Powered Lift','stats.ground_leap_ft':'Jump Distance','stats.air_burst_ft':'Horizontal Thrust'};
   const name=e.op==='remove_key'?effectText(e):names[path]??labelize(path.replace(/^stats\./,'').replace(/_ft$/,''))+' Modifier';
   const description=e.op==='remove_key'?'Removes the '+traitInfo({key:e.value}).name+' trait from the attached component.':path==='stats.propulsion_speed_ft'&&c.slug==='variable-pitch-blades'?'Increases horizontal propulsion speed by 5 ft. when rear-mounted, or powered Lift by 5 when top-mounted.':effectText(e)+' when attached to a compatible component.';
   return traitCard({name,description,polarity});
 });
 const additions=addable.filter(({e})=>!current.some(f=>f.key===e.value.key)).map(({e,p})=>traitCard(traitInfo(e.value),['Can be added: '+p.name]));
 return active.length||mods.length||additions.length?`<section class="salvage-traits"><h3>Traits & modifiers</h3><div class="trait-list">${active.join('')}${mods.join('')}${additions.join('')}</div></section>`:'';
}
function flatTireTracker(c,item,previews){
 const tire=flatTireProfile(c);
 if(!tire||previews||item.state!=='installed')return '';
 return `<section class="tire-tracker"><h3>Flat tires</h3>${canEngineer()?'<p class="muted">Check a tire when it goes flat.</p>':''}${tireCheckboxes(c)}</section>`;
}
function projectCard(p,canWork,damageItem=null){
 const repair=p.action_type==='repair',done=['completed','healthy'].includes(p.status),percent=Math.min(100,Math.floor(100*n(p.progress)/Math.max(1,n(p.required_progress))));
 const material=`<span>Scrap ${n(p.scrap_cost)}</span><span>Oil ${n(p.oil_cost)}</span><span>Crystals ${n(p.crystal_cost)}</span><span>DC ${n(p.dc)}</span>`;
 const changes=(p.effects??[]).map(e=>`<span class="effect-${changePolarity(e)}">${esc(effectText(e))}</span>`).join(' · ');
 const outcomes=[['nat1','Nat 1','Full cost · +0 Progress','bad'],['failure','Failure','Half cost · +0 Progress','bad'],['success','Success','Full cost · +1 Progress','good'],['nat20','Nat 20','Full cost · +2 Progress','great']];
 const active=canWork&&!done&&['available','in_progress'].includes(p.status);
 const missing=active?missingWorkMaterials(p,S.team,'success'):[];
 const halfAffordable=active&&missingWorkMaterials(p,S.team,'failure').length===0;
 const controls=active?`<div class="work-results" role="group" aria-label="Construction check result">${outcomes.map(([key,label,hint,style])=>{
   const unavailable=missingWorkMaterials(p,S.team,key).length>0;
   const target=p.flatTireIndex!=null?`data-action="repair-flat-tire" data-id="${esc(p.component_id)}" data-tire-index="${esc(p.flatTireIndex)}"`:`data-action="record-result" data-id="${esc(p.id)}"`;
   return `<button type="button" class="work-result ${style}" ${target} data-outcome="${key}" aria-label="${label}"${unavailable?' disabled':''}><strong>${label}</strong><small>${hint}</small></button>`;
 }).join('')}</div>${missing.length?`<p class="work-shortage" role="status">Not enough ${esc(resourceList(missing))}${halfAffordable?'<small>Failure is still available at half cost.</small>':''}</p>`:''}`:'';
 const damageButton=repair&&done&&damageItem&&isDM()?btn('Damage','damage-repair',p.id,'danger full','data-component="'+esc(damageItem.id)+'" data-existing="'+String(!p.template)+'"'+(p.template&&!p.canInflict?' disabled title="This repair needs a configured damage effect."':'')):'';
 return `<article class="project ${done?'is-complete':repair?'is-damaged':'is-optional'}"><div class="project-head"><h3>${esc(p.name)}</h3><span class="badge ${done?'complete':repair?'damage':''}">${done?(repair?'Ready':'Complete'):repair?'Damaged':p.action_type==='fabricate'?'Construction':labelize(p.action_type)}</span></div><p class="muted small">${changes||esc(p.description)}</p><div class="costs"><span class="cost-label">Per attempt</span>${material}</div>${repair&&done?'':`<div class="progressbar"><span style="width:${percent}%"></span></div><div class="status-line"><span>${Math.min(n(p.progress),n(p.required_progress))} / ${n(p.required_progress)} Progress</span></div>`}${controls}${damageButton?'<div class="repair-dm-action">'+damageButton+'</div>':''}</article>`
}
function salvageReward(yielded){
 return [['Scrap',yielded?.scrap],['Oil',yielded?.oil],['Conduit Crystals',yielded?.conduit_crystals]].filter(([,v])=>n(v)>0).map(([name,v])=>n(v)+' '+name).join(', ');
}
function salvagePanel(item){
 const q=S.salvageQuotes[item.id];
 const outcomes=[['nat1','Nat 1','bad'],['failure','Failure','bad'],['success','Success','good'],['nat20','Nat 20','great']];
 const registeredEngine=q?.registered_engine===true||item.definition?.subcategory==='engine';
 const disabled=registeredEngine||!q?.configured||q.blocked;
 const reason=registeredEngine?'Registered Engines may not be Deconstructed Under Penalty of Disqualification. ~The Golden Cavea':q?.blocked?'Detach all modifiers before salvaging.':!q?.configured?'Salvage values have not been configured.':'';
 return `<article class="project salvage-project"><div class="project-head"><h3>Salvage</h3>${!registeredEngine&&q?.dc?`<span class="badge">DC ${n(q.dc)}</span>`:''}</div>${registeredEngine?'':'<p class="muted small">Permanently dismantles this component. Upgrades yield nothing. All results destroy the component.</p>'}
 ${!registeredEngine&&q?.repairs_needed?`<p class="muted small">Failure penalty: −${n(q.repairs_needed)} Scrap (${n(q.repairs_needed)} outstanding repair${q.repairs_needed===1?'':'s'}).</p>`:''}
 <div class="work-results" role="group" aria-label="Salvage check result">${outcomes.map(([key,label,style])=>`<button type="button" class="work-result ${style}" data-action="salvage-result" data-id="${esc(item.id)}" data-outcome="${key}"${disabled?' disabled':''}><strong>${label}</strong><small>${!registeredEngine&&q?.configured?esc(salvageReward(q.outcomes[key])||'No resources'):'—'}</small></button>`).join('')}</div>${reason?`<p class="work-shortage" role="status">${esc(reason)}</p>`:''}</article>`;
}
function modifierSlotCount(c){return c.kind==='device'?Math.max(0,Math.min(2,Math.floor(n(c.modifier_slots)))):0}
function modifierCompatibilityText(c){
 const rules=c.compatibility??{},categories=(rules.categories??[]).map(x=>categoryInfo[x]?.[0]??labelize(x)),subcategories=(rules.subcategories??[]).map(x=>x==='manipulation'?'Manipulator':labelize(x));
 const base=[...categories,...subcategories].join(' or ')||'Any device',restrict=[...(rules.tags??[]).map(t=>({mechanical_ground_drive:'Mechanical ground drives',mechanical_track:'Mechanical treads',pneumatic_tires:'Tires that can go flat',powered_propeller:'Powered only',cutting_edge_step:'Damage die below d12',ranged_attack_roll:'Uses attack rolls',mechanical_feeder:'Mechanical ammunition feed',recoil_compatible:'Mechanical projectile attack',tension_driven:'Tension-driven',barreled:'Barreled',sprayer:'Projector nozzle',powered_countermeasure:'Powered only',layered_protection:'Buffer Shell, Reinforced Cage or Ablative Plating',hydraulic_drive:'Hydraulic Arm or Colossus Arm',gripper:'Gripping arms',exposed_manipulator:'Exposed arms'})[t]??labelize(t)),...(rules.magical==null?[]:[rules.magical?'Magical only':'Non-magical only'])];
 return [base,...restrict].join(' · ');
}
const utilityModifierSummaries={'reinforced-crossbeams':'+3 Weight Capacity','structural-braces':'+2 chassis Constitution','hardened-facing':'+1 AC','layered-backing':'+4 HP','lightweight-mounting-brackets':'−1 Weight (minimum 1)','reinforced-drive-cables':'+2 arm Strength','telescoping-joint':'+5 ft. melee and grapple reach (where applicable)','precision-gears':'+1 to hit with mounted weapons','reinforced-joints':'Durable','pressure-amplifier':'+2 mounted melee damage','efficient-gearing':'−1 base arm Energy Cost','grappling-claw':'Advantage on grapple checks','quick-release-mount':'Exchange mounted weapon · 0 Energy','retractable-mount':'Removes Exposed','safety-harness':'Advantage to remain seated','responsive-controls':'+2 Piloting (Wisdom) checks','arcane-control-crystal':'Reroll one operator’s Energy die · Once per round'};
function modifierEffectsText(c){if(utilityModifierSummaries[c.slug])return utilityModifierSummaries[c.slug];return c.slug==='reinforced-shield-rim'?'+1 AC when activated':c.slug==='reflective-runic-inlay'?'+1 AC against ranged spell attacks when activated':c.slug==='quick-release-mechanism'?'−1 base Energy Cost':c.slug==='additional-protective-layer'?'+1 protective layer':c.slug==='prototype-barrel'?'+30 ft. normal range · +60 ft. long range (if applicable)':c.slug==='station-coupler'?'1 shared control link':c.slug==='ejector-seat'?'Half-movement exit · 20 ft. landing':c.slug==='expansion-cell'?'+3 to each working storage capacity':c.slug==='auxiliary-flywheel'?'2 Energy on stall · Once per combat':c.slug==='emergency-bypass'?'Preserve 2 Energy on stall · Once per combat':(c.modifier_effects??[]).map(effectText).join(' · ')}
function slotOccupant(hostId,slot){return S.items.find(x=>x.state==='attached'&&x.parent_component_id===hostId&&Number(x.modifier_slot)===slot)}
function canEditModifiers(host){return S.tab==='workshop'&&host?.state==='workshop'}
function canChooseModifier(host){return canEditModifiers(host)&&modifierSlotCount(effectiveItem(host))>0}
function availableModifiers(host){
 if(!canChooseModifier(host))return [];
 const parent=effectiveItem(host),assigned=new Set(S.items.filter(x=>x.state==='attached'&&x.parent_component_id===host.id).map(x=>x.definition_id));
 return S.items.filter(x=>['storage','workshop'].includes(x.state)&&x.is_functional&&(!assigned.has(x.definition_id)||x.definition?.slug==='station-coupler')&&!cardPresentation(x,S.projects,S.items).damaged&&compatibility(effectiveItem(x),parent))
  .sort((a,b)=>cName(a).localeCompare(cName(b),undefined,{sensitivity:'base'}));
}
function renderModifierSlots(item,c,previews){
 const count=modifierSlotCount(c);if(!count)return '';
 const interactive=!previews&&canChooseModifier(item);
 return `<section class="modifier-section"><h3>Modifiers</h3><div class="modifier-slots" style="--slot-count:${count}">${Array.from({length:count},(_,i)=>{
   const slot=i+1,attached=previews?null:slotOccupant(item.id,slot);
   if(attached){const m=effectiveItem(attached),img=m.image_url?getImage(m.image_url):null;
     return `<button type="button" class="modifier-slot filled modifier-card" data-action="open" data-id="${esc(attached.id)}" aria-label="Modifier ${slot}: ${esc(m.name)}"><span class="modifier-slot-label">Modifier ${count>1?slot:''}</span><span class="modifier-slot-art">${img?`<img src="${esc(img)}" alt="">`:'<span aria-hidden="true">⚙</span>'}</span><strong>${modifierIcon(m)}${esc(m.name)}</strong>${modifierEffectsText(m)?`<small>${esc(modifierEffectsText(m))}</small>`:''}</button>`;
   }
   return `<button type="button" class="modifier-slot empty-slot" data-action="choose-modifier" data-id="${esc(item.id)}" data-slot="${slot}" aria-label="Choose modifier for slot ${slot}"${interactive?'':' disabled'}><span class="modifier-slot-label">Modifier ${count>1?slot:''}</span><span class="modifier-slot-art empty-art" aria-hidden="true">+</span><strong>Empty</strong>${interactive?'<small>Choose modifier</small>':''}</button>`;
 }).join('')}</div>${!previews&&!interactive?'<p class="muted small">Modifiers can only be changed in the Workshop.</p>':''}</section>`;
}
function renderModifierPicker(){
 const picker=S.modifierPicker,host=perItem(picker?.hostId);
 if(!host||!canChooseModifier(host)||picker.slot>modifierSlotCount(effectiveItem(host))||slotOccupant(host.id,picker.slot)){
   S.modifierPicker=null;renderDetail();return;
 }
 const candidates=availableModifiers(host);
 dc.innerHTML=`<div class="detail-header"><h2>Choose modifier</h2><button class="close" data-action="close" aria-label="Close">×</button></div><div class="detail-body modifier-picker"><div class="modifier-picker-heading">${btn('← Back','back-to-component',host.id,'secondary small')}<p class="muted">${esc(cName(host))} · Modifier ${picker.slot}</p></div><div class="component-grid">${candidates.map(item=>{
   const m=effectiveItem(item),img=m.image_url?getImage(m.image_url):null,feature=modifierEffectsText(m);
   return `<button type="button" class="component-card category-${esc(m.category)}${modifierClass(m)}" data-action="assign-modifier" data-id="${esc(item.id)}"><span class="thumb">${img?`<img src="${esc(img)}" alt="">`:'⚙'}</span><span><span class="name">${modifierIcon(m)}${esc(m.name)}</span><span class="kind">${item.state==='storage'?'In Storage':'In Workshop'}</span><span class="meta">${esc(feature||'Compatible modifier')} · ${n(m.weight)} Wt · +${n(m.hp)} HP</span></span><span class="arrow" aria-hidden="true">›</span></button>`;
 }).join('')||'<div class="empty">No ready, unassigned compatible modifiers in Storage or Workshop.</div>'}</div></div>`;
 if(!dialog.open)dialog.showModal();
}
function renderQuickRelease(item){
 const profile=quickReleaseProfile(item.id,S.items,S.projects);
 if(!profile)return '';
 const {current,blocked,options}=profile;
 const note='<p class="muted small">Uses the controlling operator’s action. 0 Energy. Station links stay with their components.</p>';
 if(blocked)return '<section class="panel"><h3>Quick Release</h3><p>Cannot exchange weapons while holding a shield.</p>'+note+'</section>';
 if(!options.length)return '<section class="panel"><h3>Quick Release</h3><p>No working chassis-mounted weapon available.</p>'+note+'</section>';
 return `<section class="panel"><h3>Quick Release</h3>${note}<form id="quick-release-form" class="form" data-arm="${esc(item.id)}" data-current="${esc(current?.id??'')}"><label>Chassis-mounted weapon<select name="weapon" required><option value="">Choose a weapon</option>${options.map(w=>`<option value="${esc(w.id)}">${esc(w.name)}</option>`).join('')}</select></label><button type="submit" class="btn">${current?'Exchange weapon':'Fit weapon'}</button></form></section>`;
}
function renderDetail(){
 if(S.modifierPicker&&!S.preview&&S.selected===S.modifierPicker.hostId){renderModifierPicker();return;}
 const item=S.preview?.component??perItem(S.selected);if(!item){dialog.close();return}
 const previews=!!S.preview, blueprint=S.preview?.blueprint===true, projects=previews?S.preview.projects??[]:ownProjects(item.id);
 const temp=previews?{...item,definition:S.preview.definition}:item;
 const c=effective(temp,previews?[temp]:S.items,previews?projects:S.projects);
 const o=computeOverview(S.items,S.projects),s=c.stats,cat=categoryInfo[c.category]??['Component','◇'];const image=c.image_url?getImage(c.image_url):null;
 const meta=cardPresentation(temp,projects,S.items,c);
 if(blueprint){meta.location='Blueprint';meta.condition=S.preview.enabled?'Available':'Locked';meta.damaged=!S.preview.enabled;}
 const title=(meta.upgraded?'Upgraded ':'')+c.name;
 // Fabrication recipes belong only to blueprint previews and active builds, never salvage cards.
 const repairProjects=[...(!blueprint&&['workshop','storage','unclaimed'].includes(item.state)?flatTireRepairProjects(c):[]),...visibleRepairProjects(temp,projects,S.repairDefinitions,isDM(),c)];
 const workProjects=[...repairProjects,...projects.filter(p=>p.action_type!=='repair'&&(p.action_type!=='fabricate'||blueprint||(!previews&&item.state==='building')))];
 const damageItem=isDM()&&!blueprint&&c.kind!=='modifier'&&['storage','workshop','installed','unclaimed'].includes(item.state)?item:null;
 const workHeading=item.state==='building'?'Construction':repairProjects.length&&workProjects.some(p=>p.action_type==='upgrade')?'Repairs & upgrades':repairProjects.length?'Repairs':'Upgrades';
 const isModifier=c.kind==='modifier', stats=[salvageStat('Weight',c.weight,meta,['weight'],valuePolarity('weight',c.weight)),salvageStat('HP',`+${c.hp}`,meta,['hp'],valuePolarity('hp',c.hp))];
 const mountedShieldPower=!previews&&item.state==='installed'&&isShield(c)?shieldPower(c,operationalMountedComponents(mountedComponents(S.items,S.projects)),o.efficiency):null;
 if(isShield(c))stats.push(salvageStat('Energy Cost',mountedShieldPower?String(mountedShieldPower.base??'—')+' ('+String(mountedShieldPower.cost??'—')+')':'Arm',meta,[],mountedShieldPower?'negative':'neutral'));
 const mountedDrillPower=!previews&&item.state==='installed'&&isPoweredMelee(c)?meleeAttackPower(c,operationalMountedComponents(mountedComponents(S.items,S.projects)),o.efficiency):null;
 const mountedWeaponPower=!previews&&item.state==='installed'&&c.kind==='device'&&c.category==='ranged'&&weaponArmId(c)?rangedAttackPower(c,mountedComponents(S.items,S.projects),o.efficiency):null;
 if(c.base_energy_cost!=null||mountedWeaponPower||c.category==='ranged'&&s.action_energy_cost!=null){
   const mounted=!previews&&effectiveState(item)==='installed';
   const base=mountedDrillPower?mountedDrillPower.base:mountedWeaponPower?mountedWeaponPower.base:(c.category==='ranged'?(s.action_energy_cost??c.base_energy_cost):c.base_energy_cost);
   const cost=mounted?`${base??'—'} (${energyCost(base,o.efficiency)??'—'})`:base;
   stats.push(salvageStat(mountedWeaponPower||mountedDrillPower&&weaponArmId(c)?'Energy Cost (Weapon + Arm)':'Energy Cost',cost,meta,['base_energy_cost','stats.action_energy_cost'],valuePolarity('base_energy_cost',base)));
 }
 const tire=flatTireProfile(c);
 const balloon=balloonProfile(c),protection=protectionProfile(c);
 const configOptions=configurationOptions(c),configured=!previews&&item.state==='installed'&&configOptions.length>0,config=mountConfiguration(c);
 if(!previews&&item.state==='installed'&&isArmAttachment(c))stats.push(salvageStat('Mounted On',weaponMountName(c),meta,[],'neutral'));
 if(configured){stats.push(salvageStat('Configuration',config.label,meta,[],'neutral'));if(c.subcategory==='propellers'&&config.value==='top')stats.push(salvageStat('Base Vertical Speed','5 ft.',meta,[],'positive'));}
 const detailMounted=!previews&&effectiveState(item)==='installed'?operationalMountedComponents(mountedComponents(S.items,S.projects)):[];
 const physicalAttack=weaponAbilityProfile(c,detailMounted),detailMount=weaponMountModifiers(c,detailMounted);
 const statLabels={mount_attack_bonus:'Mounted Attack Bonus',mount_melee_damage_bonus:'Mounted Melee Damage Bonus',mount_melee_reach_bonus_ft:'Mounted Melee Reach Bonus',grapple_reach_ft:'Grapple Reach',reaction_ac_bonus:'Reaction AC Bonus',ranged_reaction_ac_bonus:'Ranged Reaction AC Bonus',ranged_spell_reaction_ac_bonus:'Additional AC vs. Ranged Spells',protection_slots:'Protective Layers',absorption_amount:'Damage Reduction',lift:'Lift',vertical_speed_ft:'Base Vertical Speed',propulsion_speed_ft:'Propulsion Speed',ground_leap_ft:'Ground Leap',air_burst_ft:'Horizontal Thrust',balloon_count:'Balloons',weight_capacity:'Capacity',base_ac:'Base AC',torque:'Torque',base_speed_ft:'Base Speed',range_ft:'Range',long_range_ft:'Long Range',area_size_ft:'Area Size',area_shape:'Area Shape',save_dc:'Save DC',save_ability:'Save Ability',attacks_per_activation:'Attacks per Activation',reach_ft:'Reach',attack_bonus:'Attack',efficiency:'Efficiency',energy_capacity:'Battery Capacity',protected_energy:'Protected Energy',operator_capacity:'Operators',occupant_size:'Occupant size',ac_bonus:'AC Bonus',tire_count:'Tires',vulnerability:'Vulnerability',};
 for(const [k,v] of Object.entries(s)){
   // Booleans and arm-specific calculation fields are mechanics, not display
   // stats. Their effects are presented in natural-language traits and actions.
   if(k==='leg_damage_dc'||k==='leg_stability_bonus'||k==='flat_tire_dc'||typeof v==='boolean'||k.startsWith('mount_')||k.startsWith('grapple_')||['shove_advantage','precise_manipulation','heavy_lifting','flexible_manipulation'].includes(k))continue;
   if(k==='mount_configuration'||k==='arm_component_id'||(configured&&c.subcategory==='combustion'&&(config.value==='rear'&&k==='ground_leap_ft'||config.value==='bottom'&&k==='air_burst_ft')))continue;
   if(configured&&c.subcategory==='propellers'&&config.value==='top'&&k==='propulsion_speed_ft'){stats.push(salvageStat('Powered Lift',v,meta,['stats.propulsion_speed_ft'],valuePolarity('stats.propulsion_speed_ft',v)));continue;}
   if(/^balloon_\d+_ruptured$/.test(k)||/^protection_\d+_spent$/.test(k)||['spell_save_advantage','protection_mode','activation_type','reduction_dice_count','reduction_die_sides','mount_attack_disadvantage','grapple_advantage','shove_advantage','precise_manipulation','heavy_lifting','flexible_manipulation'].includes(k)||['damage_dice_count','damage_die_sides','damage_bonus','extra_damage_type','extra_damage_dice_count','extra_damage_die_sides','extra_damage_bonus','extra_damage_enabled','minimum_weight','flat_tires','flat_tire_slots','flat_tire_torque_loss','action_name','action_description','action_energy_cost','save_success'].includes(k)||v==null||typeof v==='object')continue;
   if(physicalAbilityKeys.includes(k)){
     const score=componentAbilityScore(c,k);
     if(score!=null)stats.push(salvageStat(labelize(k),abilityText(score),meta,['stats.'+k],abilityTone(abilityModifier(score))));
     continue;
   }
   if(k==='attack_bonus'&&isWeapon(c)){
     const installed=!previews&&effectiveState(item)==='installed';
     const attack=installed?weaponAttackBonus(c,detailMounted):Number(v);
     const contributions=installed?[physicalAttack.score!=null?signedBonus(physicalAttack.attack)+' '+physicalAttack.ability:null,detailMount.attack?signedBonus(detailMount.attack)+' mount':null].filter(Boolean):[];
     stats.push(salvageStat(installed?'Attack':'Accuracy Bonus',signedBonus(attack)+(contributions.length?' ('+contributions.join(', ')+')':''),meta,['stats.attack_bonus'],abilityTone(attack)));
     continue;
   }
   const mountBonus=k==='reach_ft'?detailMount.reach:0;
   const display=mountBonus?(k.endsWith('_ft')?'':n(v)+mountBonus>=0?'+':'')+(n(v)+mountBonus)+(k.endsWith('_ft')?' ft.':'')+' (+'+mountBonus+' mount)':k==='lift'&&balloon?.loss?balloon.lift+' / '+v:k==='torque'&&tire?.loss?Math.max(0,n(v)-tire.loss)+' / '+v:k.endsWith('_ft')?v+' ft.':(['attack_bonus','ac_bonus','reaction_ac_bonus','ranged_reaction_ac_bonus','ranged_spell_reaction_ac_bonus','vulnerability','leg_stability_bonus','mount_attack_bonus','mount_melee_damage_bonus'].includes(k)&&v>=0?'+'+v:typeof v==='string'?labelize(v):v);
   stats.push(salvageStat(k==='lift'&&balloon?.loss?'Lift (current / base)':k==='torque'&&tire?.loss?'Torque (current / base)':statLabels[k]??labelize(k),display,meta,['stats.'+k],(k==='torque'&&tire?.loss||k==='lift'&&balloon?.loss)?'negative':valuePolarity('stats.'+k,mountBonus?n(v)+mountBonus:v)));
 }
 if(s.reduction_dice_count!=null&&s.reduction_die_sides!=null)stats.push(salvageStat('Damage Reduction',Math.max(0,n(s.reduction_dice_count))+'d'+Math.max(0,n(s.reduction_die_sides)),meta,['stats.reduction_dice_count','stats.reduction_die_sides'],'positive'));
 if(s.damage_dice_count!=null){
   const additions=c.category==='melee'&&!previews&&effectiveState(item)==='installed'?[physicalAttack.score!=null?signedBonus(physicalAttack.damage)+' '+physicalAttack.ability:null,detailMount.damage?signedBonus(detailMount.damage)+' mount':null].filter(Boolean):[];
   const damage=isWeapon(c)?weaponDamageBonus(c,detailMounted):n(s.damage_bonus);
   stats.push(salvageStat('Damage',damageString({...s,damage_bonus:damage})+(additions.length?' ('+additions.join(', ')+')':''),meta,['stats.damage_dice_count','stats.damage_die_sides','stats.damage_bonus'],valuePolarity('stats.damage',s.damage_dice_count)));
 }
 if(s.extra_damage_dice_count!=null){
   const extra=extraDamage(s);
   stats.push(salvageStat((s.extra_damage_type?labelize(s.extra_damage_type)+' ':'Bonus ')+'Damage',extra??'0',meta,['stats.extra_damage_dice_count','stats.extra_damage_die_sides','stats.extra_damage_bonus','stats.extra_damage_enabled'],extra?'positive':s.extra_damage_enabled===false?'negative':'neutral'));
 }
 const host=!previews&&item.state==='attached'?perItem(item.parent_component_id):null;
 const rangedProfile=c.category==='ranged'&&c.kind==='device'?weaponActionProfile(c,!previews&&effectiveState(item)==='installed'?operationalMountedComponents(mountedComponents(S.items,S.projects)):[]):null;
 const rangedBase=mountedWeaponPower?.base??(s.action_energy_cost??c.base_energy_cost);
 const mountedMelee=c.kind==='device'&&c.category==='melee'&&!previews&&effectiveState(item)==='installed'&&c.is_functional!==false&&weaponMountOperational(c,detailMounted);
 const meleeProfile=mountedMelee?weaponActionProfile(c,detailMounted):null;
 const meleeCost=mountedMelee?meleeAttackPower(c,detailMounted,o.efficiency).cost:null;
 let actions='';
 if(blueprint)actions='';
 else if(previews)actions=item.state==='unclaimed'?
  btn('Send to Storage','claim',item.card_token,'','')+
  btn('Take Resources Only','resources-only',item.card_token,'secondary',salvageBundle(item).length?'':'disabled'):
  `<span class="badge complete">Already claimed · ${esc(labelize(item.state))}</span>`;
 else if(item.state==='storage')actions=btn('Send to Workshop','move',item.id,'','data-destination="workshop"');
 else if(item.state==='installed'){
  const mountedWeapon=isManipulator(c)?weaponOnArm(item.id):null;
  const blocked=mountedWeapon?' disabled title="Remove the mounted '+(isShield(mountedWeapon.definition)?'shield':'weapon')+' first."':'';
  actions=btn('Send to Workshop','move',item.id,'secondary','data-destination="workshop"'+blocked)+btn('Send to Storage','move',item.id,'secondary','data-destination="storage"'+blocked);
 }
 else if(item.state==='attached'&&canEditModifiers(host)){
  const parent=effective(host,S.items,S.projects),profile=protectionProfile(parent),blocked=c.slug==='additional-protective-layer'&&profile?.spentSlots.includes(profile.count);
  const lock=blocked?' disabled title="Repair the spent additional protective layer before removal."':'';
  actions=btn('Remove from Component','remove-modifier',item.id,'','data-destination="workshop"'+lock)+btn('Remove to Storage','remove-modifier',item.id,'secondary','data-destination="storage"'+lock)+(blocked?'<p class="work-shortage">Repair the spent additional protective layer before removing this modifier.</p>':'');
 }
 else if(item.state==='workshop'){
  if(!isModifier&&c.subcategory!=='operator_station'){
   if(isArmAttachment(c))actions=renderWeaponInstall(item,c,o);
   else if(configOptions.length)actions=`<form id="configuration-install-form" class="form" data-component="${esc(item.id)}" style="width:100%"><label>Configuration<select name="configuration" required ${c.is_functional===false?'disabled':''}><option value="">Choose mounting configuration</option>${configOptions.map(option=>`<option value="${esc(option.value)}">${esc(option.label+' — '+option.description)}</option>`).join('')}</select></label><button type="submit" class="btn full" ${c.is_functional===false?'disabled':''}>Install on Scraphulk</button></form>`;
   else actions=btn('Install on Scraphulk','move',item.id,'','data-destination="installed"'+(c.is_functional===false?' disabled':''));
 }
  actions+=btn('Return to Storage','move',item.id,'secondary','data-destination="storage"');
 }
 dc.innerHTML=`<div class="salvage-card category-${esc(c.category)}${modifierClass(c)}"><div class="salvage-close-wrap"><button class="close salvage-close" data-action="close" aria-label="Close">×</button></div>
 <div class="salvage-hero${c.kind==='modifier'&&(['ranged','defense'].includes(c.category))&&c.slug!=='prototype-barrel'?' wide-modifier-art':['power','movement','melee','structure'].includes(c.category)&&c.kind==='modifier'?' square-power-art':''}">${image?`<img src="${esc(image)}" alt="${esc(c.name)}">`:`<div class="salvage-art-pending"><span aria-hidden="true">${esc(cat[1])}</span><small>Artwork pending</small></div>`}</div>
 <div class="detail-body salvage-body">
 <header class="salvage-heading">${host?`<div class="modifier-back">${btn('← Back to component','back-to-component',host.id,'secondary small')}<span class="muted small">${esc(cName(host))} · Modifier ${n(item.modifier_slot)}</span></div>`:''}<h2>${modifierIcon(c)}${esc(title)}</h2><div class="salvage-state">${esc(meta.location)} <span class="status-dash">–</span> ${conditionText(meta)}</div><div class="detail-label">${esc(cat[0]+' · '+subcategoryLabel(c)+(isModifier?' · Modifier':''))}</div></header>
 ${item.state==='salvaged'?'<p class="salvage-destroyed">This component has been permanently destroyed and can no longer be used or collected.</p>':`<div class="detail-info salvage-stats">${stats.join('')}</div>
 ${isWeapon(c)&&c.stats.attack_bonus!=null&&(previews||item.state!=='installed')?`<p class="muted small">${esc(c.category==='ranged'?'Add the scraphulk’s Dexterity modifier to the Accuracy Bonus when mounted.':(c.special_features??[]).some(f=>f.key==='finesse')?'Finesse: add the higher of the wielding component’s Strength modifier and the scraphulk’s Dexterity modifier to attack and damage rolls when mounted.':'Add the wielding component’s Strength modifier to attack and damage rolls when mounted.')}</p>`:''}
 ${mountedDrillPower&&weaponArmId(c)?`<p class="muted small">Initial attack uses Drill + Arm Energy Cost before engine efficiency. Continuous Boring uses only the drill.</p>`:''}
 ${mountedWeaponPower?`<p class="muted small">Energy Cost: ${esc(mountedWeaponPower.weaponCost??'—')} weapon (half of ${esc(mountedWeaponPower.weaponBase??'—')}, rounded up) + ${esc(mountedWeaponPower.armBase??'—')} arm; engine efficiency applied once.</p>`:''}
 ${!previews&&item.state==='installed'&&isArmAttachment(c)&&!weaponMountOperational(c,mountedComponents(S.items,S.projects))?'<p class="notice error">Mounted arm is inoperable or unavailable. This '+(isShield(c)?'shield':'weapon')+' cannot be used.</p>':''}
 ${!blueprint&&!meta.building&&meta.inoperable?`<div class="notice error" role="status"><strong>Inoperable.</strong> ${!previews&&effectiveState(item)==='installed'?'Contributes only weight while mounted.':'Complete the required repairs before mounting or attaching this component.'}</div>`:meta.repairs.length?'<div class="notice error" role="status">Limited performance until the required repairs are complete.</div>':''}
 ${!previews&&effectiveState(item)==='installed'&&c.category==='movement'&&c.base_energy_cost!=null?(balloon?'<p class="muted small">Vertical Movement costs 1 Energy per functional balloon component, unaffected by engine efficiency.</p>':c.subcategory==='propellers'?(config.value==='top'?'<p class="muted small">Powered Lift requires activation each round. A top-mounted propeller provides no horizontal thrust.</p>':'<p class="muted small">Rear-mounted propellers provide horizontal movement only while airborne.</p>'):c.subcategory==='combustion'?'<p class="muted small">Combustion provides a separate burst movement action, not regular Movement or Lift.</p>':'<p class="muted small">Movement uses the combined energy cost shown on the Overview.</p>'):''}
 ${!previews&&item.state==='installed'&&legDamageNotice(item)?'<p class="notice error">'+esc(legDamageNotice(item))+'</p>':''}
 ${c.category==='defense'&&typeof s.action_description==='string'&&s.action_description.trim()?`<section class="salvage-traits"><h3>${activationHeading(c)}</h3><article class="hulk-trait"><p><strong>⚡︎ ${esc(isShield(c)?mountedShieldPower?String(mountedShieldPower.base??'—')+' ('+String(mountedShieldPower.cost??'—')+')':'Arm':String(c.base_energy_cost??'—')+(!previews&&item.state==='installed'?' ('+String(energyCost(c.base_energy_cost,o.efficiency)??'—')+')':''))} ${esc(c.name)}.</strong> ${esc(defenseActionText(c))}</p></article></section>`:meleeProfile?`<section class="salvage-traits"><h3>Action</h3><article class="hulk-trait"><p><strong>⚡︎ ${esc(meleeCost??'—')} ${esc(s.action_name??c.name)}.</strong> ${actionProfileHTML(meleeProfile)}</p></article></section>`:rangedProfile?`<section class="salvage-traits"><h3>${activationHeading(c)}</h3><article class="hulk-trait"><p><strong>⚡︎ ${esc(rangedBase??'—')}${!previews&&effectiveState(item)==='installed'?' ('+esc(energyCost(rangedBase,o.efficiency)??'—')+')':''} ${esc(s.action_name??c.name)}.</strong> ${actionProfileHTML(rangedProfile)}</p></article></section>`:typeof s.action_description==='string'&&s.action_description.trim()? `<section class="salvage-traits"><h3>${activationHeading(c)}</h3><article class="hulk-trait"><p><strong>⚡︎ ${esc(s.action_energy_cost??c.base_energy_cost??'—')}${!previews&&effectiveState(item)==='installed'?' ('+esc(energyCost(s.action_energy_cost??c.base_energy_cost,o.efficiency)??'—')+')':''} ${esc(s.action_name??c.name)}.</strong> ${esc(c.subcategory==='combustion'?combustionActionText(c,configured):c.subcategory==='propellers'?propellerActionText(c,configured):isManipulator(c)?manipulatorActionText(c):s.action_description)}</p></article></section>`:''}
 ${isSpellConduit(c)?`<section class="salvage-traits"><h3>Reaction</h3><article class="hulk-trait"><p><strong>⚡︎ ${esc(c.base_energy_cost??'—')}${!previews&&effectiveState(item)==='installed'?' ('+esc(energyCost(c.base_energy_cost,o.efficiency)??'—')+')':''} Channel Spell (Reaction).</strong> ${esc(channelReactionText)}</p></article></section>`:''}
 ${detailMount.disadvantage&&c.stats.attack_bonus!=null?'<p class="notice error">Attack rolls made with this arm have disadvantage.</p>':''}
 ${renderTraits(c,meta,!previews&&item.state==='installed'?o.efficiency:null)}
 ${host&&!canEditModifiers(host)?'<p class="muted small">Modifiers can only be changed in the Workshop.</p>':''}
 ${isModifier?`<div class="modifier-compatibility"><strong>Compatible with:</strong> ${esc(modifierCompatibilityText(c))}${['storage','workshop'].includes(item.state)&&!previews?'<p class="muted small">Attach using an empty Modifier slot on a compatible component.</p>':''}</div>`:''}
 ${previews&&item.state==='unclaimed'?salvageBundleView(item):''}
 ${flatTireTracker(c,item,previews)}
 ${balloon&&!previews&&item.state==='installed'?'<section class="tire-tracker"><h3>Balloon ruptures</h3>'+balloonCheckboxes(c)+'</section>':''}
 ${protection&&!previews&&item.state==='installed'?'<section class="tire-tracker"><h3>Protective layers</h3>'+protectiveCheckboxes(c)+'</section>':''}
 ${!previews&&item.state==='installed'&&isManipulator(c)?`<section class="panel"><h3>Mounted Weapon or Shield</h3>${weaponOnArm(item.id)?`<p>${esc(cName(weaponOnArm(item.id)))}</p>${btn(isShield(weaponOnArm(item.id).definition)?'View shield':'View weapon','open',weaponOnArm(item.id).id,'secondary small')}<p class="muted small">Remove the ${isShield(weaponOnArm(item.id).definition)?'shield':'weapon'} before moving this arm.</p>`:'<p class="muted">Empty</p>'}</section>`:''}
 ${!previews&&item.state==='installed'&&isManipulator(c)?renderQuickRelease(item):''}
 ${renderModifierSlots(item,c,previews)}
 ${!previews&&c.kind==='device'&&c.subcategory==='operator_station'&&['workshop','installed'].includes(item.state)?renderStationControls(item,c):''}
 ${c.description&&!c.description.startsWith('Prototype')?`<p class="muted salvage-description">${esc(c.description)}</p>`:''}
 ${blueprint?`<div><h3>Construction</h3>${workProjects.filter(p=>p.action_type==='fabricate').map(p=>projectCard(p,false)).join('')}</div>${repairProjects.length?`<div><h3>Repairs</h3>${repairProjects.map(p=>projectCard(p,false)).join('')}</div>`:''}${workProjects.some(p=>p.action_type==='upgrade')?`<div><h3>Available upgrades</h3>${workProjects.filter(p=>p.action_type==='upgrade').map(p=>projectCard(p,false)).join('')}</div>`:''}`:workProjects.length?`<div><h3>${workHeading}</h3>${workProjects.map(p=>projectCard(p,!previews&&['workshop','building'].includes(item.state),damageItem)).join('')}</div>`:''}
 ${['workshop','building'].includes(item.state)&&workProjects.some(p=>['available','in_progress'].includes(p.status))?'<p class="footer-note">Roll your construction check at the table, then select its result. Each attempt spends the listed materials (Failure spends half of each, rounded down).</p>':''}
 ${!previews&&item.state==='workshop'?salvagePanel(item):''} `}
 </div>${actions?`<div class="salvage-actions${previews&&item.state==='unclaimed'?' discover-actions':''} actions">${actions}</div>`:''}</div>`;
 if(!dialog.open)dialog.showModal();
}
function openItem(id){S.modifierPicker=null;S.preview=null;S.selected=id;renderDetail();dialog.scrollTop=0}
async function openBlueprint(id){
 if(!isDM()||S.tab!=='crew'||S.dmView!=='blueprints'||!S.blueprints.some(b=>b.id===id))return;
 const preview=await rpc('preview_blueprint',{p_team:S.member.team_id,p_blueprint:id});
 if(!isDM()||S.tab!=='crew'||S.dmView!=='blueprints')return;
 S.modifierPicker=null;S.preview=preview;S.selected=null;renderDetail();dialog.scrollTop=0;
}
function closeTransferredItem(){
 S.card='';clearUrl('card');S.selected=null;S.preview=null;S.modifierPicker=null;
 if(dialog.open)dialog.close();
}
async function openCard(raw,stillOpen=()=>true){
 const code=parseCode(String(raw).trim(),'card');if(!code)throw new Error('Enter a valid card code or scan the printed QR code.');
 const preview=await rpc('preview_card',{p_team:S.member.team_id,p_card:code});
 if(!stillOpen())return;
 // The same physical QR opens the live component once it is claimed.
 if(preview.component?.state!=='unclaimed'&&preview.component?.team_id===S.member.team_id){
   const id=preview.component.id;
   await refresh(false);
   if(!stillOpen())return;
   if(perItem(id)){S.card=code;openItem(id);return}
 }
 S.card=code;S.selected=null;S.preview=preview;S.modifierPicker=null;
 renderDetail();dialog.scrollTop=0
}
let activeScan=null,qrDecoderPromise=null;
function scanStatus(message,retry=false){
 const status=dc.querySelector('#scan-status'),button=dc.querySelector('#scan-retry');
 if(status&&status.textContent!==message)status.textContent=message;
 if(button)button.hidden=!retry;
}
function stopScanCamera(){
 const s=activeScan;activeScan=null;
 if(!s)return;
 clearTimeout(s.timer);
 s.stream?.getTracks().forEach(t=>t.stop());
 s.video.srcObject=null;
 s.video.hidden=true;
}
function scannerError(message){
 stopScanCamera();
 scanStatus(message,true);
}
async function fallbackQrDecoder(){
 // The pinned, MIT-licensed decoder supports mobile browsers without BarcodeDetector.
 // Camera pixels remain in this browser, not on an external service.
 if(!qrDecoderPromise)qrDecoderPromise=import('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/+esm').then(m=>{
   if(typeof m.default!=='function')throw new Error('QR decoder unavailable.');
   return m.default;
 }).catch(err=>{qrDecoderPromise=null;throw err});
 const jsQR=await qrDecoderPromise;
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx)throw new Error('Camera image processing unavailable.');
 return async video=>{
   const scale=Math.min(1,800/Math.max(video.videoWidth,video.videoHeight));
   canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
   canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
   ctx.drawImage(video,0,0,canvas.width,canvas.height);
   const image=ctx.getImageData(0,0,canvas.width,canvas.height);
   const result=jsQR(image.data,image.width,image.height,{inversionAttempts:'attemptBoth'});
   return result?[result.data]:[];
 };
}
async function createScanDecoder(){
 let native=null;
 try{
   if(typeof globalThis.BarcodeDetector==='function'){
     const supported=typeof BarcodeDetector.getSupportedFormats==='function'?await BarcodeDetector.getSupportedFormats():['qr_code'];
     if(supported.includes('qr_code'))native=new BarcodeDetector({formats:['qr_code']});
   }
 }catch{}
 if(!native)return fallbackQrDecoder();
 let fallback=null;
 return async video=>{
   if(native){
     try{return (await native.detect(video)).map(c=>c.rawValue)}
     catch{native=null}
   }
   fallback??=await fallbackQrDecoder();
   return fallback(video);
 };
}
function showScannedCard(raw,form){
 if(S.busy||!dialog.open||!form?.isConnected)return;
 const code=parseCode(String(raw).trim(),'card');
 if(!code){scanStatus('That is not a salvage card. Try another QR code or enter its link.',!activeScan);return}
 stopScanCamera();
 scanStatus('Opening component…');
 const submit=form.querySelector('button');
 if(submit)submit.disabled=true;
 perform(async()=>{
   try{await openCard(code,()=>dialog.open&&form.isConnected)}
   catch(err){
     if(dialog.open&&form.isConnected){
       scanStatus('Could not open that card. Try again or check the code.',true);
       if(submit)submit.disabled=false;
     }
     throw err;
   }
 });
}
async function startScanCamera(){
 const video=dc.querySelector('#scan-video'),form=dc.querySelector('#scan-form');
 if(!dialog.open||!video||!form||S.busy)return;
 stopScanCamera();
 if(!navigator.mediaDevices?.getUserMedia){scannerError('Camera scanning is not available here. Enter the salvage card link below.');return}
 const s={video,stream:null,timer:null};activeScan=s;
 const current=()=>activeScan===s&&dialog.open&&form.isConnected;
 scanStatus('Starting camera…');
 try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
   if(!current()){stream.getTracks().forEach(t=>t.stop());return}
   s.stream=stream;video.srcObject=stream;video.hidden=false;
   await video.play();
   if(!current())return;
   const decode=await createScanDecoder();
   if(!current())return;
   scanStatus('Point your camera at a salvage card QR code.');
   const frame=async()=>{
     if(!current())return;
     try{
       if(video.readyState>=2&&video.videoWidth&&video.videoHeight){
         const values=await decode(video);
         if(!current())return;
         const valid=values.find(value=>parseCode(String(value).trim(),'card'));
         if(valid){showScannedCard(valid,form);if(!current())return}
         else if(values.length)scanStatus('That is not a salvage card. Try another QR code.');
       }
       if(current())s.timer=setTimeout(frame,140);
     }catch(err){if(current())scannerError('QR scanning stopped. Try again or enter the card link below.')}
   };
   void frame();
 }catch(err){
   if(!current())return;
   scannerError(err?.name==='NotAllowedError'?'Camera permission was denied. Allow camera access or enter the card link below.':err?.name==='NotFoundError'?'No camera was found. Enter the card link below.':'Could not start QR scanning. Try again or enter the card link below.');
 }
}
function scanDialog(){
 if(S.busy)return;
 stopScanCamera();
 S.preview=null;S.selected=null;S.modifierPicker=null;
 dc.innerHTML=`<div class="detail-header"><h2>Open salvage card</h2><button class="close" data-action="close" aria-label="Close">×</button></div><div class="detail-body scan-body"><div class="scan-camera"><video id="scan-video" autoplay muted playsinline hidden aria-label="Camera preview"></video><p class="muted" id="scan-status" role="status" aria-live="polite">Starting camera…</p><button type="button" class="btn secondary" id="scan-retry" data-action="scan-retry" hidden>Start camera</button></div><label for="scan-code" class="muted small">Or enter a salvage card link or code:</label><form class="scan-form" id="scan-form"><input id="scan-code" name="card" required placeholder="Card URL or code" aria-label="Card URL or code" autocomplete="off" autocapitalize="none" spellcheck="false"><button type="submit" class="btn">View Component</button></form></div>`;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
 void startScanCamera();
}
async function perform(fn){
 if(S.busy)return;
 S.busy=true;
 try{await fn()}catch(e){toast(niceError(e),true)}finally{S.busy=false}
}
document.addEventListener('click',e=>{
 const tab=e.target.closest('[data-tab]');if(tab){if(tab.dataset.tab==='crew'&&!isDM()||tab.dataset.tab==='station'&&isDM())return;S.tab=tab.dataset.tab;S.buildView=false;S.search='';S.filter='all';renderPage();return}
 const b=e.target.closest('[data-action]');if(!b)return;const {action,id,destination}=b.dataset;
 if(action==='open'){openItem(id);return}if(action==='close'){stopScanCamera();dialog.close();return}if(action==='scan'){scanDialog();return}if(action==='scan-retry'){void startScanCamera();return}
 if(action==='refresh-station-crew'){perform(async()=>{await refresh();if(id&&dialog.open&&S.selected===id)renderDetail();});return;}
 if(action==='station-unlink'){if(S.busy||b.disabled)return;perform(async()=>{await rpc('set_station_link',{p_team:S.member.team_id,p_station:id,p_target:b.dataset.target,p_link:false});await refresh();if(dialog.open&&S.selected===id)renderDetail();toast('Control link removed.');});return;}
 if(action==='choose-modifier'){
   const host=perItem(id),slot=Number(b.dataset.slot);
   if(S.busy||b.disabled||S.preview||!canChooseModifier(host)||!Number.isInteger(slot)||slot<1||slot>modifierSlotCount(effectiveItem(host))||slotOccupant(id,slot))return;
   S.selected=id;S.modifierPicker={hostId:id,slot};renderDetail();dialog.scrollTop=0;return;
 }
 if(action==='back-to-component'){if(!S.busy&&perItem(id))openItem(id);return}
 if(action==='assign-modifier'){
   if(S.busy||b.disabled||!S.modifierPicker)return;
   const {hostId,slot}=S.modifierPicker,host=perItem(hostId);
   if(!availableModifiers(host).some(x=>x.id===id)||slotOccupant(hostId,slot)){perform(()=>refresh());return;}
   b.disabled=true;perform(async()=>{try{
     await rpc('assign_modifier',{p_team:S.member.team_id,p_modifier:id,p_device:hostId,p_slot:slot});
     S.modifierPicker=null;await refresh();if(dialog.open&&S.selected===hostId)renderDetail();toast('Modifier attached.');
   }catch(err){await refresh().catch(()=>{});throw err}finally{if(b.isConnected)b.disabled=false}});return;
 }
 if(action==='remove-modifier'){
   const modifier=perItem(id),hostId=modifier?.parent_component_id;
   if(S.busy||b.disabled||modifier?.state!=='attached'||!canEditModifiers(perItem(hostId))||!['storage','workshop'].includes(destination))return;
   b.disabled=true;perform(async()=>{try{
     await rpc('move_component',{p_team:S.member.team_id,p_component:id,p_destination:destination});
     await refresh(false);
     renderPage();if(dialog.open&&S.selected===id&&perItem(hostId))openItem(hostId);else if(dialog.open&&S.selected===id)renderDetail();
     toast('Modifier returned to '+labelize(destination)+'.');
   }catch(err){await refresh().catch(()=>{});throw err}finally{if(b.isConnected)b.disabled=false}});return;
 }
 if(action==='rename-hulk'){editHulkName();return}if(action==='cancel-rename'){cancelHulkName();return}
 if(action==='refresh-crew'){if(isDM())perform(()=>refresh());return}
 if(action==='view-blueprint'){
   if(!isDM()||S.busy||b.disabled)return;
   b.disabled=true;perform(async()=>{try{await openBlueprint(id)}finally{if(b.isConnected)b.disabled=false}});return;
 }
 if(action==='dm-view'){if(isDM()&&['crew','blueprints'].includes(id)){S.dmView=id;renderPage()}return}
 if(action==='build-catalogue'){if(S.tab==='workshop'){S.buildView=true;renderPage()}return}
 if(action==='workshop-inventory'){S.buildView=false;renderPage();return}
 if(action==='start-blueprint'){
   if(S.busy||b.disabled||S.tab!=='workshop')return;
   b.disabled=true;
   perform(async()=>{
     try{const component=await rpc('start_blueprint',{p_team:S.member.team_id,p_blueprint:id});await refresh();if(perItem(component))openItem(component)}
     catch(err){await refresh().catch(()=>{});throw err}
     finally{if(b.isConnected)b.disabled=false}
   });return;
 }
 if(action==='adjust-resource'){
   if(b.disabled||!S.member||!canEngineer())return;
   const team=S.member.team_id,delta=Number(b.dataset.delta);
   // Queue rapid taps; the database applies each adjustment atomically.
   resourceQueue=resourceQueue.then(async()=>{
     try{await rpc('adjust_resource',{p_team:team,p_resource:id,p_delta:delta});await refresh();}
     catch(err){toast(niceError(err),true)}
   });return;
 }
 if(action==='claim'||action==='resources-only'){
   if(S.busy||b.disabled)return;
   const takeComponent=action==='claim';
   const buttons=[...document.querySelectorAll('[data-action="claim"],[data-action="resources-only"]')].map(x=>[x,x.disabled]);
   buttons.forEach(([x])=>x.disabled=true);
   perform(async()=>{
     try{
       const result=await rpc('collect_salvage',{p_team:S.member.team_id,p_card:id,p_take_component:takeComponent});
       const gain=collectedResourceText(result);
       if(result.claimed){
         closeTransferredItem();
         await refresh();
         toast((takeComponent?'Component added to Storage.':'Component is already in your inventory.')+(gain?' Collected '+gain+'.':''));
       }else{
         await refresh();
         if(dialog.open&&S.preview?.component?.card_token===id){
           S.preview=await rpc('preview_card',{p_team:S.member.team_id,p_card:id});
           renderDetail();
         }
         toast(gain?'Collected '+gain+'. Component left unclaimed.':'No resources remaining on this card.');
       }
     }finally{buttons.forEach(([x,wasDisabled])=>{if(x.isConnected)x.disabled=wasDisabled})}
   });return;
 }
 if(action==='salvage-result'){
   if(S.busy||b.disabled)return;
   const item=perItem(id),outcome=b.dataset.outcome,q=S.salvageQuotes[id];
   if(item?.state!=='workshop'||item.definition?.subcategory==='engine'||q?.registered_engine||!q?.configured||q.blocked||!q.outcomes[outcome])return;
   const yieldText=salvageReward(q.outcomes[outcome])||'no resources';
   const warning=item.definition?.subcategory==='engine'?' This is your registered engine.':'';
   if(!window.confirm('Permanently salvage '+cName(item)+'?'+warning+' Expected recovery: '+yieldText+'. All upgrades will be lost. This cannot be undone.'))return;
   const buttons=[...document.querySelectorAll('[data-action="salvage-result"]')];buttons.forEach(x=>x.disabled=true);
   perform(async()=>{
     try{
       const r=await rpc('salvage_component',{p_team:S.member.team_id,p_component:id,p_outcome:outcome});
       closeTransferredItem();
       toast('Salvaged '+r.name+'. '+(salvageReward(r)?'Recovered '+salvageReward(r)+'.':'No resources recovered.'));
       await refresh();
     }catch(err){await refresh().catch(()=>{});throw err}
     finally{buttons.forEach(x=>{if(x.isConnected)x.disabled=false})}
   });return;
 }
 if(action==='record-result'||action==='repair-flat-tire'){
   if(S.busy||b.disabled)return;
   const outcome=b.dataset.outcome,flatRepair=action==='repair-flat-tire',tireIndex=Number(b.dataset.tireIndex);
   if(flatRepair&&(perItem(id)?.state!=='workshop'||!flatTireRepairProjects(effectiveItem(perItem(id))).some(p=>p.flatTireIndex===tireIndex)))return;
   const buttons=[...document.querySelectorAll('[data-action="record-result"],[data-action="repair-flat-tire"]')].map(x=>[x,x.disabled]);
   buttons.forEach(([x])=>x.disabled=true);
   perform(async()=>{
     try{
       const r=flatRepair?await rpc('repair_flat_tire',{p_team:S.member.team_id,p_component:id,p_tire:tireIndex,p_outcome:outcome}):await rpc('record_work_result',{p_team:S.member.team_id,p_project:id,p_outcome:outcome});
       if(r.built)closeTransferredItem();
       await refresh();if(dialog.open&&!S.preview)renderDetail();
       const spent=[['Scrap',r.scrap_spent],['Oil',r.oil_spent],['Crystals',r.crystals_spent]].filter(([,v])=>v>0).map(([name,v])=>v+' '+name).join(', ');
       toast((r.built?'Construction complete! Component added to Workshop.':r.completed?(flatRepair?'Flat Tire #'+tireIndex+' repaired!':'Project completed!'):`+${r.gained} Progress (${r.progress}/${r.required}).`)+(spent?' Spent '+spent+'.':' No materials spent.'));
     }catch(err){
       await refresh().catch(()=>{});
       throw err;
     }finally{buttons.forEach(([x,wasDisabled])=>{if(x.isConnected)x.disabled=wasDisabled})}
   });return;
 }
 if(action==='damage-repair'){
   if(!isDM()||S.busy||b.disabled||S.preview?.blueprint)return;
   const componentId=b.dataset.component;
   const preview=S.preview?.component, item=preview?.id===componentId?{...preview,definition:S.preview.definition}:perItem(componentId);
   if(!item||item.definition?.kind==='modifier'||!['unclaimed','storage','workshop','installed'].includes(item.state))return;
   const projects=preview?.id===componentId?S.preview.projects??[]:ownProjects(componentId);
   const repair=visibleRepairProjects(item,projects,S.repairDefinitions,true,effective(item,S.items,S.projects)).find(p=>p.id===id&&['healthy','completed'].includes(p.status));
   if(!repair||repair.template&&!repair.canInflict)return;
   const card=item.state==='unclaimed'?item.card_token:null;
   b.disabled=true;
   perform(async()=>{
     try{
       await rpc('damage_repair',{p_team:S.member.team_id,p_component:componentId,p_repair:id,p_existing:!repair.template,p_card:card});
       await refresh();
       if(card&&dialog.open&&S.preview?.component?.id===componentId){
         S.preview=await rpc('preview_card',{p_team:S.member.team_id,p_card:card});
         renderDetail();
       }else if(dialog.open&&!S.preview&&S.selected===componentId)renderDetail();
       const check=legDamageNotice(perItem(componentId));
       toast('Damage recorded: '+repair.name+'.'+(check?' '+check:''));
     }catch(err){await refresh().catch(()=>{});throw err}
     finally{if(b.isConnected)b.disabled=false}
   });return;
 }
 if(action==='move')perform(async()=>{await rpc('move_component',{p_team:S.member.team_id,p_component:id,p_destination:destination});closeTransferredItem();await refresh();toast('Moved to '+(destination==='installed'?'Scraphulk':labelize(destination))+'.')});
});
document.addEventListener('submit',e=>{
 const f=e.target;if(f.id==='join-form'){e.preventDefault();const submit=f.querySelector('button');submit.disabled=true;perform(async()=>{try{await join(f)}catch(x){showJoin(niceError(x));throw x}finally{submit.disabled=false}})}
 else if(f.id==='quick-release-form'){
   e.preventDefault();if(S.busy)return;
   const arm=f.dataset.arm,current=f.dataset.current||null,incoming=String(new FormData(f).get('weapon')??'');
   const profile=quickReleaseProfile(arm,S.items,S.projects);
   if(!profile||(profile.current?.id??null)!==current||!profile.options.some(x=>x.id===incoming)){toast('The arm or weapon has changed. Choose an available weapon.',true);return;}
   perform(async()=>{try{await rpc('quick_release_weapon',{p_team:S.member.team_id,p_arm:arm,p_incoming:incoming,p_expected_weapon:current});await refresh();if(dialog.open&&S.selected===arm)renderDetail();toast('Weapon mounted.');}catch(err){await refresh().catch(()=>{});if(dialog.open&&S.selected===arm)renderDetail();throw err;}});
 }
 else if(f.id==='weapon-install-form'){
   e.preventDefault();if(S.busy)return;const id=f.dataset.component,item=perItem(id),choice=String(new FormData(f).get('mount')??'');
   if(!item||item.state!=='workshop'||!isArmAttachment(item.definition)||effectiveItem(item).is_functional===false||!((choice==='chassis'&&!isShield(item.definition))||availableWeaponArms(S.items,S.projects).some(a=>a.id===choice))){
     toast('Choose an available mounting location.',true);return;
   }
   perform(async()=>{
     try{await rpc('install_weapon',{p_team:S.member.team_id,p_component:id,p_arm:choice==='chassis'?null:choice});closeTransferredItem();await refresh();toast('Installed on Scraphulk.');}
     catch(err){await refresh().catch(()=>{});if(dialog.open&&S.selected===id)renderDetail();throw err;}
   });
 }
 else if(f.id==='configuration-install-form'){
   e.preventDefault();if(S.busy)return;const id=f.dataset.component,item=perItem(id),choice=String(new FormData(f).get('configuration')??'');
   if(!item||item.state!=='workshop'||!configurationOptions(effectiveItem(item)).some(x=>x.value===choice)){toast('Choose a valid mounting configuration.',true);return;}
   perform(async()=>{await rpc('install_configured_component',{p_team:S.member.team_id,p_component:id,p_configuration:choice});closeTransferredItem();await refresh();toast('Installed on Scraphulk.');});
 }
 else if(f.id==='station-operator-form'){
   e.preventDefault();if(S.busy)return;const ids=new FormData(f).getAll('operator').filter(Boolean),id=f.dataset.station,install=f.dataset.install==='true';
   if(!ids.length||new Set(ids).size!==ids.length){toast('Choose a different operator for each occupied seat.',true);return;}
   perform(async()=>{await rpc('set_station_operators',{p_team:S.member.team_id,p_station:id,p_operators:ids,p_install:install});if(install)closeTransferredItem();await refresh();if(!install&&dialog.open&&S.selected===id)renderDetail();toast(install?'Station installed.':'Operator assignment saved.');});
 }
 else if(f.id==='station-link-form'){
   e.preventDefault();if(S.busy)return;const id=f.dataset.station,target=new FormData(f).get('target');if(!target)return;
   perform(async()=>{await rpc('set_station_link',{p_team:S.member.team_id,p_station:id,p_target:target,p_link:true});await refresh();if(dialog.open&&S.selected===id)renderDetail();toast('Action linked.');});
 }
 else if(f.id==='scan-form'){e.preventDefault();showScannedCard(new FormData(f).get('card'),f)}
 else if(f.id==='hulk-name-form'){e.preventDefault();void saveHulkName(f)}

});
document.addEventListener('input',e=>{if(e.target.id==='search'){S.search=e.target.value;renderPage()}if(e.target.id==='hulk-name-input')e.target.setCustomValidity('')});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&e.target.id==='hulk-name-input'){e.preventDefault();cancelHulkName()}});
document.addEventListener('change',e=>{
 if(e.target.id==='filter'){S.filter=e.target.value;renderPage();return}
 if(e.target.id==='blueprint-filter'){if(isDM()&&blueprintFilterOptions().some(([key])=>key===e.target.value)){S.blueprintFilter=e.target.value;renderPage();document.querySelector('#blueprint-filter')?.focus();}return}
 const input=e.target;
 if(input.matches('[data-blueprint-toggle]')){
   const enabled=input.checked;
   if(!isDM()||S.busy){input.checked=!enabled;return}
   const blueprint=input.dataset.blueprintToggle;
   document.querySelectorAll('[data-blueprint-toggle]').forEach(x=>x.disabled=true);
   perform(async()=>{
     try{await rpc('set_blueprint_enabled',{p_team:S.member.team_id,p_blueprint:blueprint,p_enabled:enabled});await refresh();}
     catch(err){input.checked=!enabled;await refresh().catch(()=>{});throw err}
     finally{document.querySelectorAll('[data-blueprint-toggle]').forEach(x=>x.disabled=false)}
   });return;
 }
 if(input.matches('[data-crew-permission]')){
   const enabled=input.checked;
   if(!isDM()||S.busy){input.checked=!enabled;return}
   const user=input.dataset.user,permission=input.dataset.crewPermission;
   document.querySelectorAll('[data-crew-permission]').forEach(x=>x.disabled=true);
   perform(async()=>{
     try{
       await rpc('set_crew_permission',{p_team:S.member.team_id,p_user:user,p_permission:permission,p_enabled:enabled});
       await refresh();
     }catch(err){input.checked=!enabled;await refresh().catch(()=>{});throw err}
     finally{document.querySelectorAll('[data-crew-permission]').forEach(x=>x.disabled=false)}
   });return;
 }
 if(input.matches('[data-protective-damage]')){
   const spent=input.checked;
   if(S.busy||!canEngineer()){input.checked=!spent;return}
   const id=input.dataset.protectiveDamage,index=Number(input.dataset.layerIndex);
   document.querySelectorAll('[data-protective-damage]').forEach(x=>x.disabled=true);
   perform(async()=>{
     try{await rpc('set_protective_damage',{p_team:S.member.team_id,p_component:id,p_layer:index,p_spent:spent});await refresh();if(dialog.open&&S.selected===id)renderDetail();}
     catch(err){input.checked=!spent;throw err}
     finally{document.querySelectorAll('[data-protective-damage]').forEach(x=>x.disabled=!canEngineer())}
   });return;
 }
 if(input.matches('[data-balloon-rupture]')){
   const ruptured=input.checked;
   if(S.busy||!canEngineer()){input.checked=!ruptured;return}
   const id=input.dataset.balloonRupture,index=Number(input.dataset.balloonIndex);
   document.querySelectorAll('[data-balloon-rupture]').forEach(x=>x.disabled=true);
   perform(async()=>{
     try{await rpc('set_balloon_rupture',{p_team:S.member.team_id,p_component:id,p_balloon:index,p_ruptured:ruptured});await refresh();if(dialog.open&&S.selected===id)renderDetail();const o=computeOverview(S.items,S.projects);if(ruptured&&o.fallRisk)toast('Insufficient Lift: if airborne, fall and take 1d6 per 10 ft. + Total Weight ('+o.weight+').'+(o.fallReduction===0.5?' Halve damage.':''),true);}
     catch(err){input.checked=!ruptured;throw err}
     finally{document.querySelectorAll('[data-balloon-rupture]').forEach(x=>x.disabled=!canEngineer())}
   });return;
 }
 if(input.matches('[data-flat-tire]')){
   const flat=input.checked;
   if(S.busy||!canEngineer()){input.checked=!flat;return}
   const id=input.dataset.flatTire,index=Number(input.dataset.tireIndex);
   document.querySelectorAll('[data-flat-tire]').forEach(x=>x.disabled=true);
   perform(async()=>{
     try{await rpc('set_flat_tire',{p_team:S.member.team_id,p_component:id,p_tire:index,p_flat:flat});await refresh();if(dialog.open&&S.selected===id)renderDetail();}
     catch(err){input.checked=!flat;throw err}
     finally{document.querySelectorAll('[data-flat-tire]').forEach(x=>x.disabled=!canEngineer())}
   });
 }
});
dialog.addEventListener('close',()=>{stopScanCamera();S.selected=null;S.preview=null;S.modifierPicker=null;});
window.addEventListener('pagehide',stopScanCamera);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&activeScan){stopScanCamera();scanStatus('Camera paused. Start it again to continue scanning.',true)}});

window.addEventListener('focus',()=>{if(S.member)refresh().catch(e=>toast(niceError(e),true))});
async function start(){
 try{
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm');
  S.api=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
  const session=requireResult(await S.api.auth.getSession()).session;
  if(session&&await getMembership()){
    await enter();
    if(S.invite&&UUID.test(S.invite)){toast('This browser already belongs to a workshop.')}
  }else showJoin();
 }catch(e){showJoin(niceError(e));setStatus('Connection issue');if(!S.api){const form=document.querySelector('#join-form');form.querySelector('button').disabled=true}}
}
start();

