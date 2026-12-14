// Auto-calibration of the microphone detector (no DOM: runs in a Web Worker and in Node tests).
// A take = one recording of pieces the player knows, played in order. The score is known, so heard onsets are
// aligned to it by order only (LCS), never by time, and a wrong note costs one miss and one extra, nothing more.
// Needs listener.js (Ear, KNOBS, PITCH, NB, SIZE, WIN, norm, features).

const CAL_KNOBS=['sense','rise','top','second','bass','thud','bassRise','soft']
const CAL_VALUES={thud:[0,.6,1.6,2.4],soft:[.5,.7,.85,1.2],second:[.75,.88],top:[.75,.88,1.14]},CAL_DEFAULT_VALUES=[.75,.88,1.14,1.3]

// Merge onsets closer than 90 ms into one heard chord.
function heardGroups(onsets){
 let heard=[]
 for(let h of [...onsets].sort((a,b)=>a.at-b.at)){
 let g=heard.at(-1)
 if(!g||h.at-g.at>90)heard.push(g={at:h.at,n:[]})
 if(!g.n.includes(h.n))g.n.push(h.n)
 }
 return heard
}

// groups: [{n:[midi...],bar}] in score order. Heard groups more than 1.2 s after the last match are 'after'
// (lifting the hands, the pedal) and are not graded.
function alignTake(groups,heard){
 const A=groups.length,B=heard.length,M=Array.from({length:A+1},()=>new Int32Array(B+1))
 const common=(i,j)=>{let c=0;for(let n of groups[i].n)if(heard[j].n.includes(n))c++;return c}
 for(let i=A-1;i>=0;i--)for(let j=B-1;j>=0;j--){let c=common(i,j);M[i][j]=Math.max(M[i+1][j],M[i][j+1],c?M[i+1][j+1]+c:0)}
 const missed=[],extra=[],pairs=[];let i=0,j=0,lastMatch=-Infinity,matched=0
 while(i<A&&j<B){
 let c=common(i,j)
 if(c&&M[i][j]===M[i+1][j+1]+c){
 for(let n of groups[i].n)if(!heard[j].n.includes(n))missed.push({g:i,n})
 for(let n of heard[j].n)if(!groups[i].n.includes(n))extra.push({at:heard[j].at,n})
 matched+=c;pairs.push({g:i,h:j});lastMatch=heard[j].at;i++;j++
 }else if(M[i+1][j]>=M[i][j+1]){for(let n of groups[i].n)missed.push({g:i,n});i++}
 else{for(let n of heard[j].n)extra.push({at:heard[j].at,n});j++}
 }
 for(;i<A;i++)for(let n of groups[i].n)missed.push({g:i,n})
 const after=[]
 for(;j<B;j++)for(let n of heard[j].n)(heard[j].at-lastMatch>1200?after:extra).push({at:heard[j].at,n})
 const total=groups.reduce((s,g)=>s+g.n.length,0)
 return {matched,total,missed,extra,after,pairs}
}
// An extra note is worse than a missed one: it confuses practice more.
const scoreOf=a=>a.matched-1.5*a.extra.length

function makeTake(pcm,sr,roomMs=0){
 let frames=Ear.frames(pcm,sr),peak=0
 for(let i=0;i<pcm.length;i++){let a=Math.abs(pcm[i]);if(a>peak)peak=a}
 let room=roomMs>0?frames.filter(f=>f.ms<=roomMs):[]
 if(room.length<5)room=[]
 return {sr,peak,frames:room.length?frames.filter(f=>f.ms>roomMs):frames,room}
}
function runTake(take,set){
 let ear=new Ear(take.sr,set.profiles||{},set.tune,{knobs:set.knobs,strike:true}),onsets=[]
 if(take.room.length)ear.setRoom(take.room,set.knobs.sense)
 else ear.noise=take.peak*.012*set.knobs.sense
 ear.replay(take.frames,o=>onsets.push(...o.onsets),true)
 return onsets
}
function evaluate(take,groups,set){
 let heard=heardGroups(runTake(take,set)),align=alignTake(groups,heard)
 return {heard,align,score:scoreOf(align)}
}
// The iPad is not always in the same place. The same take is also heard as if the microphone were brighter and
// quieter, or duller and louder (spectral tilt of about ±3 dB per octave around 600 Hz), so a setting is kept only
// when it helps across all of them and not only in the room and position of this one take.
const CAL_VARIANTS=[{tilt:.5,gain:.7},{tilt:-.5,gain:1.4}]
function variantTake(take,v){
 let hz=calHz(take.sr),g=new Float32Array(NB)
 for(let i=0;i<NB;i++)g[i]=v.gain*Math.min(3,Math.max(.33,(Math.max(1,i)*hz/600)**v.tilt))
 const map=f=>{let raw=new Float32Array(NB);for(let i=0;i<NB;i++)raw[i]=f.raw[i]*g[i];return {ms:f.ms,rms:f.rms*v.gain,raw}}
 return {sr:take.sr,peak:take.peak*v.gain,frames:take.frames.map(map),room:take.room.map(map)}
}

const calHz=sr=>sr/Math.max(1,Math.round(sr/11500))/SIZE
const calCenter=(f,sr)=>f.ms-WIN*500*Math.max(1,Math.round(sr/11500))/sr

// Offset of the piano from the 440 grid, in cents within one semitone (-50..50), from the strongest peaks of the
// whole take. Score-free, so it also works when the first guess is a semitone off.
function foldTune(take){
 let hz=calHz(take.sr),x=0,y=0
 for(let f of take.frames){
 let raw=f.raw,lo=Math.ceil(150/hz),hi=Math.floor(1500/hz),peaks=[]
 let max=0;for(let i=lo;i<hi;i++)if(raw[i]>max)max=raw[i]
 if(max<.002)continue
 for(let i=lo;i<hi;i++){
 let a=raw[i];if(a<max*.3||a<raw[i-1]||a<=raw[i+1])continue
 let d=.5*(raw[i-1]-raw[i+1])/(raw[i-1]+raw[i+1]-2*a),fq=(i+d)*hz
 peaks.push({a,c:1200*Math.log2(fq/440)})
 }
 peaks.sort((p,q)=>q.a-p.a)
 for(let p of peaks.slice(0,3)){let t=2*Math.PI*p.c/100;x+=p.a*Math.cos(t);y+=p.a*Math.sin(t)}
 }
 if(!x&&!y)return null
 return Math.atan2(y,x)/(2*Math.PI)*100
}
// Tunings consistent with the fold, nearest to the current one (one below, one above).
function tuneCandidates(fold,tune){
 if(fold==null)return []
 let c=1200*Math.log2(tune/440),k=Math.floor((c-fold)/100)
 return [k,k+1].map(m=>440*2**((fold+100*m)/1200))
}

// Notes played alone and heard alone: [{n,at}].
function isolatedNotes(groups,ev){
 return ev.align.pairs.filter(p=>groups[p.g].n.length===1&&ev.heard[p.h].n.length===1&&ev.heard[p.h].n[0]===groups[p.g].n[0])
 .map(p=>({n:groups[p.g].n[0],at:ev.heard[p.h].at}))
}
// Fine tuning from the fundamentals (second partial below C4) of isolated notes: median cents, or null.
function estimateTune(take,notes,tune){
 let hz=calHz(take.sr),per=[]
 for(let {n,at} of notes){
 if(n<48||n>79)continue
 let part=n<60?2:1,f0=PITCH(n)*tune/440*part,vals=[]
 for(let f of take.frames){
 let c=calCenter(f,take.sr);if(c<at+100||c>at+400)continue
 let lo=Math.floor(f0*2**(-60/1200)/hz),hi=Math.ceil(f0*2**(60/1200)/hz),best=lo
 for(let i=lo;i<=hi;i++)if(f.raw[i]>f.raw[best])best=i
 let a=f.raw[best],l=f.raw[best-1],r=f.raw[best+1];if(!(a>l&&a>=r))continue
 let d=.5*(l-r)/(l+r-2*a);vals.push(1200*Math.log2((best+d)*hz/f0))
 }
 if(vals.length>=3){vals.sort((a,b)=>a-b);per.push(vals[vals.length>>1])}
 }
 if(per.length<5)return null
 per.sort((a,b)=>a-b)
 return per[per.length>>1]
}
// Per-key spectral profiles from isolated notes, in the manual calibration's format.
function learnProfiles(take,notes){
 let hz=calHz(take.sr),sums={}
 for(let {n,at} of notes){
 for(let f of take.frames){
 let c=calCenter(f,take.sr);if(c<at+160||c>at+460)continue
 let v=norm(features(f.raw,hz)),s=sums[n]??=new Float32Array(NB)
 for(let i=0;i<NB;i++)s[i]+=v[i]
 }}
 let out={}
 for(let n in sums)out[n]=Array.from(norm(sums[n]),x=>Math.round(x*1000))
 return out
}
const summary=e=>({matched:e.align.matched,total:e.align.total,extra:e.align.extra.length})

// input: {pcm,sr,groups,roomMs,base:{tune,knobs,profiles},budgetMs}. progress(fraction 0..1).
function optimize(input,progress=()=>{}){
 const t0=Date.now(),budget=input.budgetMs||90000,groups=input.groups
 const take=makeTake(input.pcm,input.sr,input.roomMs||0),others=(input.variants??CAL_VARIANTS).map(v=>variantTake(take,v))
 let best={tune:input.base?.tune||419,knobs:{...KNOBS,...input.base?.knobs},profiles:input.base?.profiles||{}}
 let runs=0,planned=8+CAL_KNOBS.length*4*2
 const tick=()=>{runs++;progress(Math.min(.99,runs/planned))}
 // ev: this take as recorded (reported to the player); robust: its score plus the variants' (used to choose).
 // The variants are only heard when the take itself does not get worse (most tries stop there).
 const judge=(set,need)=>{let ev=evaluate(take,groups,set);tick();ev.robust=need&&!need(ev)?-Infinity:ev.score+others.reduce((t,o)=>t+evaluate(o,groups,set).score,0);return ev}
 let bestEv=judge(best)
 const before=summary(bestEv),beforeScore=bestEv.score
 // A change has to win clearly (at least one note over all versions), must not make this take itself worse, and
 // may not lose a note that was heard: trading heard notes for fewer extras fits one take and hurts the next piece.
 // (For the same reason the knob for a second key struck with the first only loosens.)
 const holds=ev=>ev.score>=bestEv.score&&ev.align.matched>=bestEv.align.matched
 const tryset=set=>{let ev=judge(set,holds);if(holds(ev)&&ev.robust>=bestEv.robust+1){best=set;bestEv=ev;return true}return false}
 // 1. Tuning: the semitone-fold candidates, then a fine estimate from isolated notes.
 for(let t of tuneCandidates(foldTune(take),best.tune))if(Math.abs(1200*Math.log2(t/best.tune))>4)tryset({...best,tune:t})
 let cents=estimateTune(take,isolatedNotes(groups,bestEv),best.tune)
 // A measurement, not a fit: keep it unless it makes the take worse.
 if(cents!=null&&Math.abs(cents)>4){let set={...best,tune:best.tune*2**(cents/1200)},ev=judge(set,e=>e.score>=bestEv.score);if(ev.score>=bestEv.score&&ev.robust>=bestEv.robust){best=set;bestEv=ev}}
 // 2. Fingerprints of the keys in this take.
 let learned=learnProfiles(take,isolatedNotes(groups,bestEv))
 if(Object.keys(learned).length)tryset({...best,profiles:{...best.profiles,...learned}})
 // 3. Knobs, one at a time, two rounds. A knob leaves its value only for a strict gain.
 for(let round=0;round<2;round++){
 let moved=false
 for(let k of CAL_KNOBS){
 for(let v of CAL_VALUES[k]||CAL_DEFAULT_VALUES){
 if(Date.now()-t0>budget)break
 if(v===best.knobs[k])continue
 if(tryset({...best,knobs:{...best.knobs,[k]:v}}))moved=true
 }}
 if(!moved||Date.now()-t0>budget)break
 }
 progress(1)
 const problems=[...new Set(bestEv.align.missed.map(m=>groups[m.g].bar))].sort((a,b)=>a-b)
 return {before,after:summary(bestEv),improved:bestEv.score>beforeScore,score:bestEv.score,beforeScore,
 settings:{tune:Math.round(best.tune*100)/100,knobs:best.knobs,profiles:best.profiles},problems,ms:Date.now()-t0,runs}
}
