// Piece model. Every piece the studio can play is an object with the same interface:
// measures, beats, ticks and events(first,last,hand,mode). ABC pieces are parsed and
// sequenced by abcjs (repeats, ties, key signatures, tuplets); this file only adapts that
// output. The Moonlight opening is the hand-drawn legacy piece from music.js.
const LIBRARY=[],WHOLE=48,MIC_RANGE=[28,96]
// Browser: global from vendor/abcjs-basic-min.js. Node tests assign globalThis.ABCJS first.
const abcLib=()=>globalThis.ABCJS

// Shared helpers for any piece with measures[] = [{start,len}] and beatTicks.
function pieceTools(p){
 p.end=p.measures.length?p.measures.at(-1).start+p.measures.at(-1).len:0
 p.measureStart=m=>m>=p.measures.length?p.end:p.measures[Math.max(0,m)].start
 p.measureOf=t=>{let m=0;while(m<p.measures.length-1&&p.measures[m+1].start<=t)m++;return m}
 p.beatOf=t=>{
 let m=p.measureOf(t),M=p.measures[m],into=t-M.start,beats=Math.max(1,Math.round(M.len/p.beatTicks))
 // A pickup bar counts its beats from the end so the downbeat after it is beat 1.
 if(M.len<p.barTicks&&m===0)into+=p.barTicks-M.len,beats=Math.round(p.barTicks/p.beatTicks)
 let beat=Math.floor(into/p.beatTicks)
 return {m,beat,beats,sub:into-beat*p.beatTicks}
 }
 p.isBeat=t=>p.beatOf(t).sub===0
 p.isDownbeat=t=>{let b=p.beatOf(t);return b.sub===0&&b.beat===0}
 return p
}

function legacyPiece(){
 const p={id:'moonlight-4',legacy:true,pv:1,collection:'beethoven',title:'Moonlight Sonata, I (mm. 1–4)',he:'סונטת אור הירח · פתיחה',
 composer:'בטהובן',kicker:'בטהובן   /   סונטה מס׳ 14   ·   Op. 27, No. 2',sub:'פרק ראשון · Adagio sostenuto · דו דיאז מינור',
 bpm:40,bpmRange:[25,84],beatTicks:3,barTicks:12,voices:['R','L'],
 measures:[0,1,2,3].map(m=>({start:m*12,len:12}))}
 pieceTools(p)
 p.events=(first,last,hand,mode)=>events(first,last,hand,mode)
 p.hands=['R','L']
 return p
}

function noteRange(list){let a=list.map(e=>e.n).filter(Boolean);return a.length?[Math.min(...a),Math.max(...a)]:[60,72]}

// Build the app model of an ABC piece. def: {id, abc, voices?, dc?, ...}.
function buildPiece(def){
 const A=abcLib(),tune=A.parseOnly(def.abc)[0]
 const voices=def.voices||['R','L']
 const audio=tune.setUpAudio({})
 const fingers={}
 for(const line of tune.lines)for(const staff of line.staff||[])for(const voice of staff.voices)for(const el of voice)
 if(el.el_type==='note'){
 // Fingering is written as an annotation ("^3" / "_3") or a decoration (!3!).
 // A chord may carry one number per key, written top to bottom.
 const f=(el.chord||[]).flatMap(c=>String(c.name).split('\n')).concat(el.decoration||[]).filter(d=>/^[1-5]$/.test(d)).map(Number)
 if(f.length)fingers[el.startChar]=f
 }
 let notes=[]
 audio.tracks.forEach((track,i)=>{
 const h=voices[i]||'A'
 for(const e of track)if(e.cmd==='note')notes.push({n:e.pitch,t:Math.round(e.start*WHOLE),d:Math.max(1,Math.round(e.duration*WHOLE)),h,src:e.startChar})
 })
 // An octave sign (8va) is written as [r:8va(] ... [r:8va)] around the notes (an ABC remark,
 // which abcjs ignores): they are shown as printed and played an octave higher.
 const ottava=[]
 def.abc.replace(/\[r:8va([()])\]/g,(m,s,i)=>{if(s==='(')ottava.push([i,Infinity]);else if(ottava.length)ottava.at(-1)[1]=i;return m})
 // Grace notes have no source position: they go with the note they lead into.
 const at=e=>e.src??notes.filter(o=>o.h===e.h&&o.src!=null&&o.t>=e.t).sort((x,y)=>x.t-y.t)[0]?.src
 if(ottava.length)notes.filter(e=>ottava.some(([a,b])=>at(e)>a&&at(e)<b)).forEach(e=>e.n+=12)
 // Give each key of a chord its own finger: the numbers go from the highest key down.
 const bySrc={}
 for(const e of notes)if(fingers[e.src]){const k=e.h+e.src+'@'+e.t;(bySrc[k]=bySrc[k]||[]).push(e)}  // one group per chord per pass (a repeat plays it again)
 for(const k in bySrc){const g=bySrc[k].sort((a,b)=>b.n-a.n),f=fingers[g[0].src]
  if(f.length===g.length)g.forEach((e,i)=>e.f=f[i]);else g[0].f=f[0]}
 const meter=tune.getMeterFraction(),barTicks=Math.round(meter.num/meter.den*WHOLE)
 const pickupTicks=Math.round(tune.getPickupLength()*WHOLE)
 const tempo=tune.metaText.tempo
 const beatTicks=tempo&&tempo.duration?Math.round(tempo.duration.reduce((a,b)=>a+b,0)*WHOLE):meter.den===8&&meter.num%3===0?18:WHOLE/meter.den
 let length=Math.max(0,...notes.map(e=>e.t+e.d))
 const measures=[]
 let s=0
 if(pickupTicks>0){measures.push({start:0,len:pickupTicks});s=pickupTicks}
 while(s<length-1e-9){measures.push({start:s,len:barTicks});s+=barTicks}
 // D.C. al Fine: replay from the start up to the end of measure dc.fine (0-based, inclusive).
 // D.S. al Fine: dc.from is the measure with the sign; dc.part ends at a fraction of the Fine measure (Fine mid-bar).
 if(def.dc){
 const F=measures[def.dc.fine],stop=F.start+Math.round(F.len*(def.dc.part||1)),start=measures[def.dc.from||0].start,shift=s-start
 notes=notes.concat(notes.filter(e=>e.t>=start&&e.t<stop).map(e=>({...e,t:e.t+shift,d:Math.min(e.d,stop-e.t)})))
 for(const M of measures.filter(M=>M.start>=start&&M.start<stop))measures.push({start:M.start+shift,len:Math.min(M.len,stop-M.start)})
 }
 // The same key written twice at the same moment in one hand (melody doubled in the accompaniment) is one key press.
 const once=new Map()
 notes=notes.filter(e=>{const k=e.h+e.n+'@'+e.t,o=once.get(k);if(!o){once.set(k,e);return true}o.d=Math.max(o.d,e.d);(o.also||(o.also=[])).push(e.src);return false})
 notes.sort((a,b)=>a.t-b.t||a.n-b.n)
 notes.forEach((e,i)=>e.id=i)
 const p=Object.assign({pv:1,bpmRange:[40,120]},def,{voices,notes,barTicks,pickupTicks,beatTicks,meter,measures,legacy:false})
 p.bpm=def.bpm||(tempo&&tempo.bpm)||60
 pieceTools(p)
 p.hands=['R','L'].filter(h=>notes.some(e=>e.h===h))
 p.accomp=(first,last)=>{const a=p.measureStart(first),b=p.measureStart(last+1);return notes.filter(e=>e.h==='A'&&e.t>=a&&e.t<b).map(e=>({...e}))}
 p.events=(first,last,hand,mode)=>{
 const a=p.measureStart(first),b=p.measureStart(last+1)
 let list=notes.filter(e=>e.h!=='A'&&e.t>=a&&e.t<b&&(hand==='both'||e.h===hand)).map(e=>({...e}))
 if(mode==='tap'){
 const times=[...new Set(list.map(e=>e.t))].sort((x,y)=>x-y)
 list=times.map((t,i)=>({n:0,t,d:(times[i+1]??b)-t,h:'T',src:list.find(e=>e.t===t).src}))
 }
 return list.sort((x,y)=>x.t-y.t||x.n-y.n)
 }
 p.range=hand=>noteRange(notes.filter(e=>e.h!=='A'&&(hand==='both'||!hand||e.h===hand)))
 return p
}

// Check an ABC def: every bar of every voice fills the meter (pickup and last bar may be
// short), abcjs reports no warnings, voice count matches. Returns a list of problems.
function validatePiece(def){
 const A=abcLib(),problems=[],tune=A.parseOnly(def.abc)[0]
 if(tune.warnings)problems.push(...tune.warnings.map(w=>w.replace(/<[^>]+>/g,'')))
 const meter=tune.getMeterFraction(),bar=meter.num/meter.den
 const sums={}
 let lineNo=0
 for(const line of tune.lines){
 if(!line.staff)continue
 line.staff.forEach((staff,si)=>staff.voices.forEach((voice,vi)=>{
 const key=si+'.'+vi,acc=(sums[key]??=[[]]);let cur=acc.at(-1),mult=1,left=0
 for(const el of voice){
 if(el.el_type==='bar'){if(cur.length)acc.push(cur=[]);continue}
 if(el.el_type!=='note'||el.duration==null)continue
 if(el.startTriplet){mult=el.tripletMultiplier;left=el.startTriplet}
 cur.push(el.duration*(left>0?mult:1))
 if(left>0)left--
 if(el.endTriplet)left=0
 }
 }))
 lineNo++
 }
 const keys=Object.keys(sums)
 const voiceCount=def.voices?def.voices.length:2
 if(keys.length!==voiceCount)problems.push('voices: abc has '+keys.length+', def says '+voiceCount)
 for(const k of keys){
 const bars=sums[k].filter(b=>b.length).map(b=>b.reduce((x,y)=>x+y,0))
 bars.forEach((len,i)=>{
 if(Math.abs(len-bar)<1e-6)return
 if((i===0||i===bars.length-1)&&len<bar)return
 problems.push('voice '+k+' bar '+(i+1)+': '+(+(len/bar*meter.num).toFixed(3))+'/'+meter.num)
 })
 }
 if(!keys.length)problems.push('no music')
 if(keys.length){
 const lens=keys.map(k=>sums[k].filter(b=>b.length).length)
 if(new Set(lens).size>1)problems.push('voices have different bar counts: '+lens.join(','))
 }
 return problems
}
if(typeof module!=='undefined')module.exports={LIBRARY,buildPiece,validatePiece,legacyPiece,pieceTools,MIC_RANGE,WHOLE}
