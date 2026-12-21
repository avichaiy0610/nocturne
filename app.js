'use strict'
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],html=(i,s)=>$(i).innerHTML=s,txt=(i,s)=>$(i).textContent=s,bind=(i,f)=>$(i).onclick=f
const paths={
 piano:'M2 5h20v14H2z M7 5v14M12 5v14M17 5v14M6 5v8h2V5m3 0v8h2V5m3 0v8h2V5',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 chart:'M3 20h18M5 16v-5m6 5V5m6 11V8',
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-4 0h8',
 settings:'M9 4l1-2h4l1 2 2 1 2-.2 2 3-1 2v4l1 2-2 3-2-.3-2 1-1 2h-4l-1-2-2-1-2 .3-2-3 1-2v-4L3 8l2-3 2 .2z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 bulb:'M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9zM10 21h4M12 18v-7m-2-2 2 2 2-2',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M11 12h2',
 beat:'M2 12h5L10 4l4 16 3-8h5',
 reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',back:'M19 5v14L9 12zM5 5v14',play:'M6 4v16l13-8z',stop:'M5 5h14v14H5z',
 phones:'M3 15v-3A9 9 0 0 1 21 12v3M3 13h4v7H5q-2 0-2-2zm18 0h-4v7h2q2 0 2-2z',
 minus:'M5 12h14',plus:'M5 12h14M12 5v14',metro:'M4 21 9 3h5l5 18zM8 17h8M12 16l8-12M17 6l4 2',
 loop:'M3 11V9q0-4 4-4h12l-3-3m3 3-3 3M21 13v2q0 4-4 4H5l3 3m-3-3 3-3',
 names:'M3 17l5-11 5 11M5 13h6M16 10q5-2 5 2v5m0-4q-7 0-5 4 2 1 5-1',
 roll:'M3 5h18v14H3zM6 9h5M9 13h7M13 16h5',fall:'M6 3v7M12 3v11M18 3v5M3 18h18M3 21h18',
 expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 keyboard:'M2 5h20v14H2zM5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M8 15h8',
 volume:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 9q0-3 3-3 3 0 3 3c0 2-3 2-3 5m0 3h.1',x:'M6 6l12 12M18 6 6 18'}
function ico(k){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(['play','stop'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
all('[data-ico]').forEach(b=>{b.insertAdjacentHTML('afterbegin',ico(b.dataset.ico));if(b.title)b.setAttribute('aria-label',b.title)})
function read(k,d){try{return JSON.parse(localStorage.getItem('noc3-'+k))??d}catch{return d}}
function save(k,v){try{localStorage.setItem('noc3-'+k,JSON.stringify(v));return true}catch{return false}}
const cfg={tune:419,bpm:40,metro:true,vol:.65,labels:true,map:false,offset:0,headphones:false,threshold:1,roll:false,fall:false,piece:'moonlight-4',tempos:{},...read('cfg',{})}
const profileKey=sr=>'profiles'+sr+'-'+cfg.tune
// With an active auto-calibration (autocal.js) its tuning, knobs and key fingerprints drive the detector.
function makeEar(sr){let c=activeCal(sr);return c?new Ear(sr,c.profiles,c.tune,{knobs:c.knobs,strike:true}):new Ear(sr,read(profileKey(sr),{}),cfg.tune)}
function setTuning(hz){
 if(![419,440].includes(hz))return
 cfg.tune=hz;save('cfg',cfg)
 if(ear){
 let old=ear
 calProfiles=read(profileKey(ctx.sampleRate),{})
 ear=makeEar(ctx.sampleRate);ear.room=old.room;ear.baseline=old.baseline;ear.setSensitivity(senseK())
 }
 ui()
}
function tuningField(id){
 return '<label class="field">גובה הצליל<select id="'+id+'"><option value="419" '+(cfg.tune===419?'selected':'')+'>הפסנתר שלי · 419 Hz</option><option value="440" '+(cfg.tune===440?'selected':'')+'>רגיל · 440 Hz</option></select></label>'
}
let home=null,mode='learn',hand='both',first=0,last=3,loop=false,phase='idle',pos=0,source='mic',list=[],extra=[],heard=[],unclear=[],runStart=0,unit,frame,scheduled,ear,stream,rec,src,silent,sampling=false,calib=null,calProfiles={},noise=.0004,noiseRead=[],noiseUntil=0,session=0,trackActive=false,muted=false
let ctx,out,acSession=0,loading={},voices=new Map(),held=new Map(),keys={},sheetFrom=-1,coordinates={},lastHint=0,toastId,finished=null,link=null,inputMidi=null
const legacyMap={30:'Z',42:'A',32:'X',44:'S',33:'C',45:'D',35:'V',47:'F',37:'B',49:'G',54:'Y',56:'U',57:'I',59:'O',60:'P',61:'J',62:'K',63:'L',64:'M',66:'N'}
let stripBar=-1,map=legacyMap,piece=legacyPiece(),board=null,boardKey='',gu=0,otherHand=[],accomp=[]
const keyCode=c=>/\d/.test(c)?'Digit'+c:'Key'+c
const pieceDefs=()=>typeof LIBRARY==='undefined'?[]:LIBRARY.flatMap(c=>c.pieces.map(p=>({...p,collection:c.id})))
const tempoLimits=()=>piece.legacy?[25,84]:[20,220]
// startAt: a tick inside the range to start from (a tapped note, or where the demo was stopped); null = range start.
let startAt=null
const startTick=()=>startAt!=null&&startAt>piece.measureStart(first)&&startAt<piece.measureStart(last+1)?startAt:piece.measureStart(first)
const span=()=>[startTick(),piece.measureStart(last+1)]
const handName={both:'שתי ידיים',L:'יד שמאל',R:'יד ימין'},modeName={learn:'לימוד',test:'מבחן',tap:'ספירה'}
const clock=()=>ctx.currentTime*1000,tick=()=>60000/(cfg.bpm*piece.beatTicks),range=()=>first===last?'תיבה '+(first+1):'תיבות '+(first+1)+'–'+(last+1)
const working=()=>phase!=='idle',isMic=()=>source==='mic'&&mode!=='tap'
function toast(s){clearTimeout(toastId);txt('toast',s);$('toast').hidden=false;toastId=setTimeout(()=>$('toast').hidden=true,3200)}
function msg(s,k='',lock=0){txt('hint',s);$('hint').className='msg '+k;lastHint=performance.now()+lock}
function modal(title,s){txt('dialogTitle',title);html('content',s);if(!$('modal').open)$('modal').showModal();$('modal').scrollTop=0}
function closeModal(){calib=null;$('modal').close()}
bind('close',closeModal);$('modal').onclose=()=>{calib=null}
$('modal').addEventListener('click',e=>{if(e.target===$('modal')&&e.clientX<$('modal').getBoundingClientRect().left)closeModal()})
function audio(){
 if(!ctx){
 ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'})
 out=ctx.createGain();let limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-12;limiter.ratio.value=5;out.connect(limiter);limiter.connect(ctx.destination)
 }
 out.gain.value=muted?0:cfg.vol
 if(ctx.state!=='running')ctx.resume().catch(()=>toast('להפעלת השמע יש ללחוץ שוב'))
}
function load(n){return loading[n]??=fetch('tones/'+n+'.mp3').then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()}).then(a=>ctx.decodeAudioData(a)).catch(()=>null)}
function sound(n,id,at=clock(),length=0,v=.7){
 if(muted)return
 let token=acSession,obj={};voices.set(id,obj)
 let base=Math.max(29,Math.min(72,n))
 load(base).then(buffer=>{
 if(token!==acSession||voices.get(id)!==obj)return
 let a=ctx.currentTime,t=Math.max(a,at/1000),s=buffer?ctx.createBufferSource():ctx.createOscillator(),g=ctx.createGain()
 if(buffer){s.buffer=buffer;s.playbackRate.value=cfg.tune/440*2**((n-base)/12)}else{s.frequency.value=PITCH(n)*cfg.tune/440;s.type='triangle'}
 g.gain.value=v*(buffer?.52:.15);s.connect(g).connect(out);s.start(t);obj.s=s;obj.g=g
 if(length){g.gain.setTargetAtTime(0,t+length/1000,.055);s.stop(t+length/1000+.33)}
 s.onended=()=>{if(voices.get(id)===obj)voices.delete(id)}
 })
}
function off(id){let o=voices.get(id);if(o?.s){o.g.gain.cancelScheduledValues(ctx.currentTime);o.g.gain.setTargetAtTime(0,ctx.currentTime,.045);o.s.stop(ctx.currentTime+.27)}voices.delete(id)}
function quiet(){acSession++;for(let k of voices.keys())off(k);held.clear();all('.pressed,.demo,.playing,.error').forEach(k=>k.classList.remove('pressed','demo','playing','error'))}
function click(time,accent){
 if(muted||!cfg.metro||(isMic()&&phase!=='demo'&&!cfg.headphones))return
 let s=ctx.createOscillator(),g=ctx.createGain(),t=Math.max(ctx.currentTime,time/1000)
 s.frequency.value=accent?1380:940;g.gain.setValueAtTime(.29,t);g.gain.exponentialRampToValueAtTime(.0001,t+.045);s.connect(g).connect(out);s.start(t);s.stop(t+.06)
}
function bed(){
 keys={};let s='',lo=hand==='L'?29:hand==='R'?48:29,hi=hand==='L'?53:hand==='R'?72:67
 let black=n=>[1,3,6,8,10].includes(n%12),num=0
 map=legacyMap
 if(!piece.legacy){
 ;[lo,hi]=piece.range(mode==='tap'?'both':hand);lo-=2;hi+=2
 while(hi-lo<17){lo--;hi++}
 if(black(lo))lo--;if(black(hi))hi++
 // White keys get letters from the bottom row up, black keys get digits.
 map={};let w='ZXCVBNMASDFGHJKLQWERTYUIOP',d='1234567890',wi=0,di=0
 for(let n=lo;n<=hi;n++){if(black(n)){if(di<d.length)map[n]=d[di++]}else if(wi<w.length)map[n]=w[wi++]}
 }
 for(let n=lo;n<=hi;n++)if(!black(n))num++
 let i=0
 for(let n=lo;n<=hi;n++){
 let b=black(n),w=(b?.63:1)*100/num,x=i*100/num-(b?w/2:0)
 if(!b)i++
 s+='<button tabindex="-1" class="key '+(b?'black':'')+'" aria-label="'+note(n)+'" data-n="'+n+'" style="left:'+x+'%;width:'+w+'%"><span class="letter">'+(cfg.map&&map[n]?map[n]:'')+'</span><span class="name">'+(n%12===0?note(n):'')+'</span></button>'
 }
 html('keybed',s);all('.key').forEach(k=>keys[k.dataset.n]=k);if(fallv&&cfg.fall)requestAnimationFrame(()=>fallv.measure())
 $('keybed').hidden=mode==='tap';$('tapPad').hidden=mode!=='tap'
}
function drawBoard(){
 const want=!piece.legacy||cfg.roll
 $('score').classList.toggle('abc',want);$('score').classList.toggle('strip',!cfg.roll);$('score').classList.toggle('legacy',!want)
 if(!want){if(board){board=null;boardKey='';sheetFrom=-1}return}
 const key=[piece.id,first,last,hand,mode==='tap',cfg.labels,cfg.roll,innerWidth].join()
 if(key===boardKey&&board){board.clear();return}
 boardKey=key
 board=(cfg.roll?rollBoard:abcBoard)($('score'),piece,{first,last,hand:mode==='tap'?'both':hand,names:cfg.labels,
 onBar:jumpTo})
 board.render()
}
function sheetAt(t){
 if(board){board.cursor(t);return}
 // All four measures on one strip that scrolls so the current measure is first and the next ones are visible.
 const m=Math.min(3,Math.max(0,Math.floor(t/12)))
 if(sheetFrom!==0){let a=sheet(0,4,[first,last],mode==='tap'?'R':hand,cfg.labels);html('score',a.svg);coordinates=a.coords;sheetFrom=0;stripBar=-1;for(let e of list)if(e.hit)paint(e,true)}
 let [x,w]=coordinates[Math.floor(t)]||coordinates[m*12]
 $('cursor').setAttribute('transform','translate('+(x-w*.44)+' 0)');$('zone').setAttribute('width',w*.91)
 const sc=$('score'),svg=sc.querySelector&&sc.querySelector('svg')
 if(m!==stripBar&&svg&&svg.getBoundingClientRect&&sc.scrollTo){
 stripBar=m;const k=svg.getBoundingClientRect().width/(159+4*465.5),c=coordinates[m*12]
 sc.scrollTo({left:m===0?0:Math.max(0,(c[0]-c[1]*.56-26)*k),behavior:'smooth'})}
}
function paint(e,ok){if(ok===false)e.miss=true;if(board){board.paint(e,e.outside?'skip':ok);return}let g=$('n'+e.t+(e.h==='T'?'R':e.h));if(g)g.style.color=ok?'#008c69':'#bf4441'}
function targets(){return list.filter(e=>e.t===pos&&!e.hit&&!e.outside)}
function view(){
 sheetAt(pos)
 const B=piece.beatOf(pos),m=B.m,beat=B.beat,sub=B.sub,[S,E]=span()
 txt('where','תיבה '+(m+1)+' מתוך '+piece.measures.length)
 html('beats',Array.from({length:B.beats},(_,i)=>'<i class="'+(i===beat?'lit':'')+'"></i>').join(''))
 $('fill').style.width=(100*(pos-S)/(E-S))+'%'
 seekShow(pos)
 let now=targets()
 if(phase==='demo')now=list.filter(e=>pos>=e.t&&pos<e.t+e.d)
 if(mode==='tap'){txt('notes',piece.legacy?(beat+1)+' · '+(sub+1)+'/3':(beat+1)+' / '+B.beats);txt('nextTitle','ספירה')}
 else{
 txt('nextTitle',phase==='demo'?'מתנגן':'לנגינה')
 html('notes',now.length?now.map(e=>'<span class="'+(e.h==='L'?'left':'right')+'">'+note(e.n)+'</span>').join(''):'—')
 }
 for(let k of Object.values(keys)){
 let n=+k.dataset.n,e=now.find(j=>j.n===n)
 k.classList.toggle('target',!!e);k.classList.toggle('bass',e?.h==='L')
 k.querySelector('.name').textContent=e||n%12===0?note(n):''
 }
 if(stream&&phase==='learn'&&hand==='both'){
 let group=list.filter(e=>e.t===pos)
 if(group.length>1){
 let rem=group.filter(e=>!e.hit)
 if(rem.length<group.length)msg('מחכה ל'+(rem.every(e=>e.h==='L')?'יד שמאל':rem.every(e=>e.h==='R')?'יד ימין':'יתר האקורד'),'good',300)
 }}
 if(performance.now()>=lastHint){
 if(phase==='demo')msg(piece.legacy?'הדגמה  ·  '+(beat+1)+'  '+['','ו־','אה'][sub]:'הדגמה  ·  פעימה '+(beat+1))
 else if(phase==='learn')msg(now.length?'נגן '+now.map(e=>he(e.n)).join(' + '):'יפה מאוד')
 else if(phase==='test')msg(piece.legacy?'פעימה '+(beat+1)+'  ·  '+['אחת','שתיים','שלוש'][sub]:'פעימה '+(beat+1)+' מתוך '+B.beats)
 else if(mode==='tap')msg(piece.legacy?'הקש שלוש פעמים בכל רבע':'הקש פעם אחת על כל צליל, בקצב')
 else if(mode==='test')msg('ארבע פעימות הכנה ואז מתחילים')
 else msg(!piece.legacy?'נגן את התו המסומן. אחכה לך בכל צעד':hand==='L'?'נגן את שני הצלילים יחד באוקטבה':hand==='both'?'התחל באוקטבה בשמאל ובצליל הראשון בימין':'נגן את התו המסומן. אחכה לך בכל צעד')
 }
}
function ui(){
 txt('pitchBadge',activeCal()?'כיול · '+activeCal().name:cfg.tune===419?'הפסנתר שלי · 419 Hz':'כיוון רגיל · 440 Hz')
 $('listenBar').hidden=!stream||!isMic()||phase==='demo'||phase==='loading'
 $('pass').hidden=phase!=='learn';txt('micWatch',working()?'מקשיב…':'מיקרופון מחובר · לחץ על התחלת תרגול')
 html('start',working()?ico('stop')+'עצירה':ico(isMic()&&!stream?'mic':'play')+(isMic()&&!stream?'חיבור מיקרופון':mode==='test'?'התחלת מבחן':'התחלת תרגול'))
 $('start').disabled=phase==='loading'
 $('demo').classList.toggle('on',phase==='demo');$('demo').disabled=phase==='loading'
 txt('bpm',cfg.bpm);html('loop',ico('loop')+range())
 for(let b of all('[data-hand]'))b.disabled=b.dataset.hand!=='both'&&!piece.hands.includes(b.dataset.hand)||b.dataset.hand==='both'&&piece.hands.length<2
 for(let [i,v] of Object.entries({roll:cfg.roll,fall:cfg.fall}))if($(i)){$(i).classList.toggle('on',!!v);$(i).setAttribute('aria-pressed',!!v)}
 for(let b of all('[data-mode],[data-hand]')){let on=b.dataset.mode===mode||b.dataset.hand===hand&&mode!=='tap';b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}
 for(let [i,v] of Object.entries({mapping:cfg.map,labels:cfg.labels,metro:cfg.metro,loop,connect:stream||inputMidi})){
 $(i).classList.toggle('on',!!v);$(i).setAttribute('aria-pressed',!!v)}
 html('volume',ico(muted?'mute':'volume'))
 $('connect').title='מיקרופון, פסנתר MIDI או מסך';$('connect').setAttribute('aria-label',$('connect').title)
 txt('conn',stream?'מקשיב':inputMidi?'MIDI':source==='keys'?'קלידים':'מיקרופון')
 txt('tip',stream?'המיקרופון פעיל · הניתוח מתבצע במכשיר שלך'+(cfg.headphones?' · שמע באוזניות':' · המטרונום חזותי'):source==='keys'?'אפשר לנגן במגע או להציג מקשי מחשב':inputMidi?'פסנתר MIDI מחובר':'הנח את המכשיר ליד הפסנתר ובחר בחיבור מיקרופון')
}
function reset(){
 liveCommit()
 lastLeftAt=liveNoteTime=-10000;lastLeft=[];liveNotes=[]
 follower=new DuetFollower();session++;pendingAdvance++;fileMode=false;cancelAnimationFrame(frame);phase='idle';quiet();pos=piece.measureStart(first);sheetFrom=-1;lastHint=0
 list=piece.events(first,last,hand,mode);extra=[];heard=[];unclear=[];finished=null;seekFill()
 accomp=piece.accomp?piece.accomp(first,last):[]
 otherHand=hand==='both'||piece.legacy?[]:piece.events(first,last,hand==='R'?'L':'R','learn')
 // The detector hears MIDI 28–96 only: notes outside are shown grey and are not graded by mic.
 if(!piece.legacy&&isMic())for(let e of list)if(e.n&&(e.n<MIC_RANGE[0]||e.n>MIC_RANGE[1]))e.unsure=e.outside=true
 // Notes before the chosen start point are left out of this run.
 const S0=startTick();for(let e of list)if(e.t<S0){e.unsure=e.outside=e.before=true}
 pos=(list.find(e=>!e.unsure)||{t:pos}).t
 let seg=100/(last-first+1);$('track').style.backgroundImage='linear-gradient(to right,#dedde440 99%,transparent 99%),repeating-linear-gradient(to right,#dfdfe5 0 calc('+seg+'% - 3px),transparent calc('+seg+'% - 3px) '+seg+'%)'
 txt('played','');bed();drawBoard();for(let e of list)if(e.outside&&!e.before)paint(e,'skip');ui();view()
}
function choose(h,a,b,m){hand=h;first=a;last=b;startAt=null;mode=m;loop=false;home=null;closeModal();reset()}
// Where the player is now, in ticks (the next note in learn mode, the clock in test and demo).
// State for the falling-notes view (fall.js), read on every animation frame.
let fallv=null
function fallState(){
 const timed=phase==='test'||phase==='demo',[S]=span(),u=unit||tick(),bar=piece.barTicks||12
 const now=timed?Math.max(S-bar,(clock()-runStart)/u+S):pos,bars=[]
 for(let m=first;m<=last+1;m++)bars.push(piece.measureStart(m))
 return{now,smooth:!timed,unit:u,bar,bars,notes:list.concat(otherHand,accomp),hand:mode==='tap'?'both':hand,names:cfg.labels,name:n=>note(n).slice(0,-1)}
}
function showFall(){
 const c=$('fallview');if(!c||!c.getContext||typeof fallView!=='function')return
 c.hidden=!cfg.fall;document.body.classList.toggle('falling',!!cfg.fall)
 if(!fallv)fallv=fallView(c,$('keybed'),fallState)
 if(cfg.fall){fallv.start();fallv.measure();fallv.jump(pos)}else fallv.stop()
}
function nowTick(){const [S,E]=span();if(phase==='test'||phase==='demo')return Math.max(S,Math.min(E-1,(clock()-runStart)/unit+S));return pos}
// Start again from measure m: if something is playing it continues from there right away.
function restartFrom(m,text){
 const was=phase==='demo'||phase==='loading'?'demo':working()?'play':null
 if(home===null)home=first;startAt=null
 first=Math.max(0,Math.min(piece.measures.length-1,m));if(last<first)last=first
 if(was)begin(was==='demo');else reset()
 toast(text||'ממשיכים מתיבה '+(first+1)+' · כפתור ההתחלה מחזיר לתחילת הטווח')
}
// Back one measure: to the start of this measure, or to the previous one if it has only just begun.
function back(){
 if(!working()){restartFrom(first-1);return}
 const t=nowTick(),m=piece.measureOf(t)
 restartFrom(t-piece.measureStart(m)>piece.beatTicks*1.5?m:m-1)
}
// Tapping a measure: start from it; tapping the same start again practises only that measure.
function jumpTo(m,t){
 // A tapped note inside a measure: start from that note (a tap on the measure's first note starts the measure).
 if(t!=null&&t>piece.measureStart(m)){
 const was=phase==='demo'||phase==='loading'?'demo':working()?'play':null
 first=m;startAt=t;if(last<first)last=first;if(was)begin(was==='demo');else reset()
 toast('מתחילים מהתו שבחרת · כפתור ההתחלה מחזיר לתחילת הטווח');return
 }
 startAt=null
 if(!working()&&first===m&&last>m){last=m;loop=false;home=null;reset();toast('רק תיבה '+(m+1)+' · לבחירת טווח אחר לחץ על סמל החזרה');return}
 if(working()){restartFrom(m);return}
 home=null;first=m;last=Math.max(last,piece.measures.length-1);loop=false;reset()
 toast('מתחילים מתיבה '+(m+1)+' · הקשה נוספת עליה תתרגל רק אותה')
}
// The slider under the score: one step per note of the piece (in the hand being practised).
// Dragging shows the bar and note; letting go starts from there, or continues from there if playing.
let seekTimes=[],seeking=false
function seekFill(){
 const h=mode==='tap'||hand==='both'?'both':hand
 seekTimes=[...new Set(piece.events(0,piece.measures.length-1,h,'learn').map(e=>e.t))].sort((a,b)=>a-b)
 $('seek').max=Math.max(0,seekTimes.length-1)
}
function seekText(t){const m=piece.measureOf(t),bar=seekTimes.filter(x=>piece.measureOf(x)===m);return 'תיבה '+(m+1)+' · תו '+(bar.indexOf(t)+1)+' מתוך '+bar.length}
function seekShow(t){
 if(seeking||!seekTimes.length)return
 let i=seekTimes.findIndex(x=>x>=t);if(i<0)i=seekTimes.length-1
 $('seek').value=i;$('seekLabel').textContent=seekText(seekTimes[i])
}
function seekTo(t){
 const m=piece.measureOf(t),was=phase==='demo'||phase==='loading'?'demo':working()?'play':null
 if(home===null)home=first
 first=m;startAt=t>piece.measureStart(m)?t:null;if(last<m)last=piece.measures.length-1
 if(was)begin(was==='demo');else reset()
}
$('seek').oninput=()=>{seeking=true;$('seekLabel').textContent=seekText(seekTimes[+$('seek').value])}
$('seek').onchange=()=>{seeking=false;seekTo(seekTimes[+$('seek').value])}
function tempo(x){let [lo,hi]=tempoLimits();cfg.bpm=Math.max(lo,Math.min(hi,+x||piece.bpm||48));cfg.tempos[piece.id]=cfg.bpm;save('cfg',cfg);reset()}
bind('minus',()=>tempo(cfg.bpm-2));bind('plus',()=>tempo(cfg.bpm+2))
bind('metro',()=>{cfg.metro=!cfg.metro;save('cfg',cfg);ui();toast(cfg.metro?(isMic()&&!cfg.headphones?'המטרונום חזותי בזמן הקלטה. אפשר להפעיל שמע בהגדרות עם אוזניות':'המטרונום פועל בהדגמה ובמבחן'):'המטרונום מושתק')})
bind('labels',()=>{cfg.labels=!cfg.labels;save('cfg',cfg);sheetFrom=-1;ui();view()})
bind('mapping',()=>{cfg.map=!cfg.map;save('cfg',cfg);bed();ui();view()})
bind('volume',()=>{muted=!muted;audio();ui()})
bind('focus',()=>{document.body.classList.toggle('focus');if(!document.body.classList.contains('focus'))sky();sheetFrom=-1;view()})
bind('reset',()=>{if(home!==null){first=home;home=null}startAt=null;reset()});bind('back',back);bind('studio',()=>{reset();window.scrollTo(0,0)})
all('[data-hand]').forEach(b=>b.onclick=()=>{hand=b.dataset.hand;if(mode==='tap')mode='learn';reset()})
all('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;reset()})
$('score').onclick=e=>{let m=e.target.dataset.bar;if(m!=null){first=last=+m;startAt=null;loop=false;reset();toast('נבחרה תיבה '+(+m+1)+' · לשינוי הטווח לחץ על סמל החזרה')}}
let resizeTimer
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{sheetFrom=-1;if(board){boardKey='';drawBoard();for(let e of list)if(e.hit||e.unsure)paint(e,e.hit)}view()},150)})
function openInput(reason=''){
 if(working())reset()
 modal('נגינה על הפסנתר שלך',`<p>הנח את הטלפון על מעמד ליד הפסנתר. התחל בחדר שקט, בלי פדל. הצליל מנותח כאן בלבד ואינו נשמר או נשלח.</p>
 ${tuningField('inputPitch')}
 <div id="micInfo" class="small">${reason}</div>
 ${stream?`<div class="meter"><i id="meter"></i></div><div id="noteLive" class="big" dir="ltr">—</div><p id="check" class="small">נגן צליל אחד ובדוק את הזיהוי. אפשר גם לנגן את אקורד הפתיחה.</p>
 <button id="goMic" class="wide primary">התחלת תרגול</button>
 <button id="room" class="wide border">בדיקת רעש מחדש</button><button id="cal" class="wide border">כיול לצלילי הפסנתר שלי</button><button id="autoCal2" class="wide border">כיול אוטומטי</button>
 <button id="unplug" class="wide">כיבוי המיקרופון</button>`:`<button id="plugMic" class="wide primary">${ico('mic')} הפעלת המיקרופון</button>`}
 <p class="small">צליל בודד הוא נקודת התחלה טובה. באוקטבות ובנגינה משותפת הזיהוי משוער. הפעלת צליל מטרונום אפשרית עם אוזניות בהגדרות.</p>
 <button class="wide border" id="analyzeFile">ניתוח הקלטה מהמכשיר</button>
 <input type="file" hidden id="file" accept="audio/*,.m4a,.wav,.mp3">
 <small>עד 90 שניות. ${mode==='learn'?'במצב לימוד הניתוח עוקב אחרי הקצב שלך ומציג את המהירות בכל תיבה.':'במבחן הקצב נמדד מול '+cfg.bpm+' BPM החל מהצליל הראשון.'}</small>
 <details ${source!=='mic'?'open':''}><summary>אפשרויות נוספות</summary>
 <button class="border wide" id="midi">${inputMidi?'ניתוק MIDI':'חיבור פסנתר דיגיטלי ב־MIDI'}</button><div id="midiStatus" class="small"></div>
 <button class="border wide" id="switch">תרגול במגע או במקלדת מחשב</button></details>`)
 $('inputPitch').onchange=e=>{setTuning(+e.target.value);txt('micInfo','גובה הצליל עודכן. נגן צליל לבדיקה.')}
 if(stream){
 $('goMic').disabled=!hasAudio
 $('cal').disabled=!hasAudio
 bind('room',measureRoom)
 bind('goMic',()=>{closeModal();begin(false)})
 bind('unplug',()=>{disconnect();source='mic';closeModal();reset()})
 bind('cal',calibrate)
 bind('autoCal2',openCalibrations)
 }else bind('plugMic',connectMic)
 bind('analyzeFile',()=>$('file').click())
 $('file').onchange=e=>{if(e.target.files[0])fileTest(e.target.files[0])}
 bind('switch',()=>{disconnect();source='keys';closeModal();reset()})
 bind('midi',connectMidi)
}
function disconnect(){
 acInputId++
 if(stream)stream.getTracks().forEach(t=>t.stop())
 if(rec){if(rec.port)rec.port.onmessage=null;else rec.onaudioprocess=null;rec.disconnect()}
 src?.disconnect();silent?.disconnect();rec=stream=ear=src=silent=null;calib=null
 if(inputMidi)inputMidi.onmidimessage=null
 if(link)link.onstatechange=null
 inputMidi=link=null;ui()
}
let acInputId=0,workletLoaded=false
async function connectMic(){
 disconnect();let ident=acInputId
 if(!navigator.mediaDevices?.getUserMedia){openInput('אין גישה למיקרופון כאן. פתח את קישור הסטודיו ישירות ב־Safari או ב־Chrome ואפשר גישה למיקרופון.');return}
 $('plugMic').disabled=true;txt('micInfo','אשר גישה למיקרופון והישאר בשקט לרגע.')
 try{
 audio()
 let got=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1}})
 if(ident!==acInputId||!$('modal').open||!$('plugMic')){got.getTracks().forEach(t=>t.stop());return}
 stream=got;source='mic';await ctx.resume();if(ident!==acInputId)return
 let sr=ctx.sampleRate
 calProfiles=read(profileKey(sr),{})
 ear=makeEar(sr);src=ctx.createMediaStreamSource(stream)
 silent=ctx.createGain();silent.gain.value=0;silent.connect(ctx.destination)
 try{
 if(!workletLoaded){await ctx.audioWorklet.addModule('capture.js');workletLoaded=true}
 if(ident!==acInputId)return
 rec=new AudioWorkletNode(ctx,'piano-input')
 rec.port.onmessage=e=>{if(ident===acInputId){keepAudio(e.data.data,e.data.end);ear.push(e.data.data,e.data.end,listen)}}
 }catch{
 rec=ctx.createScriptProcessor(1024,1,1)
 rec.onaudioprocess=e=>{if(ident===acInputId){keepAudio(e.inputBuffer.getChannelData(0),clock());ear.push(e.inputBuffer.getChannelData(0),clock(),listen)}}
 }
 src.connect(rec).connect(silent)
 got.getAudioTracks()[0].onended=()=>{if(ident===acInputId){disconnect();reset();openInput('החיבור למיקרופון הופסק. אפשר להתחבר מחדש.')}}
 reset();openInput();measureRoom()
 }catch(e){
 if(ident!==acInputId)return
 disconnect();source='mic';reset();openInput(e.name==='NotAllowedError'?'הגישה נחסמה. פתח את הקישור בדפדפן עצמו, אשר גישה למיקרופון בהגדרות האתר ונסה שוב.':'לא התקבל אות מהמיקרופון. בדוק שהוא פנוי, פתח את הקישור בדפדפן ונסה שוב.')
 }}
function measureRoom(){
 if(!stream||!ear)return
 hasAudio=false;signalLost=false;lastLeftAt=-10000;lastLeft=[];liveNotes=[];latestSignal=liveNoteTime=-3000;lastPacket=performance.now();ear.room=null;ear.reset();roomData=[];noiseRead=[]
 noiseUntil=clock()+1420;noise=.00012;ear.noise=noise;previousLevel=0
 if($('goMic')){$('goMic').disabled=true;$('cal').disabled=true;txt('noteLive','—');txt('check','שמור על שקט לרגע בזמן מדידת רעש החדר.')}
 ctx.resume().catch(()=>{})
}
function monitor(){
 if(!stream||document.hidden)return
 if(performance.now()-lastPacket>2600){
 signalLost=true
 if($('check')){txt('check','לא התקבל שמע. כבה את המיקרופון והפעל מחדש.');$('goMic').disabled=true}
 if($('micWatch'))txt('micWatch','אין אות מהמיקרופון · לחץ לחיבור מחדש')
 if(ctx.state!=='running')ctx.resume().catch(()=>{})
 }
}
setInterval(monitor,1100)
let lastLeftAt=-10000,lastLeft=[],liveNoteTime=0,liveNotes=[],previousLevel=0
// Should an onset count for the selected hand? Legacy: pitch split at MIDI 51. Library pieces:
// ignore only a pitch the other hand plays near the cursor, so wrong notes are still graded.
function handOk(n){
 if(hand==='both')return true
 if(piece.legacy)return hand==='L'?n<51:n>=51
 return !otherHand.some(e=>e.n===n&&Math.abs(e.t-pos)<=piece.beatTicks*2)
}
function listen(o){
 if(signalLost){
 signalLost=false
 if($('goMic')){$('goMic').disabled=!hasAudio;txt('check','השמע חזר. נגן צליל לבדיקה.')}
 }
 lastPacket=performance.now()
 let v=Math.max(0,Math.min(100,(20*Math.log10(o.rms+.000001)+78)*1.36))
 previousLevel=Math.max(v,previousLevel*.87);$('level').style.setProperty('--lv',previousLevel+'%')
 if($('meter'))$('meter').style.width=previousLevel+'%'
 if(o.ms<noiseUntil||(!hasAudio&&noiseRead.length<12)){
 noiseRead.push(o.rms);roomData.push({raw:o.raw,rms:o.rms})
 if($('check'))txt('check','בודק את רעש החדר. שמור על שקט לרגע…')
 return
 }
 if(noiseRead.length){
 let silentRoom=roomData.every(row=>row.rms===0)
 ear.setRoom(roomData,senseK());noise=ear.noise/senseK();noiseRead=[];roomData=[]
 hasAudio=true
 if($('check')){
 $('goMic').disabled=false;$('cal').disabled=false
 txt('check',silentRoom?'האות שקט לגמרי. נגן צליל ובדוק אם המד מגיב.':hand==='both'?'נגן את האקורד הראשון לבדיקה. כשתהיה מוכן לחץ על התחלת תרגול.':'מוכן. נגן צליל לבדיקה, ואז לחץ על התחלת תרגול.')
 }
 return
 }
  if(calib){train(o);return}
 liveFrame(o);logHeard(o)
 if(o.open)latestSignal=o.ms
 if(phase==='demo'||phase==='loading'||mode==='tap'&&working())return
 if(o.ms-lastLevelAt>130){
 lastLevelAt=o.ms
 if(working()&&phase!=='demo'&&isMic()){
 let parts=[]
 if(o.ms-lastLeftAt<2600&&lastLeft.length)parts.push('שמאל ⁦'+lastLeft.map(note).join(' + ')+'⁩')
 let high=liveNotes.filter(n=>n>=51)
 if(o.ms-liveNoteTime<1050&&high.length)parts.push('ימין ⁦'+high.map(note).join(' + ')+'⁩')
 if(!piece.legacy){parts=o.ms-liveNoteTime<1050&&liveNotes.length?['שמעתי ⁦'+liveNotes.slice().sort((a,b)=>a-b).map(note).join(' + ')+'⁩']:[]}
 let status=parts.join('  ·  ')||(o.ms-latestSignal>1300?'מקשיב · נגן על הפסנתר':'יש צליל · מחכה לתו ברור')
 if($('micWatch').textContent!==status)txt('micWatch',status)
 }
 if($('noteLive')&&o.ms-liveNoteTime>1600)txt('noteLive','—')
 if($('check')&&o.ms-liveNoteTime>2200&&o.open)txt('check','יש אות, אך אין תו יציב. נסה לנגן ללא פדל או למדוד שוב את רעש החדר.')
 }
 // A treble onset that is only a partial of a bass key struck with it is shown only when it is the note to play.
 let visible=o.onsets.filter(a=>handOk(a.n)&&(!a.partial||targets().some(e=>e.n===a.n))&&
 (a.rel>=.50||a.n>=51&&(a.rel>=.32&&o.evidence.some(e=>e.n===a.n)||targets().some(e=>e.n===a.n))))
 if(visible.length){
 if(o.ms-liveNoteTime>177)liveNotes=[]
 for(let a of visible)if(!liveNotes.includes(a.n))liveNotes.push(a.n)
 let low=visible.filter(a=>a.n<51).map(a=>a.n)
 if(low.length){
 lastLeft=[...new Set([...(o.ms-lastLeftAt<177?lastLeft:[]),...low])].sort((a,b)=>a-b)
 lastLeftAt=o.ms
 }
 liveNoteTime=o.ms
 let str=liveNotes.sort((a,b)=>a-b).map(note).join('  ')
 if($('noteLive')&&str){txt('noteLive',str);txt('check','אם אלה התווים שניגנת, אפשר להתחיל. אחרת נסה את כיול הפסנתר.')}
 txt('played',str)
 }else if(o.ms-liveNoteTime>1400&&$('played').textContent)txt('played','')
 if(!['learn','test'].includes(phase)||fileMode)return
 // Score-informed check, as practice apps do: after each attack, a key the run is waiting for counts when its own
 // partials rose in that attack, even when the free detector read the chord differently (a soft hand, a high key).
 // A key that did not sound is still missing, so wrong notes stay wrong.
 // Keys from C2 up are checked. The hands rarely land together, so a key also counts when it rose up to 0.2 s before the attack (not a key the
 // step before also played, which would still be ringing) or in the 0.25 s after it.
 let A=ear?.strikes?.attack
 if(phase==='learn'&&!piece.legacy&&A){
 let at=A.at-cfg.offset,fresh=A.seq!==lastAttackSeq,lateNow=!fresh&&A.seq!==lateSeq&&o.at-A.at>170
 if(fresh){lastAttackSeq=A.seq;prevStep=list.filter(e=>e.t<pos&&e.t===Math.max(-1,...list.filter(x=>x.t<pos).map(x=>x.t))).map(e=>e.n)
 // Keys below E2 or above C7 are often not heard at all through a phone or tablet. After three clear attacks on
 // such a step with nothing matched, the run moves on and marks them unclear instead of waiting for ever.
 if(A.at-cfg.offset>=runStart){if(stuckAt!==pos){stuckAt=pos;stuckTries=0;stuckTimes=[];stuckPrev=null}
  // A try is an attack in which keys were played (the detector reported some), not room noise; it counts while the
 // step is still incomplete.
 stuckTries++;if(stuckPrev!=null&&micLog.some(x=>Math.abs(x.at-stuckPrev)<160))stuckTimes.push(stuckPrev);stuckPrev=A.at
 if(stuckTries>=3&&targets().length&&targets().every(e=>e.n<40||e.n>96)){for(let x of targets()){x.unsure=true;paint(x,false)}stuckTries=0;msg('את התו הזה המיקרופון לא שומע היטב · ממשיכים','',900);advance()}
 // Still playing on: four tries within 4.5 s and this step is not complete. Move on rather than wait for ever;
 // the keys not heard are marked unclear (they do not count as successes).
 else if(stuckTimes.length>=4&&targets().length&&A.at-stuckTimes[stuckTimes.length-4]<4500){for(let x of targets()){x.unsure=true;paint(x,false)}stuckTries=0;msg('ממשיכים איתך · חלק מהתווים לא נשמעו בבירור','',900);advance()}}}
 if(lateNow)lateSeq=A.seq
 if((fresh||lateNow)&&at>=runStart-200){
 let step=pos
 for(let e of targets().slice()){
 if(pos!==step||phase!=='learn')break
 if(e.hit||e.n<36||!handOk(e.n))continue
 let ok=fresh?heardInAttack(e.n,'now')||!prevStep.includes(e.n)&&(heardInAttack(e.n,'early')||heardInAttack(e.n,'near')):heardInAttack(e.n,'late')||!prevStep.includes(e.n)&&heardInAttack(e.n,'near')
 if(ok){verified={at,pos:step,low:[...(verified&&Math.abs(verified.at-at)<200?verified.low:[]),...(e.n<60?[e.n]:[])]};press(e.n,'mic'+e.n,at,true,.6)}
 }
 // Moving on: when none of this step's keys rose but every key of the next step did (keys not in this step),
 // the player is already there; this step's missing keys are marked unclear.
 if(fresh&&pos===step&&phase==='learn'&&!list.some(e=>e.t===step&&e.hit&&e.time===at)){
 let nextT=list.filter(e=>e.t>pos&&!e.hit&&!e.unsure&&!e.outside).map(e=>e.t).sort((x,y)=>x-y)[0]
 let keys=list.filter(e=>e.t===nextT&&!e.outside&&e.n>=36&&handOk(e.n)),here=list.filter(e=>e.t===pos).map(e=>e.n)
 if(nextT!=null&&keys.length&&keys.every(e=>!here.includes(e.n)&&!prevStep.includes(e.n)&&heardInAttack(e.n,'now'))){
 for(let x of list)if(x.t<nextT&&!x.hit&&!x.unsure&&!x.outside){x.unsure=true;x.skipped=at;paint(x,false)}
 pos=nextT;lastAdvanceAt=at;view();verified={at,pos:nextT,low:keys.filter(e=>e.n<60).map(e=>e.n)}
 for(let e of keys)if(phase==='learn'&&pos===nextT)press(e.n,'mic'+e.n,at,true,.6)
 }
 }
 }
 }
 // Test mode: the same check for the keys due near this attack's time (the timing itself is judged by press()).
 if(phase==='test'&&A&&A.seq!==testSeq&&!piece.legacy){
 testSeq=A.seq;let at=A.at-cfg.offset,tick=(at-runStart)/unit+span()[0]
 for(let e of list)if(!e.hit&&!e.outside&&e.n>=36&&handOk(e.n)&&Math.abs(e.t-tick)*unit<Math.max(gu*.5,180)&&heardInAttack(e.n,'now')){verified={at,pos,low:e.n<60?[e.n]:[]};press(e.n,'mic'+e.n,at,true,.6)}
 }
 for(let a of o.onsets){
 const t=a.at-cfg.offset
 if(t<runStart-200)continue
 // Onsets of an attack the check already used belong to that step, not to the next one.
 if(phase==='learn'&&verified&&Math.abs(t-verified.at)<130&&pos!==verified.pos)continue
 // A low key the check heard sends its upper partials into the treble, where they read as keys (an iPad hears
 // little of a low fundamental): those are not wrong notes.
 if(phase==='learn'&&verified&&Math.abs(t-verified.at)<200&&verified.low.some(m=>[12,19,24,28,31,34,36].includes(a.n-m))&&!targets().some(e=>e.n===a.n))continue
 if(!handOk(a.n))continue
 if(phase==='learn'&&hand==='both'&&piece.legacy){
 let step=follower.route(list,pos,{...a,at:t})
 if(step.kind==='ignore'||step.kind==='pending')continue
 if(step.kind==='follow'){
 for(let x of step.skip){x.unsure=true;paint(x,false)}
 advance()
 for(let event of step.hits)if(phase==='learn')press(event.n,'mic'+event.n,event.at,true,event.rel)
 if(phase==='learn')msg('המשכתי לפי יד ימין · חלק מהתווים לא זוהו','',780)
 continue
 }
 }
 let wanted=phase==='learn'?targets().find(e=>e.n===a.n):match(list,a.n,(t-runStart)+span()[0]*unit,unit,gu)
 // Learn mode follows the player: when a note of the next step (or the one after, after 1.5 s) is played clearly, the player has moved
 // on, so the keys still waiting here (often one the microphone missed) are marked unclear and the run continues
 // instead of waiting on them for ever. They do not count as successes.
 if(phase==='learn'&&!wanted&&!a.partial&&a.rel>=.5){
 let ahead=[...new Set(list.filter(e=>e.t>pos&&!e.hit&&!e.unsure).map(e=>e.t))].slice(0,t-lastAdvanceAt>1500?2:1)
 let at=ahead.find(time=>list.some(e=>e.t===time&&e.n===a.n&&!e.hit))
 if(at!=null&&!list.some(e=>e.hit&&e.n===a.n&&t-e.time<300)){
 for(let x of list)if(x.t<at&&!x.hit&&!x.unsure&&!x.outside){x.unsure=true;x.skipped=t;paint(x,false)}
 pos=at;lastAdvanceAt=t;view();wanted=targets().find(e=>e.n===a.n)
 }
 }
 // A key heard a moment after the run moved past it (a quiet left hand is reported up to 0.3 s late) still counts.
 if(phase==='learn'&&!wanted){let late=list.find(x=>x.unsure&&!x.hit&&x.n===a.n&&x.skipped!=null&&t-x.skipped<450);if(late){late.unsure=false;late.hit=true;late.time=t;late.err=0;late.rel=a.rel;paint(late,true);continue}}
 // An octave, twelfth or two octaves above a key being played (or just played) is its partial, not a wrong key.
 if(phase==='learn'&&!wanted&&[...targets(),...list.filter(e=>e.hit&&t-e.time<600)].some(e=>[12,19,24,28].includes(a.n-e.n)))continue
 if(!wanted){
 if(a.rel<.64||o.onsets.some(b=>b!==a&&b.amp>a.amp)||list.some(e=>e.hit&&Math.abs(e.time-t)<175))continue
 if(phase==='learn'&&list.some(e=>e.hit&&e.n===a.n&&t-e.time<460))continue
 }
 press(a.n,'mic'+a.n,t,true,a.rel)
 if(!working())break
 }
}
let stuckTimes=[],stuckPrev=null,testSeq=0,lastAttackSeq=0,lateSeq=0,prevStep=[],verified=null,stuckAt=-1,stuckTries=0
function heardInAttack(n,kind){
 let h=ear.strikes.evidence(n,kind);if(!h)return false
 // A lower key struck loudly an octave down explains this key as its second partial, unless both are to be played.
 let low=ear.strikes.evidence(n-12,kind)
 if(low&&low[0]>Math.max(.3,h[0])&&!targets().some(e=>e.n===n-12))return false
 if(n>=76)return h[0]>.35
 // Below E3 an iPad hears little of the fundamental: the second and third partials rising together still name the
 // key (an octave-higher key would bring its own octave, not this key's twelfth).
 if(n<52&&h[1]>.2&&h[2]>.1)return true
 if(kind==='near')return h[0]>.15&&(h[1]>.08||h[2]>.1)
 return h[0]>.2&&(h[1]>.05||h[2]>.05)
}
function calibrate(){
 let notes=[...new Set(piece.events(first,last,hand==='both'?'both':hand,'learn').map(e=>e.n))].filter(n=>n>=MIC_RANGE[0]&&n<=MIC_RANGE[1]).sort((a,b)=>a-b)
 calib={notes,index:0,stage:'quiet',quiet:0,buf:{},start:0};calPage()
}
function calPage(){
 let c=calib,n=c.notes[c.index]
 modal('כיול הפסנתר',`<p>נגן כל תו מסומן בנפרד ללא פדל והחזק כחצי שנייה. הכיול מתאים לטווח וליד שנבחרו. יישמר בדפדפן רק פרופיל התדרים של כל תו.</p><div class="big"><bdi>${note(n)}</bdi> · ${he(n)}</div><div class="meter"><i id="meter"></i></div><p id="stage">המתן לשקט…</p><small>תו ${c.index+1} מתוך ${c.notes.length}</small><button class="border wide" id="skip">דילוג על התו</button><button id="cancel" class="wide">חזרה</button>`)
 bind('cancel',()=>{calib=null;openInput()});bind('skip',nextCal)
}
function nextCal(){
 let c=calib
 if(++c.index>=c.notes.length){
 Object.assign(calProfiles,c.buf);let ok=save(profileKey(ctx.sampleRate),calProfiles),l=calList(),ac=l.find(x=>x.id===cfg.calibration);if(ac&&ac.sr===ctx.sampleRate){ac.profiles={...ac.profiles,...c.buf};ok=calStore(l)}
 let old=ear;ear=makeEar(ctx.sampleRate);ear.room=old.room;ear.baseline=old.baseline;ear.setSensitivity(senseK());calib=null
 openInput(ok?'הכיול הסתיים. נגן צליל לבדיקה.':'הכיול פעיל בתרגול הנוכחי.');return}
 c.stage='quiet';c.quiet=0;calPage()
}
// Per-key calibration. A piano rings for seconds, so it never waits for silence: each new attack is a try. The key
// counts when the detector heard that key in the attack or the frames match it clearly; otherwise "play it again".
function train(o){
 let c=calib,n=c.notes[c.index]
 if(c.stage==='quiet'||c.stage==='ready'){
 if(c.stage==='quiet'){c.stage='ready';txt('stage','עכשיו נגן את התו והחזק אותו')}
 if(o.onsets.length&&o.open){c.start=o.ms;c.stage='listen';c.frames=[];c.heard=o.onsets.some(a=>a.n===n)}
 }else if(c.stage==='listen'){
 let dt=o.ms-c.start
 if(o.onsets.some(a=>a.n===n))c.heard=true
 // The key also counts when its own partials rose in the attack, as in practice.
 if(!c.heard&&ear.strikes?.attack&&Math.abs(ear.strikes.attack.at-c.start)<400){let h=ear.strikes.evidence(n),k=ear.strikes.evidence(n,'near');if(h&&h[0]>.2||k&&k[0]>.2)c.heard=true}
 if(dt>160&&o.open)c.frames.push(o)
 if(dt>520){
 let rows=c.frames.filter(f=>f.confidence[n]>.2)
 if(c.heard&&c.frames.length>=4)rows=c.frames
 if(rows.length<4){txt('stage','לא שמעתי את '+note(n)+' בבירור. נגן אותו שוב.');c.stage='ready';return}
 let v=new Float32Array(NB);for(let f of rows){let a=norm(f.v);for(let i=0;i<NB;i++)v[i]+=a[i]}
 c.buf[n]=Array.from(norm(v),x=>Math.round(x*1000));nextCal()
 }}
}
async function connectMidi(){
 if(inputMidi){disconnect();source='mic';reset();openInput();return}
 if(!navigator.requestMIDIAccess){txt('midiStatus','אין תמיכת MIDI בדפדפן הזה. אפשר לנסות בדפדפן Chrome במחשב.');return}
 try{
 audio();let access=await navigator.requestMIDIAccess(),device=[...access.inputs.values()][0]
 if(!device){txt('midiStatus','לא נמצא פסנתר. חבר כבל USB ולחץ שוב.');return}
 disconnect();source='midi';link=access;inputMidi=device
 device.onmidimessage=e=>{let [cmd,n,v]=e.data,op=cmd&240,id='m'+n;if(op===144&&v)press(n,id,clock());else if(op===128||op===144)release(id)}
 link.onstatechange=()=>{if(device.state==='disconnected'){disconnect();source='mic';reset();toast('הפסנתר נותק')}}
 closeModal();reset();toast('מחובר · '+device.name)
 }catch{if($('midiStatus'))txt('midiStatus','לא התקבלה הרשאה ל־MIDI. בדוק את הגדרות הדפדפן.')}
}
bind('connect',()=>openInput())
bind('micWatch',()=>openInput())
bind('saveTake',()=>saveLastTake())
bind('pass',()=>{
 if(phase!=='learn'||!stream)return
 let missing=targets();if(!missing.length)return
 for(let x of missing){x.unsure=true;paint(x,false)}
 follower=new DuetFollower();msg('דילוג · התו לא נספר כהצלחה','',550);advance()
})
let follower=new DuetFollower(),lastPacket=0,hasAudio=false,roomData=[],latestSignal=-1,lastLevelAt=0,signalLost=false
let fileMode=false,pendingAdvance=0,loopStats=[],demoLead=0,runEnd=0
function press(n,id,t,mic=false,rel=1){
 if(phase==='loading'||phase==='demo'||$('modal').open)return
 if(!mic){
 if(held.has(id))return
 audio();t=t??clock()
 if(n&&source!=='midi'&&!stream)sound(n,id)
 if(n&&keys[n])keys[n].classList.add('pressed')
 if(n)txt('played',note(n))
 held.set(id,{n,t})
 if(phase==='idle'||(isMic()&&n)||(source==='midi'&&!id.startsWith('m')&&mode!=='tap'))return
 }
 if(!['learn','test'].includes(phase)||mode==='tap'&&n!==0||mode!=='tap'&&!n)return
 let at=t-runStart+span()[0]*unit
 if(phase==='test'&&(t<runStart-unit*.49||t>runEnd+100))return
 let e=phase==='learn'?targets().find(e=>e.n===n):match(list,n,at,unit,gu)
 if(e){
 e.hit=true;e.time=t;e.err=phase==='learn'?0:at-e.t*unit;e.rel=rel
 if(mic)liveHit(e,t+cfg.offset,rel)
 if(held.has(id))held.get(id).event=e
 paint(e,true)
 let key=keys[n];if(mic&&key){key.classList.add('playing');setTimeout(()=>key.classList.remove('playing'),280)}
 if(phase==='learn'){
 if(targets().length){
 view();if(!mic||hand!=='both')msg('זוהה '+note(n)+' · נשאר '+targets().map(x=>note(x.n)).join(' + '),'',350)
 if(piece.legacy&&mic&&hand==='L'&&targets().every(x=>x.h==='L')&&list.some(x=>x.t===pos&&x.h==='L'&&x.hit)){
 let rev=++pendingAdvance,time=pos
 setTimeout(()=>{if(phase==='learn'&&rev===pendingAdvance&&time===pos){for(let p of targets())p.unsure=true;msg('אחד מצלילי האוקטבה לא היה ברור','',600);advance()}},620)
 }
 }else{msg('נכון','good',330);advance()}
 }else{
 let d=Math.round(e.err),ok=Math.abs(d)<=Math.min(gu*.32,110)
 msg(ok?'בזמן':(d<0?'הקדמת ב־':'איחרת ב־')+Math.abs(d)+' מ״ש',ok?'good':'bad',360)
 }
 }else{
 if(phase==='learn'&&list.some(x=>x.hit&&x.t===pos&&x.n===n))return
 let near=phase==='learn'?pos:Math.max(span()[0],Math.min(span()[1]-1,Math.round(at/unit)))
 if(mic&&extra.some(a=>Math.abs(a.time-t)<170))return
 extra.push({n,t:near,time:t,rel})
 if(keys[n]){let k=keys[n];k.classList.add('error');setTimeout(()=>k.classList.remove('error'),300)}
 msg(mode==='tap'?'מחוץ לקצב':(mic?'שמעתי ':'נוגן ')+note(n)+(targets().length?' · נסה '+targets().map(x=>note(x.n)).join(' + '):''),'bad',690)
 }}
let lastAdvanceAt=0
function advance(){
 pendingAdvance++;lastAdvanceAt=clock()
 let next=list.find(e=>!e.hit&&!e.unsure)
 if(!next){finish();return}
 pos=next.t;view()
}
function release(id){
 let h=held.get(id);if(!h)return
 off(id);held.delete(id)
 if(h.event&&mode==='test')h.event.len=clock()-h.t
 keys[h.n]?.classList.remove('pressed')
 if(!held.size&&!stream)txt('played','')
}
function pointer(e){let k=e.target.closest('.key');if(!k)return;e.preventDefault();k.setPointerCapture(e.pointerId);press(+k.dataset.n,'p'+e.pointerId)}
$('keybed').onpointerdown=pointer
window.addEventListener('pointerup',e=>release('p'+e.pointerId))
window.addEventListener('pointercancel',e=>release('p'+e.pointerId))
$('tapPad').onpointerdown=e=>{e.preventDefault();if(phase==='idle')begin(false);else press(0,'p'+e.pointerId)}
window.addEventListener('keydown',e=>{
 if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||$('modal').open)return
 if(e.code==='Space'){e.preventDefault();if(phase==='test'&&mode==='tap')press(0,'space');else if(working())reset();else begin(false);return}
 if(e.code==='Escape'){reset();return}
 if(e.code==='ArrowLeft'&&!$('modal').open){e.preventDefault();back();return}
 let n=Object.keys(map).find(n=>keyCode(map[n])===e.code);if(n&&keys[n]){e.preventDefault();press(+n,e.code)}
})
window.addEventListener('keyup',e=>release(e.code==='Space'?'space':e.code))
window.addEventListener('blur',()=>{for(let k of [...held.keys()])release(k)})
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(stream){disconnect();closeModal()}if(!fileMode)reset()}})
function begin(demo,repeated=false){
 if(!demo&&isMic()&&!stream){openInput();return}
 if(!demo&&isMic()&&(clock()<noiseUntil||!hasAudio)){openInput('המתן לסיום בדיקת רעש החדר.');return}
 audio();reset()
 if(!repeated)loopStats=[]
 unit=tick();gu=20000/cfg.bpm;let id=session
 if(demo){
 phase='loading';ui();msg('מכין את צלילי הפסנתר…')
 if(mode==='tap')list=piece.events(first,last,piece.legacy?'R':'both','learn')
 Promise.all([...new Set(list.concat(accomp).map(e=>Math.max(29,Math.min(72,e.n))))].map(load)).then(()=>{if(id!==session)return;startTimed(true)})
 }else if(mode==='learn'){
 ear?.reset();phase='learn';runStart=clock();lastHint=0;ui();view()
 }else startTimed(false)
}
function startTimed(demo){
 ear?.reset();phase=demo?'demo':'test'
 const [S,E]=span(),C=piece.barTicks,nb=Math.round(C/piece.beatTicks)
 runStart=clock()+(demo?180:C*unit+280);runEnd=runStart+(E-S)*unit
 scheduled=demo?S:S-C;lastHint=0;ui()
 const withAccomp=demo||!isMic()||cfg.headphones
 let prev=-100,oldCount=0
 function update(){
 if(phase!=='demo'&&phase!=='test')return
 let t=clock(),x=(t-runStart)/unit+S,end=E
 while(scheduled<end&&scheduled<=x+Math.max(.08,120/unit)){
 let at=runStart+(scheduled-S)*unit
 if(scheduled<S?(scheduled-S)%piece.beatTicks===0:piece.isBeat(scheduled))click(at,scheduled<S?(scheduled-S)%C===0:piece.isDownbeat(scheduled))
 if(demo)for(let e of list.filter(e=>e.t===scheduled))sound(e.n,'d'+e.n+'-'+e.t,at,unit*e.d*.97,e.h==='L'?.61:.85)
 if(withAccomp)for(let e of accomp.filter(e=>e.t===scheduled))sound(e.n,'a'+e.n+'-'+e.t,at,unit*e.d*.97,.5)
 scheduled++
 }
 if(x<S){
 if(!demo){
 let i=nb+Math.floor((x-S)/piece.beatTicks)
 if(i!==oldCount||!i){oldCount=i;msg(i<0?'מוכנים?':'ספירת הכנה · '+(i+1)+' מתוך '+nb)
 html('beats',Array.from({length:nb},(_,j)=>'<i class="'+(j===i?'lit':'')+'"></i>').join(''))}
 }
 }else{
 pos=Math.min(end-1,Math.floor(x))
 if(pos!==prev){prev=pos;view()
 if(!demo)for(let e of list)if(!e.hit&&!e.outside&&e.t<pos-(isMic()?2:1)*gu/unit)paint(e,false)
 }
 $('fill').style.width=Math.min(100,100*(x-S)/(end-S))+'%'
 if(t>runEnd+(demo?0:isMic()?330:110)){
 if(demo){
 reset();ear?.reset();msg('עכשיו תורך · אפשר להתחיל לאט','good',1200)
 }else finish()
 return
 }}
 frame=requestAnimationFrame(update)
 }update()
}
bind('start',()=>phase==='demo'?pauseDemo():working()?reset():begin(false))
// Stopping the demo keeps the place: the next demo or practice continues from the note it stopped at.
function pauseDemo(){
 const t=nowTick(),at=Math.max(...list.filter(e=>e.t<=t).map(e=>e.t),piece.measureStart(first))
 first=piece.measureOf(at);startAt=at;reset();toast('עצרתי כאן · הדגמה או תרגול ימשיכו מהמקום הזה')
}
bind('demo',()=>phase==='demo'?pauseDemo():begin(true))
function finish(){
 liveCommit()
 let mic=isMic(),timed=mode!=='learn'
 for(let h of held.values())if(h.event&&mode==='test')h.event.len=Math.min(clock(),runEnd)-h.t
 if(mic&&timed){
 for(let e of list.filter(e=>!e.hit)){
 let simultaneous=list.filter(a=>a.hit&&a.t===e.t)
 if(simultaneous.length||extra.some(a=>a.t===e.t&&a.rel<.72))e.unsure=true
 }
 extra=extra.filter(e=>!list.some(a=>a.hit&&Math.abs(a.time-e.time)<165))
 }
 let assessed=list.filter(e=>!e.unsure),pool=list.filter(e=>!e.outside)
 if(!assessed.length){reset();openInput("הצלילים לא היו מספיק ברורים. נסה שוב ביד אחת.");return}
 let r=assess(assessed,extra,unit,mode,mic,gu,piece.measureOf)
 Object.assign(r,{piece:piece.id,pv:piece.pv,mode,hand,first,last,mic,date:Date.now(),source:fileMode?'file':mode==='tap'?'tap':source,bpm:cfg.bpm,uncertain:pool.length-assessed.length,events:list.map(x=>({...x})),extras:extra.slice(),unit,gu})
 if(mic&&r.uncertain){
 // Show how many attacks were verified even when other notes in the chord were ambiguous.
 r.total=pool.length
 r.score=Math.round(r.score*assessed.length/pool.length)
 let flagged=r.events.filter(e=>e.unsure)
 if(!r.miss&&!r.extra&&flagged.length)r.worst=piece.measureOf(flagged[0].t)
 }
 if(mic&&r.uncertain>pool.length*.25)r.score=null
 if(timed&&r.count===0&&mic)r.score=null
 if(r.score!=null){
 let arr=read('history',[]);arr.unshift({...r,events:undefined,extras:undefined});r.saved=save('history',arr.slice(0,120))
 }
 phase='idle';quiet();pendingAdvance++;ui();$('fill').style.width='100%';finished=r
 if(loop&&r.score!=null){loopStats.push(r.score);if(loopStats.length<4){begin(false,true);msg('חזרה '+(loopStats.length+1)+' מתוך 4 · דיוק קודם '+r.score+'%','good',800);return}}
 report(r)
}
function report(r){
 let timed=r.mode!=='learn',tap=r.mode==='tap'
 let pace=!timed?(piece.legacy?phraseTempo(r.events):pieceTempo(r.events)):[]
 let section=r.source==='file'&&!timed?'עד תיבה '+(1+piece.measureOf(r.events.at(-1).t)):range()
 let stat=(v,n)=>'<div><b>'+(v==null?'—':v+'%')+'</b>'+n+'</div>'
 let advice=r.score===null?'לא זוהו מספיק צלילים למדידה אמינה. בדוק את המיקרופון ונסה תחילה ביד אחת.':r.notes<85?'כדאי לחזור לתיבה '+(r.worst+1)+' במצב לימוד ולזהות את הקלידים בנחת.':timed&&r.timing<85?(r.avg>32?'נסה להיכנס מעט מוקדם יותר.':r.avg< -32?'נסה לחכות מעט לפני הכניסה.':'חלק כל נקישה לשלוש הברות שוות.')+' האט את המטרונום וחזור על תיבה '+(r.worst+1)+'.':r.holds!==null&&r.holds<80?(r.short>r.long?'החזק כל קליד עד התו הבא.':'נסה לשחרר קרוב יותר לצליל הבא.'):'השלב הבא הוא '+(!timed?'לנגן ברצף מול המטרונום.':r.hand!=='both'&&!tap?'לשלב את שתי הידיים.':'לעלות ב־4 פעימות לדקה תוך שמירה על הקצב.')
 if(r.mic&&r.uncertain&&r.score!==null)advice='חלק מהצלילים לא היו ברורים. נסה את תיבה '+(r.worst+1)+' לאט ובלי פדל. אפשר לבדוק כל יד בנפרד.'
 let parts=r.mic&&r.hand==='both'?['R','L'].map(h=>{
 let part=r.events.filter(e=>e.h===h)
 return '<div class="field"><b>'+handName[h]+'</b><span>זוהו '+part.filter(e=>e.hit).length+' מתוך '+part.length+'</span><small>בספק '+part.filter(e=>e.unsure).length+'</small></div>'
 }).join(''):''
 let rows=r.events.map(e=>{
 let err=Math.round(e.err||0),status=e.outside?'מחוץ לטווח המיקרופון':e.unsure?'לא ברור':!e.hit?'לא זוהה':!timed?'נכון':Math.abs(err)<=Math.min(110,(r.gu||r.unit)*.32)?'בזמן':(err<0?'מוקדם ':'מאוחר ')+Math.abs(err)+' מ״ש'
 return '<div class="field"><span>'+posLabel(e.t)+'</span><bdi>'+(tap?'הקשה':note(e.n))+'</bdi><span>'+status+(e.len!=null?' · '+Math.round(e.len/(e.d*r.unit)*100)+'% מהמשך':'')+'</span></div>'
 }).join('')
 let label=r.source==='file'?'הקלטה':r.mic?'הערכת זיהוי':'דיוק'
 modal(r.score===null?'בדיקת שמע':modeName[r.mode]+' · '+label+' '+r.score+'%',`
 <div class="small">${section} · ${tap?'הקשות':handName[r.hand]} ${timed?' · '+r.bpm+' BPM':''}</div>
 <div class="stats">${stat(r.notes,tap?'הקשות':r.uncertain?'דיוק בוודאיים':'תווים')}${timed?stat(r.timing,'בזמן'):''}${r.holds!=null?stat(r.holds,'משך לחיצה'):''}</div>
 ${parts}
 ${pace.length?'<h3>מהירות לפי תיבה</h3><div class="stats">'+pace.map(x=>'<div><b>'+x.bpm+'</b>תיבה '+x.measure+'</div>').join('')+'</div><small>רבעים לדקה, לפי המרווחים בין צלילי יד ימין. נדרשות לפחות שש מדידות בתיבה.</small>':''}
 ${r.source==='file'&&!timed?'<p class="small">הניתוח מסתיים בתו האחרון שזוהה ברצף. יתרת היצירה אינה נכללת בציון.</p>':''}
 <p>${advice}</p>
 ${loopStats.length?'<p>ציוני החזרות <bdi>'+loopStats.join(' · ')+'</bdi></p>':''}
 <div class="small">זוהו ${r.count} מתוך ${r.total} · ${r.miss} חסרים · ${r.extra} נוספים${r.uncertain?' · '+r.uncertain+' בספק, ללא נקודות':''}</div>
 ${timed&&r.count?'<div class="small">סטייה מוחלטת ממוצעת '+r.dev+' מ״ש · סף לתזמון מדויק ±'+Math.round(Math.min(110,(r.gu||r.unit)*.32))+' מ״ש</div>':''}
 ${r.mic?'<p class="small">הזיהוי מהמיקרופון משוער. תווים בספק מצמצמים את שיעור הזיהוי הכולל, ואינם נרשמים כטעויות נגינה. צלילים חופפים והדהוד עלולים לשנות את התוצאה. משך הלחיצה והפדל אינם נמדדים.</p>':''}
 ${r.saved===false?'<p>לא ניתן לשמור היסטוריה בדפדפן הזה.</p>':''}
 <details><summary>פירוט לפי תיבה, פעימה וחלוקה</summary><div class="review">${rows}${r.extras.map(e=>'<div class="field">תיבה '+(piece.measureOf(e.t)+1)+' · נוסף <bdi>'+(e.n?note(e.n):'הקשה')+'</bdi></div>').join('')}</div></details>
 <button class="primary wide" id="retry">ניסיון נוסף</button><button class="border wide" id="drill">תרגול תיבה ${r.worst+1} לאט</button>
 ${!timed?'<button class="wide" id="toTest">מעבר למבחן קצב</button>':''}${nextDef()?'<button class="wide border" id="nextPiece">לתרגיל הבא · '+escapeHtml(nextDef().he)+'</button>':''}`)
 if(nextDef())bind('nextPiece',()=>loadPiece(nextDef().id))
 bind('retry',()=>{closeModal();if(r.source==='file'){reset();openInput()}else begin(false)})
 bind('drill',()=>{tempo(Math.max(25,cfg.bpm-6));choose(hand,r.worst,r.worst,tap?'tap':'learn')})
 if(!timed)bind('toTest',()=>choose(hand,first,last,'test'))
}
function stopForMenu(){if(working()||finished)reset()}
bind('speed',()=>{
 stopForMenu();modal('מהירות התרגול',`<div class="big" id="readBpm" dir="ltr">${cfg.bpm} BPM</div><input style="width:100%" type="range" id="speedVal" min="${tempoLimits()[0]}" max="${tempoLimits()[1]}" value="${cfg.bpm}"><p>${piece.legacy?'כל נקישה מסמנת רבע. בכל תיבה סופרים ארבעה רבעים, ובכל רבע שלושה צלילים שווים. זהו פירוק איטי של משקל 2/2 לצורך האימון.':'כל נקישה מסמנת פעימה. הקצב המומלץ בספר: '+piece.bpmRange[0]+'–'+piece.bpmRange[1]+'. התחל לאט מזה, והגבר רק כשהנגינה נקייה.'}</p><button class="primary wide" id="apply">שמירה</button>`)
 $('speedVal').oninput=e=>txt('readBpm',e.target.value+' BPM');bind('apply',()=>{tempo($('speedVal').value);closeModal()})
})
bind('loop',()=>{
 stopForMenu()
 let opt=a=>piece.measures.map((_,i)=>i).map(i=>'<option value="'+i+'" '+(i===a?'selected':'')+'>'+(i+1)+'</option>').join('')
 modal('בחירת תיבות',`<label class="field">מתיבה<select id="from">${opt(first)}</select></label><label class="field">עד תיבה<select id="to">${opt(last)}</select></label><label class="field">ארבע חזרות ברצף<input type="checkbox" id="repeat" ${loop?'checked':''}></label><p class="small">במבחן כל חזרה נפתחת בספירה חדשה. אפשר לבחור תיבה אחת גם בלחיצה על התווים.</p><button id="apply" class="primary wide">עדכון התרגול</button><button id="all" class="wide">כל התיבות</button>`)
 bind('apply',()=>{let a=+$('from').value,b=+$('to').value;home=null;startAt=null;first=Math.min(a,b);last=Math.max(a,b);loop=$('repeat').checked;closeModal();reset()})
 bind('all',()=>choose(hand,0,piece.measures.length-1,mode))
})
bind('pitchBadge',()=>$('settings').click())
bind('settings',()=>{
 stopForMenu();modal('הגדרות שמע וזיהוי',`
 ${tuningField('tuning')}
 <p class="small">מצב ״הפסנתר שלי״ מתאים את ההאזנה ואת צלילי ההדגמה לגובה שנמדד בהקלטה שלך. בפסנתר אחר אפשר לחזור ל־440 הרץ.</p>
 <label class="field">עוצמת ההדגמה<input type="range" id="vol" min="0" max="100" value="${cfg.vol*100}"></label>
 <label class="field">מטרונום באוזניות עם המיקרופון<input type="checkbox" id="phones" ${cfg.headphones?'checked':''}></label>
 <label class="field">רגישות למיקרופון<select id="sense"><option value=".5">גבוהה</option><option value="1">רגילה</option><option value="2.5">נמוכה</option></select></label>
 <label class="field">פיצוי השהיה במ״ש<input dir="ltr" type="number" id="offset" step="5" min="-200" max="300" value="${cfg.offset}"></label>
 <p class="small">אם המיקרופון מזהה בעקביות נגינה מאוחרת בגלל השהיית המכשיר, ערך חיובי יקדים את הזמן הנמדד. ברירת המחדל היא 0.</p>
 <button class="primary wide" id="apply">שמירת הגדרות</button><button class="wide border" id="autoCal">כיול אוטומטי${activeCal()?' · '+esc(activeCal().name):''}</button><button class="wide" id="clearCal">איפוס כיול הצלילים</button>
 <details><summary>על הסטודיו</summary><p class="small">ארבע תיבות פתיחה, בטהובן, אופוס 27 מס׳ 2. שמות התווים והחלוקה לרבעים הם עזרי לימוד. זיהוי הצלילים מכוון ל־<bdi>A4 = ${cfg.tune} Hz</bdi>. ציוני התרגול נשמרים בדפדפן הזה בלבד.</p>
 <p class="small" dir="ltr">Piano audio rendered with FluidSynth and TimGM6mb by Tim Brechbill and David Bolton (GPL v2). Music symbols and Hebrew fonts from Noto, SIL OFL 1.1. <a style="color:#c6bbff" href="Fonts-LICENSE.txt" target="_blank">Font license</a></p></details>`)
 $('sense').value=String(cfg.threshold)
 bind('apply',()=>{setTuning(+$('tuning').value);cfg.vol=+$('vol').value/100;cfg.headphones=$('phones').checked;cfg.threshold=+$('sense').value;cfg.offset=Math.min(300,Math.max(-200,+$('offset').value||0));save('cfg',cfg);if(ear)ear.setSensitivity(senseK());if(out)audio();closeModal();ui()})
 bind('autoCal',openCalibrations)
 bind('clearCal',()=>{for(let i of [44100,48000,96000,ctx?.sampleRate])save(profileKey(i),{});if(ear){let old=ear;ear=makeEar(ctx.sampleRate);ear.room=old.room;ear.baseline=old.baseline;ear.setSensitivity(senseK())}calProfiles={};closeModal();toast('כיול הצלילים אופס')})
})
const lessons=[
 ['למצוא את שלושת הקלידים','ימין · תיבה 1 · תו אחר תו','R',0,0,'learn'],
 ['לספור טריולות','תיבה 1 · הקש על המסך שלוש פעמים בכל נקישה','R',0,0,'tap'],
 ['לשמור על זרימה','ימין · תיבות 1–2 · מבחן בקצב קבוע','R',0,1,'test'],
 ['לרדת באוקטבות','שמאל · תיבות 1–4 · תרגול ללא לחץ זמן','L',0,3,'learn'],
 ['לעבור מרה טבעי לסי דיאז','ימין · תיבות 3–4 · שינויי הצלילים','R',2,3,'learn'],
 ['לתאם בין הידיים','שתי ידיים · תיבה 1 · מקם את הבס עם הצליל הראשון','both',0,0,'learn'],
 ['לנגן את כל הפתיחה','שתי ידיים · ארבע תיבות · מבחן מסכם','both',0,3,'test']]
function openLessons(){stopForMenu();modal('שיעורי הפתיחה',lessons.map(([title,info],i)=>'<button class="lesson" id="lesson'+i+'"><b>'+(i+1)+'. '+title+'</b><small>'+info+'</small></button>').join(''));lessons.forEach((l,i)=>bind('lesson'+i,()=>{if(!piece.legacy)loadPiece('moonlight-4');choose(...l.slice(2))}))}
bind('lessons',openLibrary)
function guide(){
 stopForMenu()
 modal('איך לנגן את הפתיחה',`<h3>1. מתחילים ביד ימין</h3>
 <p>מצא את דו האמצעי (C4). משמאלו יש קבוצה של שלושה קלידים שחורים. האמצעי הוא סול דיאז (G♯3). הנח עליו אגודל, אצבע 3 על דו דיאז (C♯4) וזרת על מי (E4). זה אצבוע מוצע.</p>
 <h3>2. מחלקים כל רבע לשלוש</h3>
 <p>נגן סול דיאז, דו דיאז, מי במרווחי זמן שווים. ספור בקול ״אחת־וָ־אָ, שתיים־וָ־אָ, שלוש־וָ־אָ, ארבע־וָ־אָ״. המספר תמיד נופל על סול דיאז בשתי התיבות הראשונות. אותה שלשה חוזרת ארבע פעמים בתיבה.</p>
 <h3>3. מוסיפים את הבס</h3>
 <p>נגן יחד בזרת ובאגודל את שני צלילי האוקטבה. בתיבה 1 החזק דו דיאז (C♯2 ו־C♯3) לכל התיבה. בתיבה 2 רד לסי. בתיבה 3 נגן לה לשני רבעים ופה דיאז לשניים הבאים. בתיבה 4 נגן סול דיאז פעמיים, בכל פעם לשני רבעים.</p>
 <h3>4. שמים לב לסימנים</h3>
 <p>ביד ימין בתיבה 3 רה חוזר להיות טבעי. בתיבה 4 סי דיאז נשמע כמו דו האמצעי. בשתי התיבות האחרונות כדאי לתרגל כל יד לחוד לפני החיבור.</p>
 <button id="firstLesson" class="primary wide">תרגול השלשה הראשונה</button>`)
 bind('firstLesson',()=>choose('R',0,0,'learn'))
}
bind('guide',()=>piece.legacy?guide():pieceGuide())
bind('how',()=>{stopForMenu();modal('מדריך לתרגול',`<h3>האזנה לפסנתר</h3><p>חבר מיקרופון, המתן לבדיקת הרעש ונגן תו בודד. אם התוצאה אינה יציבה, בצע בדיקת רעש מחדש בחדר שקט. בתרגול בשתי ידיים הסמן יכול להמשיך לפי צלילי ימין גם אם חלק מהאקורד לא היה ברור. תווים שלא זוהו כך לא ייחשבו להצלחה. כבה את הפדל בשלב הלימוד. במיקרופון אקורדים וצלילים נמוכים קשים יותר לזיהוי. מעבר לאפליקציה אחרת מכבה את המיקרופון.</p>
 <h3>לימוד, מבחן וספירה</h3><p>בלימוד הסמן ממתין לכל תו. במבחן יש ספירת הכנה של ארבעה רבעים, ואחריה הסמן נע בקצב קבוע. בספירה מקישים במסך או ברווח פעם לכל צליל בטריולה. בהדגמה מקשיבים ליד שנבחרה.</p>
 <h3>איך מחושב הציון?</h3><p>דיוק התווים הוא מספר ההתאמות חלקי מספר התווים הצפויים בתוספת לחיצות עודפות. במבחן הדיוק מוכפל בגורם שמשקלל תזמון ומשך. 45% מהציון תלויים בהתאמה בלבד, 40% בתזמון ו־15% במשך. כשהמשך אינו זמין כל 55% הנותרים הם תזמון. הסטייה המותרת היא עד 32% מחלוקת הטריולה או 110 מ״ש, הקטן ביניהם.</p>
 <p>במיקרופון חלקי אקורדים שלא זוהו מסומנים בספק. תו חסר יכול לנבוע גם מהקלטה חלשה. במצב לימוד אפשר להשלים את האוקטבה בהדרגה. לחיבור מדויק של זמני לחיצה ושחרור השתמש ב־MIDI.</p>
 <h3>כלי עזר</h3><p>לחיצה על תיבה מבודדת אותה לאימון. סמל Aa מציג שמות. בתפריט המיקרופון אפשר לעבור למקלדת או ל־MIDI. בחר ״מקשים״ כדי לראות את אותיות המחשב. מקש הרווח מתחיל ועוצר.</p><button class="primary wide" id="tutorial">הסבר על התווים והאצבוע</button>`);bind('tutorial',guide)})
bind('history',()=>{
 stopForMenu();let a=read('history',[])
 modal('ההתקדמות שלי',a.length?`<p>תוצאות במכשיר הזה · מהחדש לישן</p>`+a.slice(0,40).map((r,i)=>`<button class="lesson" id="h${i}"><b>${r.score}% · ${escapeHtml(pieceName(r.piece))} · ${modeName[r.mode]} · ${r.mode==='tap'?'הקשות':handName[r.hand]} · <bdi>${r.first+1}–${r.last+1}</bdi></b><small>${new Date(r.date).toLocaleString('he-IL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})} · ${r.source==='file'?'הקלטה':r.mic?'מיקרופון':r.source==='midi'?'MIDI':'מקשים'}${r.mode==='learn'?'':' · '+r.bpm+' BPM'} · דיוק ${r.notes}%</small></button>`).join(''):'<p>כאן יופיעו דיוק התווים והתזמון אחרי סיום תרגיל. תוכל ללחוץ על תוצאה כדי לחזור לאותה יד, מהירות ותיבות.</p><button id="toLessons" class="primary wide">בחירת שיעור</button>')
 a.slice(0,40).forEach((r,i)=>bind('h'+i,()=>{if((r.piece||'moonlight-4')!==piece.id)loadPiece(r.piece||'moonlight-4');cfg.bpm=r.bpm;choose(r.hand,r.first,r.last,r.mode)}))
 if(!a.length)bind('toLessons',()=>$('lessons').click())
})
$('modal').addEventListener('close',()=>{if(finished)reset()})
// ---- Piece library ---------------------------------------------------------------------
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const heroLegacy={kicker:$('kicker').innerHTML,title:$('heroTitle').innerHTML,sub:$('heroSub').innerHTML}
function pieceName(id){
 if(!id||id==='moonlight-4')return 'אור הירח · פתיחה'
 const d=pieceDefs().find(p=>p.id===id);return d?(d.number?d.number+'. ':'')+d.he:id
}
function collectionOf(id){return typeof LIBRARY==='undefined'?null:LIBRARY.find(c=>c.pieces.some(p=>p.id===id))}
function nextDef(){
 if(piece.legacy)return null
 const c=collectionOf(piece.id);if(!c)return null
 return c.pieces[c.pieces.findIndex(p=>p.id===piece.id)+1]||null
}
let heroChanged=false
function setHero(){
 if(piece.legacy){if(!heroChanged)return;heroChanged=false;html('kicker',heroLegacy.kicker);html('heroTitle',heroLegacy.title);html('heroSub',heroLegacy.sub);txt('guide','');$('guide').insertAdjacentHTML('afterbegin',ico('bulb'));$('guide').append('איך מנגנים?');return}
 heroChanged=true
 const c=collectionOf(piece.id)
 txt('kicker',(c?c.he:'')+(piece.number?'   ·   תרגיל '+piece.number:''))
 txt('heroTitle',piece.he)
 html('heroSub','<bdi>'+escapeHtml(piece.title)+'</bdi><i>·</i><bdi>'+piece.meter.num+'/'+piece.meter.den+'</bdi><i>·</i>קצב מומלץ <bdi>'+piece.bpmRange[0]+'–'+piece.bpmRange[1]+'</bdi>')
 txt('guide','');$('guide').insertAdjacentHTML('afterbegin',ico('bulb'));$('guide').append('על התרגיל')
}
function loadPiece(id){
 if(working())reset()
 const def=pieceDefs().find(p=>p.id===id)
 try{piece=def?buildPiece(def):legacyPiece()}catch(err){console.error(err);piece=legacyPiece();toast('לא ניתן לטעון את התרגיל')}
 cfg.piece=piece.id
 cfg.tempos[piece.id]??=piece.bpm
 cfg.bpm=cfg.tempos[piece.id];save('cfg',cfg)
 first=0;last=piece.measures.length-1;mode='learn';loop=false;home=null;startAt=null
 hand=piece.hands.length===1?piece.hands[0]:'both'
 boardKey='';sheetFrom=-1;closeModal();setHero();reset()
}
function bestScore(id){
 let best=null
 for(const r of read('history',[]))if((r.piece||'moonlight-4')===id&&r.score!=null&&(best==null||r.score>best))best=r.score
 return best
}
function openLibrary(){
 stopForMenu()
 const item=(id,num,title,info)=>{const b=bestScore(id);return '<button class="lesson'+(id===piece.id?' current':'')+'" data-piece="'+escapeHtml(id)+'"><b>'+(num?'<span class="num">'+num+'</span>':'')+escapeHtml(title)+(b!=null?'<span class="best">'+b+'%</span>':'')+'</b><small>'+escapeHtml(info)+'</small></button>'}
 let s='<div class="small">בחר יצירה או תרגיל. ההתקדמות נשמרת לכל אחד בנפרד.</div>'
 const lib=typeof LIBRARY==='undefined'?[]:LIBRARY,own=lib.find(c=>c.id==='beethoven')
 const info=p=>p.title+' · '+(p.bpmRange?p.bpmRange.join('–')+' BPM':'')
 // Pieces at the top, by theme: Beethoven first in "classical", then the collections marked top, grouped by p.group.
 const groups=new Map([['קלאסי','']])
 groups.set('קלאסי',item('moonlight-4',0,'סונטת אור הירח · פתיחה','ארבע תיבות ראשונות · שבעה שיעורים מודרכים')+'<button class="wide border" id="libLessons">שיעורי הפתיחה של אור הירח</button>'+
  (own?own.pieces.map(p=>item(p.id,0,p.he,info(p))).join(''):''))
 for(const c of lib.filter(c=>c.top))for(const p of c.pieces){const g=p.group||c.he;groups.set(g,(groups.get(g)||'')+item(p.id,0,p.he,info(p)))}
 for(const [g,html] of groups)s+='<h3>'+escapeHtml(g)+'</h3>'+html
 for(const c of lib.filter(c=>c.id!=='beethoven'&&!c.top)){
 s+='<h3>'+escapeHtml(c.he)+'</h3>'+(c.about?'<p class="small">'+escapeHtml(c.about)+'</p>':'')
 s+=c.pieces.map(p=>item(p.id,p.number,p.he,p.title+' · '+(p.bpmRange?p.bpmRange.join('–')+' BPM':''))).join('')
 }
 modal('ספרייה',s)
 for(const b of all('[data-piece]'))b.onclick=()=>loadPiece(b.dataset.piece)
 bind('libLessons',openLessons)
 const cur=document.querySelector('.lesson.current');if(cur)cur.scrollIntoView({block:'center'})
}
function pieceGuide(){
 stopForMenu()
 const fingers=piece.notes.some(e=>e.f)
 modal(piece.number?'תרגיל '+piece.number+' · '+piece.he:piece.he,'<p>'+escapeHtml(piece.text||'')+'</p>'+
 '<h3>איך לתרגל</h3><p>התחל במצב לימוד, כל יד לחוד: הסמן מחכה לכל תו. אחר כך שתי ידיים יחד, ורק בסוף מבחן קצב, קודם לאט ('+piece.bpmRange[0]+' BPM) ואחר כך מהר יותר.'+(fingers?' המספרים ליד התווים הם האצבעות: 1 אגודל, 5 זרת.':'')+'</p>'+
 '<button class="primary wide" id="gStart">התחלת לימוד</button>'+(nextDef()?'<button class="wide border" id="gNext">לתרגיל הבא · '+escapeHtml(nextDef().he)+'</button>':'')+'<button class="wide" id="gLib">כל התרגילים</button>')
 bind('gStart',()=>{closeModal();choose(hand,0,piece.measures.length-1,'learn')})
 if(nextDef())bind('gNext',()=>loadPiece(nextDef().id))
 bind('gLib',openLibrary)
}
function posLabel(t){
 const B=piece.beatOf(t)
 return 'תיבה '+(B.m+1)+' · '+(piece.legacy?(B.beat+1)+'.'+(B.sub+1):'פעימה '+(B.beat+1)+(B.sub?'+':''))
}
// Tempo per measure from consecutive verified attacks (library pieces).
function pieceTempo(notes){
 const hits=notes.filter(e=>e.hit&&e.time!=null).sort((a,b)=>a.t-b.t||a.time-b.time),groups={}
 for(let i=1;i<hits.length;i++){
 const a=hits[i-1],b=hits[i],dt=b.time-a.time,dk=b.t-a.t
 if(dk<=0||dt<120||dt>3000||piece.measureOf(a.t)!==piece.measureOf(b.t))continue
 ;(groups[piece.measureOf(a.t)+1]??=[]).push(60000*dk/piece.beatTicks/dt)
 }
 return Object.entries(groups).filter(([m,g])=>g.length>=3).map(([measure,g])=>({measure,bpm:Math.round(mean(g))}))
}
bind('fall',()=>{cfg.fall=!cfg.fall;save('cfg',cfg);showFall();ui()})
bind('roll',()=>{cfg.roll=!cfg.roll;save('cfg',cfg);boardKey='';sheetFrom=-1;reset()})
// The tempo saved before the library existed belongs to the Moonlight opening.
cfg.tempos['moonlight-4']??=cfg.bpm
loadPiece((typeof location!=='undefined'&&new URLSearchParams(location.search).get('piece'))||cfg.piece)
async function fileTest(file){
 disconnect();source='mic';if(mode!=='learn')mode='test';loop=false;loopStats=[];reset();fileMode=true
 let id=session
 modal('ניתוח הקלטה','<p>מעבד את השמע במכשיר…</p><div class="meter"><i id="analysis" style="width:1%"></i></div><p class="small">סגירה תבטל את הניתוח.</p>')
 const valid=()=>session===id&&$('modal').open&&$('analysis')
 try{
 if(file.size>40000000)throw Error()
 audio()
 let decoded=await ctx.decodeAudioData(await file.arrayBuffer())
 if(!valid())return
 if(decoded.duration>90||decoded.duration<.35)throw Error()
 let sr=decoded.sampleRate,detector=makeEar(sr),pcm=decoded.getChannelData(0),peak=0
 for(let v of pcm)peak=Math.max(peak,Math.abs(v))
 detector.noise=Math.max(.00004,peak*.012*senseK())
 let found=[],chunk=Math.round(sr*.65)
 for(let i=0;i<pcm.length;i+=chunk){
 if(!valid())return
 let portion=pcm.subarray(i,i+chunk)
 detector.push(portion,1000*(i+portion.length)/sr,o=>{
 for(let a of o.onsets){
 if(!handOk(a.n))continue
 found.push(a)
 }})
 $('analysis').style.width=Math.round((i+portion.length)/pcm.length*100)+'%'
 await new Promise(r=>setTimeout(r,1))
 }
 if(!valid())return
 found.sort((a,b)=>a.at-b.at)
 let lead=found.find(a=>a.rel>=.48)
 if(!lead){fileMode=false;openInput('לא זוהה צליל פסנתר ברור. נסה הקלטה קרובה יותר.');return}
 unit=tick();gu=20000/cfg.bpm;runStart=lead.at;runEnd=runStart+(span()[1]-span()[0])*unit
 if(mode==='learn'){
 let output=followClip(list,found,piece.legacy?hand:'single')
 if(!output.events.some(e=>e.hit)){fileMode=false;openInput('לא נמצא רצף תואם. בדוק את בחירת הידיים וגובה הצליל.');return}
 list=output.events;extra=output.extra;finish();return
 }
 for(let a of found){
 let t=a.at-runStart+span()[0]*unit
 if(a.at<runStart-150||a.at>runEnd)continue
 let e=match(list,a.n,t,unit,gu)
 if(e){e.hit=true;e.time=a.at;e.err=t-e.t*unit;e.rel=a.rel}
 else if(a.rel>.64&&!extra.some(k=>Math.abs(k.time-a.at)<145))extra.push({n:a.n,t:Math.min(span()[1]-1,Math.round(t/unit)),time:a.at,rel:a.rel})
 }
 finish()
 }catch(e){if(valid()){fileMode=false;openInput('לא ניתן לקרוא את ההקלטה. נסה קובץ WAV, MP3 או M4A עד 90 שניות ו־40 MB.')}}}
showFall()
