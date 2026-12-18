// Auto-calibration UI, saved calibrations, gentle learning during practice and "save the last take".
// Loaded just before app.js; only defines functions, which use app.js globals at run time (cfg, ear, ctx, stream, modal, bind, read, save...).
// The search itself runs in calworker.js (calibrate.js). Audio never leaves the device.

// ---------- saved calibrations ----------
const calList=()=>read('calibrations',[])
const calStore=list=>save('calibrations',list)
// The active calibration, or null ("ללא כיול"). Key fingerprints only fit the sample rate they were made at.
function activeCal(sr=ctx?.sampleRate){
 let c=calList().find(x=>x.id===cfg.calibration)
 if(!c)return null
 return sr&&c.sr!==sr?{...c,profiles:{}}:c
}
const senseK=()=>cfg.threshold*(activeCal()?.knobs?.sense||1)
function deviceName(){
 let u=navigator.userAgent
 return /iPad/.test(u)||/Macintosh/.test(u)&&'ontouchend' in document?'אייפד':/iPhone/.test(u)?'אייפון':/Android/.test(u)?'אנדרואיד':'מחשב'
}
// Rebuild the live detector after the active calibration changed (keeps the measured room).
function refreshEar(){
 if(!ear||!ctx)return
 let old=ear;ear=makeEar(ctx.sampleRate);ear.room=old.room;ear.baseline=old.baseline;ear.setSensitivity(senseK())
}
function useCal(id){
 cfg.calibration=id;let c=calList().find(x=>x.id===id)
 if(c)cfg.tune=Math.abs(1200*Math.log2(c.tune/440))<Math.abs(1200*Math.log2(c.tune/419))?440:419
 save('cfg',cfg);refreshEar();ui()
}

// ---------- recent microphone audio (for "save the last take" and for recording a calibration) ----------
let micChunks=[],micSamples=0,calTake=null,micEnd=0,micLog=[]
function keepAudio(data,end){
 let copy=Float32Array.from(data)
 micChunks.push(copy);micSamples+=copy.length;micEnd=end??clock()
 let cap=(ctx?.sampleRate||48000)*180
 while(micSamples-micChunks[0].length>cap){micSamples-=micChunks[0].length;micChunks.shift()}
 if(calTake)calTake.push(copy)
}
// What the detector heard, kept with the audio so a saved take shows Claude exactly what the site decided.
function logHeard(o){
 for(let a of o.onsets)micLog.push({at:Math.round(a.at),n:a.n,rel:Math.round(a.rel*100)/100,...(a.bass?{bass:1}:{}),...(a.partial?{partial:1}:{}),...(a.late?{late:1}:{})})
 let from=micEnd-190000;while(micLog.length&&micLog[0].at<from)micLog.shift()
}
function joinChunks(chunks){
 let n=chunks.reduce((s,c)=>s+c.length,0),out=new Float32Array(n),i=0
 for(let c of chunks){out.set(c,i);i+=c.length}
 return out
}
function downloadBlob(blob,name){
 let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
// 16-bit WAV; note (optional text) goes in a LIST/INFO comment chunk after the audio, which players ignore.
function wavBlob(pcm,sr,note){
 let text=note?new TextEncoder().encode(note):null,cl=text?text.length+1+(text.length+1)%2:0,extra=text?12+8+cl:0
 let b=new DataView(new ArrayBuffer(44+pcm.length*2+extra)),w=(o,s)=>[...s].forEach((c,i)=>b.setUint8(o+i,c.charCodeAt(0)))
 w(0,'RIFF');b.setUint32(4,36+pcm.length*2+extra,true);w(8,'WAVEfmt ');b.setUint32(16,16,true);b.setUint16(20,1,true);b.setUint16(22,1,true)
 b.setUint32(24,sr,true);b.setUint32(28,sr*2,true);b.setUint16(32,2,true);b.setUint16(34,16,true);w(36,'data');b.setUint32(40,pcm.length*2,true)
 for(let i=0;i<pcm.length;i++)b.setInt16(44+i*2,Math.max(-1,Math.min(1,pcm[i]))*32767,true)
 if(text){let o=44+pcm.length*2;w(o,'LIST');b.setUint32(o+4,4+8+cl,true);w(o+8,'INFO');w(o+12,'ICMT');b.setUint32(o+16,cl,true);text.forEach((c,i)=>b.setUint8(o+20+i,c))}
 return new Blob([b],{type:'audio/wav'})
}
// Everything needed to replay the take as the site heard it: piece, hand, mode, tuning, calibration, the notes the
// run expected with what happened to each, and every onset the detector reported (times in ms from the audio start).
function takeNote(pcm,sr){
 let start=micEnd-pcm.length*1000/sr,c=activeCal(),rel=t=>Math.round(t-start)
 return JSON.stringify({site:'nocturne',piece:piece.id,hand,mode,phase,tune:cfg.tune,offset:cfg.offset,threshold:cfg.threshold,
 calibration:c?{name:c.name,tune:c.tune,knobs:c.knobs,keys:Object.keys(c.profiles||{}).length}:null,perKey:Object.keys(calProfiles||{}).length,
 runStart:runStart?rel(runStart):null,events:(list||[]).map(e=>({t:e.t,n:e.n,h:e.h,hit:!!e.hit,unsure:!!e.unsure,at:e.time!=null?rel(e.time):null})),
 heard:micLog.filter(a=>a.at>=start).map(a=>({...a,at:rel(a.at)}))})
}
function saveLastTake(){
 if(!micSamples){toast('אין עדיין הקלטה. הפעל את המיקרופון ונגן.');return}
 let d=new Date(),stamp=d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()+'_'+d.getHours()+'-'+String(d.getMinutes()).padStart(2,'0')
 let pcm=joinChunks(micChunks),sr=ctx.sampleRate,note='';try{note=takeNote(pcm,sr)}catch(e){note=JSON.stringify({error:String(e)})}
 downloadBlob(wavBlob(pcm,sr,note),'nocturne-'+stamp+'.wav')
 toast('ההקלטה נשמרה במכשיר')
}

// ---------- the calibration manager ----------
function openCalibrations(){
 stopForMenu()
 let list=calList(),cur=cfg.calibration
 let row=(id,name,info)=>`<div class="field"><label style="display:flex;gap:9px;align-items:center;flex:1"><input type="radio" name="calsel" value="${id}" ${(cur||'')===id?'checked':''}><span>${name}${info?`<br><small>${info}</small>`:''}</span></label>${id?`<span class="row"><button class="border" data-ren="${id}">שינוי שם</button><button class="border" data-del="${id}">מחיקה</button></span>`:''}</div>`
 modal('כיול אוטומטי',`<p>האתר מכוון את הזיהוי לפסנתר, למכשיר ולחדר שלך מתוך קטע שאתה מכיר. אפשר לשמור כמה כיולים ולבחור ביניהם.</p><p>הכיול בודק את עצמו גם כאילו האייפד מונח קרוב או רחוק יותר, כך שהזזה קטנה לא מקלקלת אותו. אם הזיהוי נשמע פתאום גרוע אחרי שהעברת את האייפד למקום אחר, כדאי לכייל שוב שם.</p>
 ${row('','ללא כיול','הזיהוי הרגיל')}
 ${list.map(c=>row(c.id,esc(c.name),'אחרי הכיול: '+c.result.after.matched+' מתוך '+c.result.after.total+(c.result.after.extra?' · '+c.result.after.extra+' עודפים':'')+' · <bdi>A4 = '+c.tune+' Hz</bdi>')).join('')}
 <button class="primary wide" id="calNew">כיול חדש</button>
 <label class="field">שיפור הדרגתי בזמן תרגול<input type="checkbox" id="calLive" ${cfg.calLive!==false?'checked':''}></label>
 <p class="small">משפר בזהירות את הכיול הפעיל מתווים שזוהו בבירור ותאמו לתווים הכתובים.</p>
 <button class="wide border" id="calSaveTake">שמירת הקלטת הנגינה האחרונה</button>
 <p class="small">שומר במכשיר קובץ WAV של עד 3 הדקות האחרונות מהמיקרופון, כדי לשלוח אותו אם משהו לא מזוהה נכון.</p>
 <div class="row"><button class="border" id="calExport">ייצוא לקובץ</button><button class="border" id="calImport">ייבוא מקובץ</button></div>
 <input type="file" hidden id="calFile" accept=".json,application/json">`)
 all('[name=calsel]').forEach(r=>r.onchange=()=>{useCal(r.value||null);toast(r.value?'הכיול הופעל':'חזרה לזיהוי הרגיל')})
 all('[data-ren]').forEach(b=>b.onclick=()=>{let l=calList(),c=l.find(x=>x.id===b.dataset.ren),name=prompt('שם הכיול',c.name);if(name&&name.trim()){c.name=name.trim().slice(0,40);calStore(l);openCalibrations()}})
 all('[data-del]').forEach(b=>b.onclick=()=>{let l=calList(),c=l.find(x=>x.id===b.dataset.del);if(!confirm('למחוק את הכיול "'+c.name+'"?'))return;calStore(l.filter(x=>x!==c));if(cfg.calibration===c.id)useCal(null);openCalibrations()})
 $('calLive').onchange=e=>{cfg.calLive=e.target.checked;save('cfg',cfg)}
 bind('calNew',()=>calSetup(['m1-17']))
 bind('calSaveTake',saveLastTake)
 bind('calExport',()=>{let l=calList();if(!l.length){toast('אין כיולים לייצוא');return}downloadBlob(new Blob([JSON.stringify({nocturne:'calibrations',version:1,list:l})],{type:'application/json'}),'nocturne-calibrations.json')})
 bind('calImport',()=>$('calFile').click())
 $('calFile').onchange=async e=>{
 try{
 let data=JSON.parse(await e.target.files[0].text()),incoming=(data.list||[]).filter(c=>c&&c.knobs&&+c.tune>300&&+c.tune<500&&c.result)
 if(!incoming.length)throw Error()
 let l=calList()
 for(let c of incoming){if(l.some(x=>x.id===c.id))c={...c,id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)};l.push(c)}
 calStore(l);toast('יובאו '+incoming.length+' כיולים');openCalibrations()
 }catch{toast('הקובץ אינו קובץ כיולים תקין')}
 }
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])

// Score groups of the chosen pieces, in playing order: [{n:[midi...],bar:'name · bar k'}].
function calGroups(ids){
 let groups=[]
 for(let id of ids){
 let def=pieceDefs().find(d=>d.id===id);if(!def)continue
 let p=buildPiece(def),byT=new Map()
 for(let e of p.events(0,p.measures.length-1,'both','learn')){
 if(!e.n||e.n<MIC_RANGE[0]||e.n>MIC_RANGE[1])continue
 if(!byT.has(e.t))byT.set(e.t,{t:e.t,n:[],bar:(def.number?'תרגיל '+def.number:def.he||def.title)+' · תיבה '+p.measureOf(e.t)})
 let g=byT.get(e.t);if(!g.n.includes(e.n))g.n.push(e.n)
 }
 groups.push(...[...byT.values()].sort((a,b)=>a.t-b.t).map(({n,bar})=>({n,bar})))
 }
 return groups
}
function coverage(groups){
 let keys=new Set(groups.flatMap(g=>g.n)),cells=''
 for(let n=36;n<=84;n++){
 let black=[1,3,6,8,10].includes(n%12)
 cells+=`<i title="${note(n)}" style="display:inline-block;width:2%;height:${black?14:22}px;vertical-align:top;margin:0 .02%;border-radius:2px;background:${keys.has(n)?'#b7a6ff':black?'#4a4b5c':'#d9d9e3'}"></i>`
 }
 let sorted=[...keys].sort((a,b)=>a-b)
 return `<div dir="ltr" style="margin:10px 0 4px;white-space:nowrap">${cells}</div><p class="small">${keys.size?'מכוסים '+keys.size+' קלידים, מ־<bdi>'+note(sorted[0])+'</bdi> עד <bdi>'+note(sorted.at(-1))+'</bdi>. שאר הקלידים נשארים עם הזיהוי הרגיל.':'לא נבחר קטע.'}</p>`
}
function calSetup(ids){
 let defs=pieceDefs(),groups=calGroups(ids)
 let name=id=>{let d=defs.find(x=>x.id===id);return d?(d.number?d.number+'. ':'')+(d.he||d.title):id}
 modal('כיול חדש',`<p>בחר קטע אחד עד שלושה שאתה יודע לנגן היטב. תנגן אותם ברצף, בקצב שלך, בלי מטרונום. טעות קטנה לא תקלקל את הכיול.</p>
 ${ids.map(id=>`<div class="field"><span>${esc(name(id))}</span>${ids.length>1?`<button class="border" data-rm="${id}">הסרה</button>`:''}</div>`).join('')}
 ${ids.length<3?`<label class="field">הוספת קטע<select id="calAdd" style="max-width:240px"><option value="">בחר…</option>${defs.filter(d=>!ids.includes(d.id)).map(d=>`<option value="${d.id}">${esc(name(d.id))}</option>`).join('')}</select></label>`:''}
 ${coverage(groups)}
 <button class="primary wide" id="calGo" ${groups.length?'':'disabled'}>${stream?'התחלה':'הפעלת המיקרופון והתחלה'}</button>
 <button hidden id="plugMic"></button><div id="micInfo" class="small"></div>
 <button class="wide" id="calBack">חזרה</button>`)
 all('[data-rm]').forEach(b=>b.onclick=()=>calSetup(ids.filter(x=>x!==b.dataset.rm)))
 if($('calAdd'))$('calAdd').onchange=e=>{if(e.target.value)calSetup([...ids,e.target.value])}
 bind('calBack',openCalibrations)
 bind('calGo',async()=>{
 if(!stream){await connectMic();if(!stream)return}
 calRecord(ids,groups)
 })
}
function calRecord(ids,groups){
 let names=ids.map(id=>{let d=pieceDefs().find(x=>x.id===id);return d?(d.number?'תרגיל '+d.number:d.he||d.title):id}).join(', ')
 modal('כיול: הקלטה',`<p id="calStep">שקט לרגע, מודד את רעש החדר…</p><div class="meter"><i id="meter"></i></div>
 <p class="small">נגן: ${esc(names)}. בסיום לחץ על "סיימתי".</p>
 <button class="primary wide" id="calDone" disabled>סיימתי</button><button class="wide" id="calStop">ביטול</button>`)
 calTake=[]
 let started=performance.now()
 let timer=setInterval(()=>{if(!$('calStep')){clearInterval(timer);calTake=null;return}if(performance.now()-started>1600){txt('calStep','עכשיו נגן.');$('calDone').disabled=false;clearInterval(timer)}},100)
 bind('calStop',()=>{calTake=null;clearInterval(timer);openCalibrations()})
 bind('calDone',()=>{
 let pcm=joinChunks(calTake||[]);calTake=null
 if(pcm.length<ctx.sampleRate*4){toast('ההקלטה קצרה מדי');calSetup(ids);return}
 calRun(ids,groups,pcm,ctx.sampleRate)
 })
}
function calRun(ids,groups,pcm,sr){
 modal('כיול: מחשב',`<p>האתר מנסה הגדרות שונות על ההקלטה ובוחר את המדויקת ביותר. זה לוקח עד כדקה וחצי.</p><div class="meter"><i id="calBar" style="width:1%"></i></div><button class="wide" id="calStop">ביטול</button>`)
 let cur=activeCal(sr),worker=new Worker('calworker.js?v=1')
 let base=cur?{tune:cur.tune,knobs:cur.knobs,profiles:cur.profiles}:{tune:cfg.tune,knobs:{},profiles:read(profileKey(sr),{})}
 bind('calStop',()=>{worker.terminate();openCalibrations()})
 worker.onmessage=e=>{
 if(e.data.progress!=null&&$('calBar'))$('calBar').style.width=Math.round(e.data.progress*100)+'%'
 if(e.data.error){worker.terminate();modal('כיול',`<p>החישוב נכשל: ${esc(e.data.error)}</p><button class="wide" id="calBack">חזרה</button>`);bind('calBack',openCalibrations)}
 if(e.data.done){worker.terminate();calResult(ids,groups,pcm,sr,e.data.done)}
 }
 worker.postMessage({pcm,sr,groups:groups.map(g=>({n:g.n,bar:g.bar})),roomMs:1500,base})
}
function calResult(ids,groups,pcm,sr,r){
 let line=s=>s.matched+' מתוך '+s.total+(s.extra?', '+s.extra+' עודפים':', בלי עודפים')
 let weak=r.after.matched<r.after.total*.9,canSave=r.score>=r.beforeScore
 modal('תוצאת הכיול',`<p>לפני: ${line(r.before)}<br>אחרי: <b>${line(r.after)}</b></p>
 <p class="small">גובה הפסנתר שנמדד: <bdi>A4 = ${r.settings.tune} Hz</bdi>.</p>
 ${weak?`<p>יותר מעשירית מהתווים לא התאימו. כנראה הייתה טעות בנגינה, או שהזיהוי עדיין חלש ב: ${esc(r.problems.slice(0,6).join(' · '))}. כדאי לנגן שוב.</p>`:''}
 ${canSave?`<label class="field">שם<input id="calName" dir="rtl" style="max-width:220px;padding:7px 12px;border-radius:8px;background:#151620;border:1px solid #494a56" value="${esc(deviceName()+' · '+new Date().getDate()+'.'+(new Date().getMonth()+1))}"></label>`:'<p>הכיול לא שיפר את הזיהוי לעומת ההגדרה הנוכחית, ולכן לא יישמר.</p>'}
 ${weak?'<button class="primary wide" id="calAgain">נגן שוב</button>':''}
 ${canSave?`<button class="${weak?'border':'primary'} wide" id="calKeep">${weak?'שמור בכל זאת':'שמור'}</button>`:''}
 ${!weak&&!canSave?'<button class="wide border" id="calAgain">נגן שוב</button>':''}
 <button class="wide" id="calBack">ביטול</button>`)
 if($('calAgain'))bind('calAgain',()=>calRecord(ids,groups))
 bind('calBack',openCalibrations)
 if($('calKeep'))bind('calKeep',()=>{
 let l=calList(),c={id:'c'+Date.now().toString(36),name:($('calName').value||deviceName()).trim().slice(0,40),created:Date.now(),sr,
 tune:r.settings.tune,knobs:r.settings.knobs,profiles:r.settings.profiles,pieces:ids,result:{before:r.before,after:r.after}}
 l.push(c)
 if(!calStore(l)){toast('אין מקום לשמור את הכיול בדפדפן');return}
 useCal(c.id);toast('הכיול נשמר והופעל');openCalibrations()
 })
}

// ---------- gentle learning during practice ----------
// Recent spectra, and expected notes that were heard clearly and alone, waiting for their sustain.
let recentFrames=[],learnWait=[],learnSum={},recentOnsets=[]
function liveFrame(o){
 if(!activeCal()||cfg.calLive===false)return
 recentFrames.push({at:o.at,raw:o.raw});while(recentFrames.length&&recentFrames[0].at<o.at-900)recentFrames.shift()
 for(let a of o.onsets)recentOnsets.push({n:a.n,at:a.at})
 recentOnsets=recentOnsets.filter(a=>a.at>o.at-1500)
 for(let w of learnWait){
 if(o.at<w.at+470)continue
 w.done=true
 if(recentOnsets.some(a=>a.n!==w.n&&Math.abs(a.at-w.at)<250))continue
 let rows=recentFrames.filter(f=>f.at>=w.at+160&&f.at<=w.at+460)
 if(rows.length<3)continue
 let s=learnSum[w.n]??={v:new Float32Array(NB),k:0}
 for(let f of rows){let v=norm(features(f.raw,ear.hz));for(let i=0;i<NB;i++)s.v[i]+=v[i]}
 s.k++
 }
 learnWait=learnWait.filter(w=>!w.done)
}
// Called by press() for a mic note that matched the score.
function liveHit(e,at,rel){
 if(!activeCal()||cfg.calLive===false||rel<.6)return
 if(list.filter(x=>x.t===e.t).length!==1)return
 learnWait.push({n:e.n,at})
}
// At the end of a session: blend 10% of what was learned into keys that already have a fingerprint.
function liveCommit(){
 let keys=Object.keys(learnSum);learnWait=[];recentFrames=[];recentOnsets=[]
 if(!keys.length)return
 let l=calList(),c=l.find(x=>x.id===cfg.calibration),sum=learnSum;learnSum={}
 if(!c||!ctx||c.sr!==ctx.sampleRate)return
 let changed=0
 for(let n of keys){
 let old=c.profiles?.[n];if(!old||old.length!==NB)continue
 let a=norm(Float32Array.from(old)),b=norm(sum[n].v),mix=new Float32Array(NB)
 for(let i=0;i<NB;i++)mix[i]=.9*a[i]+.1*b[i]
 c.profiles[n]=Array.from(norm(mix),x=>Math.round(x*1000));changed++
 }
 if(changed&&calStore(l))refreshEar()
}
