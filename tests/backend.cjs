const fs=require('fs'),vm=require('vm'),crypto=require('crypto'),assert=require('assert');
function makeBackend(){
 const sheets=new Map(),props=new Map(),cache=new Map();
 function sheet(){const rows=[];return {rows,getLastRow:()=>rows.length,getLastColumn:()=>Math.max(1,...rows.map(r=>r.length)),appendRow:r=>rows.push([...r]),setFrozenRows(){},getRange:(r,c,nr=1,nc=1)=>({getValues:()=>Array.from({length:nr},(_,i)=>Array.from({length:nc},(_,j)=>rows[r+i-1]?.[c+j-1]??'')),setValues:vs=>vs.forEach((row,i)=>row.forEach((v,j)=>{(rows[r+i-1] ||= [])[c+j-1]=v;}))})};}
 const ctx=vm.createContext({console,Date,SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>sheets.get(n),insertSheet:n=>{let sh=sheet();sheets.set(n,sh);return sh;}})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{DigestAlgorithm:{SHA_256:'sha256'},computeDigest:(_,s)=>[...crypto.createHash('sha256').update(s).digest()],getUuid:()=>crypto.randomUUID()},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k)})},CacheService:{getScriptCache:()=>({get:k=>cache.get(k),put:(k,v)=>cache.set(k,v),remove:k=>cache.delete(k)})},ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},UrlFetchApp:{fetchAll:rs=>rs.map(()=>({getResponseCode:()=>404,getContentText:()=>''}))}});
 vm.runInContext(fs.readFileSync(__dirname+'/../backend/Code.gs','utf8'),ctx);
 vm.runInContext(fs.readFileSync(__dirname+'/../backend/Events.gs','utf8'),ctx);
 return {ctx,sheets,call:b=>ctx.doPost({postData:{contents:JSON.stringify(b)}})};
}
function seed(b){b.ctx.upsertMany_('user',[
{id:'admin',type:'user',data:{name:'Cohen',role:'admin'},updatedAt:1,deleted:false},
{id:'scout',type:'user',data:{name:'Alex',role:'scout'},updatedAt:1,deleted:false},
{id:'bee',type:'user',org:'17300',data:{name:'Bee',role:'scout'},updatedAt:1,deleted:false}],1);
 b.ctx.upsertMany_('field',[{id:'legacy',type:'field',data:{team:'123',match:'1'},updatedAt:1,deleted:false}],1);
}
if(require.main===module){
 const b=makeBackend();seed(b);const call=b.call;
 const a=call({action:'login',org:'17190',loginId:'admin',password:'1111'});assert(a.ok);
 const s=call({action:'login',org:'17190',loginId:'scout',password:'1111'});assert(s.ok);
 const bee=call({action:'login',org:'17300',loginId:'bee',password:'1111'});assert(bee.ok);
 const req=(u,org,more={})=>({userId:u.user.id,token:u.token,org,...more});
 assert(!call({action:'login',org:'17300',loginId:'scout',password:'1111'}).ok);
 assert.deepEqual(call({action:'directory',org:'17300'}).users.map(u=>u.name),['Bee']);
 assert(call({org:'17190'}).auth===false);
 assert(call(req(s,'17300')).ok===false);
 assert(call(req(a,'17190')).records.some(r=>r.id==='legacy'&&r.org==='17190'));
 assert(!call(req(a,'17300')).records.some(r=>r.id==='legacy'));
 assert(!call(req(bee,'17300')).records.some(r=>r.id==='admin'));
 const rec={id:'new',type:'field',org:'17300',updatedAt:2,data:{team:'123',match:'2'}};
 assert.equal(call(req(s,'17190',{records:[rec]})).rejected.length,1);
 assert.equal(call(req(bee,'17300',{records:[rec]})).rejected.length,0);
 assert.equal(call(req(a,'17190',{records:[{...rec,org:'17190'}]})).rejected.length,1);
 assert.equal(call(req(s,'17190',{records:[{id:'scout',type:'user',org:'17190',data:{name:'Alex',role:'admin'},updatedAt:2}]})).rejected.length,1);
 assert.equal(call(req(a,'17190',{records:[{id:'scout',type:'user',org:'17190',data:{name:'Alex',role:'scout',pin:'1234'},updatedAt:2}]})).rejected.length,1);
 assert(!call(req(s,'17190',{action:'resetpw',targetId:'bee'})).ok);
 assert(!call(req(s,'17190',{action:'setpw',oldPw:'1111',newPw:'abcd'})).ok);
 assert(!call(req(s,'17190',{action:'setpw',oldPw:'1111',newPw:'12345'})).ok);
 const changed=call(req(s,'17190',{action:'setpw',oldPw:'1111',newPw:'0426'}));assert(changed.ok);
 assert.equal(call(req(s,'17190')).auth,false);
 assert(!call({action:'login',org:'17190',loginId:'scout',password:'1111'}).ok);
 const newLogin=call({action:'login',org:'17190',loginId:'scout',password:'0426'});assert(newLogin.ok&&!newLogin.isDefault);
 assert(!JSON.stringify(call(req(a,'17190'))).includes('pin2:'));
 assert(!JSON.stringify(call({action:'directory',org:'17190'})).includes('token'));
 assert(call(req(a,'17190',{action:'resetpw',targetId:'scout',newPw:'9999'})).ok);
 assert.equal(call(req(newLogin,'17190')).auth,false);
 assert(call({action:'login',org:'17190',loginId:'scout',password:'1111'}).isDefault);
 assert(!call({action:'login',org:'17190',loginId:'scout',password:'9999'}).ok);
 // Existing password hashes become the requested default PIN without changing scouting data.
 b.ctx.setStoredHash_('scout','legacy-password-hash');assert(call({action:'login',org:'17190',loginId:'scout',password:'1111'}).ok);
 const dir=call({action:'directory',org:'17190'});assert(dir.users.every(u=>Object.keys(u).sort().join(',')==='id,name,org'));
 // Per-device sessions: two devices can sign in independently, and revocation is scoped.
 const phoneA=call({action:'login',org:'17190',loginId:'scout',password:'1111',deviceId:'phone-a',deviceName:'iPhone'});
 const phoneB=call({action:'login',org:'17190',loginId:'scout',password:'1111',deviceId:'tablet-b',deviceName:'iPad'});
 assert(phoneA.ok&&phoneB.ok&&phoneA.token!==phoneB.token);
 const ownSessions=call(req(phoneA,'17190',{action:'sessions'}));
 assert.equal(ownSessions.sessions.length,2);
 assert(ownSessions.sessions.some(x=>x.deviceName==='iPhone'&&x.current));
 assert(call(req(phoneA,'17190',{action:'ping'})).ok);
 const adminSessions=call(req(a,'17190',{action:'sessions',targetId:'scout'}));
 assert.equal(adminSessions.sessions.length,2);
 assert(call(req(phoneA,'17190',{action:'sessionRevoke',targetId:'scout',deviceId:'tablet-b'})).ok);
 assert.equal(call(req(phoneB,'17190',{action:'ping'})).auth,false);
 assert(call(req(phoneA,'17190',{action:'ping'})).ok);
 const active=call(req(a,'17190',{action:'activity'}));
 assert(active.ok&&active.users.some(x=>x.userId==='scout'&&x.deviceId==='phone-a'));
 assert(call(req(phoneA,'17190',{action:'sessionRevoke',all:true})).ok);
 assert.equal(call(req(phoneA,'17190',{action:'ping'})).auth,false);

 // Custom events are centrally stored per team and only admins can change them.
 const addedEvent=call(req(a,'17190',{action:'eventsManage',mode:'add',event:{code:'USCOXYZ',name:'Test Qualifier',dateStart:'2027-01-20',venue:'School',city:'Granby'}}));
 assert(addedEvent.ok&&addedEvent.events.some(e=>e.code==='USCOXYZ'));
 const scoutCheck=call({action:'login',org:'17190',loginId:'scout',password:'1111',deviceId:'event-check',deviceName:'Browser'});
 assert(call(req(scoutCheck,'17190',{action:'eventsManage',mode:'list'})).events.some(e=>e.code==='USCOXYZ'));
 assert(!call(req(scoutCheck,'17190',{action:'eventsManage',mode:'add',event:{code:'USCOBAD',name:'No'}})).ok);
 assert.equal(call(req(a,'17300',{action:'eventsManage',mode:'list'})).events.length,0);
 assert(call(req(a,'17300',{action:'eventsManage',mode:'add',event:{code:'USCOBEE',name:'Hiveminds event'}})).ok);

 // Account freezing blocks fresh logins and existing sessions, then unfreezing restores access.
 const freezeLogin=call({action:'login',org:'17190',loginId:'scout',password:'1111',deviceId:'freeze-test',deviceName:'Test device'});
 assert(freezeLogin.ok);
 assert(call(req(a,'17190',{action:'accountFreeze',targetId:'scout',frozen:true})).ok);
 assert.equal(call(req(freezeLogin,'17190',{action:'ping'})).auth,false);
 const frozenLogin=call({action:'login',org:'17190',loginId:'scout',password:'1111'});
 assert(!frozenLogin.ok&&frozenLogin.frozen&&frozenLogin.error==='Account frozen. Contact your admin.');
 assert(call(req(a,'17190',{action:'accountStatus'})).users.some(u=>u.userId==='scout'&&u.frozen));
 assert(call(req(a,'17190',{action:'accountFreeze',targetId:'scout',frozen:false})).ok);
 assert(call({action:'login',org:'17190',loginId:'scout',password:'1111'}).ok);

 // Event schedules are centrally stored per team and event.
 const schedule=[{id:'s1',title:'Team check-in',date:'2027-01-16',time:'07:30',endTime:'08:00',location:'Main entrance',notes:'Bring badges'}];
 assert(call(req(a,'17190',{action:'eventsManage',mode:'scheduleSave',code:'USCOXYZ',schedule})).ok);
 const scheduleScout=call({action:'login',org:'17190',loginId:'scout',password:'1111'});assert(scheduleScout.ok);
 const sharedSchedule=call(req(scheduleScout,'17190',{action:'eventsManage',mode:'scheduleList',code:'USCOXYZ'}));
 assert(sharedSchedule.ok&&sharedSchedule.schedule[0].title==='Team check-in');
 assert.equal(call(req(a,'17300',{action:'eventsManage',mode:'scheduleList',code:'USCOXYZ'})).schedule.length,0);
 assert(!call(req(scheduleScout,'17190',{action:'eventsManage',mode:'scheduleSave',code:'USCOXYZ',schedule})).ok);

 // Kiosk authorizations are independent; individual and global revocation work.
 const provisionA=call(req(a,'17190',{action:'kioskProvision',deviceId:'kiosk-a',deviceName:'iPad kiosk'}));
 const provisionB=call(req(a,'17190',{action:'kioskProvision',deviceId:'kiosk-b',deviceName:'Spare kiosk'}));
 assert(provisionA.ok&&provisionB.ok&&provisionA.token!==provisionB.token);
 const kioskList=call(req(a,'17190',{action:'kioskList'}));
 assert(kioskList.devices.some(x=>x.deviceId==='kiosk-a')&&kioskList.devices.some(x=>x.deviceId==='kiosk-b'));
 const kreq=(token,org='17190',records=[])=>({action:'kioskSync',kioskToken:token,org,records,since:0});
 const krec={id:'kiosk-ppr',type:'field',org:'17190',updatedAt:50,data:{team:'123',match:'50'}};
 assert(call(kreq(provisionA.token,'17190',[krec])).ok);
 assert(call(req(a,'17190',{action:'kioskRevoke',deviceId:'kiosk-a'})).ok);
 assert.equal(call(kreq(provisionA.token)).auth,false);
 assert(call(kreq(provisionB.token)).ok);
 assert(call(req(a,'17190',{action:'kioskRevoke',all:true})).ok);
 assert.equal(call(kreq(provisionB.token)).auth,false);
 console.log('Backend checks passed: team isolation, PIN privacy, per-device sessions, live activity, custom events and kiosk revocation.');
}
module.exports={makeBackend,seed};
