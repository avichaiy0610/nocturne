// Piano onset tracker. PCM stays in the audio graph and a short rolling window.
const PITCH=n=>440*2**((n-69)/12)
const SIZE=4096,WIN=2048,NB=900
// Detector knobs: multipliers on the tuned constants. All 1 = the default detector. Set by auto-calibration.
const TOP_KEY=96
const KNOBS={sense:1,rise:1,top:1,second:1,bass:1,thud:1,bassRise:1,soft:1}
function norm(a){let s=0;for(let v of a)s+=v*v;s=Math.sqrt(s)||1;for(let i=0;i<a.length;i++)a[i]/=s;return a}
const windowFn=Float32Array.from({length:WIN},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/WIN))
function spectrum(data){
 let r=new Float32Array(SIZE),q=new Float32Array(SIZE)
 for(let i=0,j=0;i<WIN;i++){
  r[j]=data[i]*windowFn[i]
  let bit=SIZE>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit
 }
 for(let k=2;k<=SIZE;k*=2){
 let a=Math.cos(2*Math.PI/k),b=-Math.sin(2*Math.PI/k)
 for(let j=0;j<SIZE;j+=k){
 let c=1,s=0
 for(let l=j;l<j+k/2;l++){
 let m=l+k/2,x=r[m]*c-q[m]*s,y=r[m]*s+q[m]*c
 r[m]=r[l]-x;q[m]=q[l]-y;r[l]+=x;q[l]+=y
 let t=c*a-s*b;s=s*a+c*b;c=t
 }}}
 let v=new Float32Array(NB)
 for(let i=6;i<NB;i++)v[i]=Math.hypot(r[i],q[i])
 return v
}
function features(v,hz){
 let out=new Float32Array(NB)
 for(let i=8;i<NB-3;i++){
 let w=v[i]+.54*(v[i-1]+v[i+1])+.17*(v[i-2]+v[i+2])
 out[i]=Math.pow(w,.76)*Math.min(1,(i*hz/80)**2)
 }
 return out
}
function dictionary(hz,profiles,tune){
 let dict=[]
 function add(n,a,type){
 norm(a);let j=[],w=[]
 for(let i=0;i<NB;i++)if(a[i]>.016){j.push(i);w.push(a[i])}
 dict.push({n,j,w,type})
 }
 for(let n=28;n<=79;n++){
 let f=PITCH(n)*tune/440
 for(let kind=0;kind<2;kind++){
 let a=new Float32Array(NB)
 for(let h=1;h*f<hz*(NB-5)&&h<=Math.min(18,1700/f+2);h++){
 let x=f*h/hz*(1+.000065*h*h),width=Math.hypot(1.47,x*.008)
 let amp=kind===0?h**(-.95):h**(-.39)*Math.min(1,(h*f/145)**1.6)
 for(let i=Math.max(0,Math.floor(x-width*3));i<Math.min(NB,x+width*3);i++)a[i]+=amp*Math.exp(-.5*((i-x)/width)**2)
 }
 add(n,a,kind)}
 if(profiles[n]?.length===NB)add(n,Float32Array.from(profiles[n]),2)
 }
 return dict
}
function fit(v,dict,profiles){
 let a=v.slice(),p=new Float32Array(90),confidence=new Float32Array(90),power=0
 for(let i=0;i<NB;i++)power+=v[i]**2
 power=Math.sqrt(power)
 if(!power)return {p,confidence,power}
 for(let round=0;round<6;round++){
 let best=0,b=null,raw=0
 for(let d of dict){
 let s=0;for(let l=0;l<d.j.length;l++)s+=d.w[l]*a[d.j[l]]
 let weighted=s*(d.type===2?1.10:profiles[d.n]?.length?.92:1)
 if(weighted>best){best=weighted;b=d;raw=s}
 }
 if(!b||raw<power*.115)break
 p[b.n]+=raw;confidence[b.n]=Math.max(confidence[b.n],raw/power)
 for(let i=0;i<b.j.length;i++){let k=b.j[i];a[k]=Math.max(0,a[k]-b.w[i]*raw*.95)}
 }
 return {p,confidence,power}
}
function dot(a,b){
 let v=0;for(let i=0;i<NB;i++)v+=a[i]*b[i]
 return v
}
// Project out the bass fundamental and the simultaneous treble note.
// The remaining upper-octave signature must contribute independently.
function upperResidual(low,high,right){
 let u=dot(low,right),x=dot(high,low),y=dot(high,right),den=1-u*u
 if(den<.01)return null
 let l=(x-u*y)/den,r=(y-u*x)/den
 let residue=high.map((v,i)=>v-l*low[i]-r*right[i])
 let scale=dot(residue,high)
 return scale>.08?residue.map(v=>v/scale):null
}
class Ear{
 constructor(sr,profiles={},tune=440,opts={}){
 this.knobs={...KNOBS,...opts.knobs};this.strike=opts.strike??tune!==440
 this.tune=tune;this.step=Math.max(1,Math.round(sr/11500));this.rate=sr/this.step;this.hz=this.rate/SIZE;this.profiles={...(typeof bank!=='undefined'&&!this.strike&&tune===440?bank[this.rate]:{}),...profiles};this.dict=dictionary(this.hz,this.profiles,tune)
 this.pairs={};this.octaveTest={}
 for(let n of [30,32,33,35,37])if(this.profiles[n]&&this.profiles[n+12]){
 let lo=norm(Float32Array.from(this.profiles[n])),hi=norm(Float32Array.from(this.profiles[n+12]))
 this.pairs[n]=[lo,hi,norm(lo.map((x,i)=>Math.hypot(x,hi[i])))]
 let right=this.profiles[({37:56,35:56,33:57,30:57,32:56})[n]]
 if(right)this.octaveTest[n]=upperResidual(lo,hi,norm(Float32Array.from(right)))
 }
 this.buf=new Float32Array(WIN);this.len=0;this.noise=.0003;this.reset()
 }
 setRoom(frames,sensitivity=1){
 const clean=frames.filter(o=>o.raw?.length===NB)
 if(clean.length<5)return
 this.room=new Float32Array(NB)
 const q=Math.floor(clean.length*.35)
 for(let i=0;i<NB;i++){
 let col=clean.map(o=>o.raw[i]).sort((a,b)=>a-b)
 this.room[i]=col[q]
 }
 let rms=clean.map(o=>o.rms).sort((a,b)=>a-b)[q]
 this.baseline=rms
 this.setSensitivity(sensitivity)
 this.reset()
 }
 setSensitivity(k){
 this.sensitivity=k
 this.noise=Math.max(.000012,Math.min(.001,(this.baseline??.00015)*1.55))*k
 }
 reset(){this.bass=this.strike?new BassTracker(this.hz,this.tune,this.knobs):null;this.strikes=this.strike?new StrikeTracker(this.hz,this.tune,this.profiles,this.knobs):null;this.trail=[];this.stable={};this.buf.fill(0);this.len=0;this.sum=0;this.k=0;this.prev=new Float32Array(90);this.last=new Float64Array(90).fill(-1e4);this.cand={};this.seq=[];this.pairQueue=[];this.opened=Infinity;this.held=[]}
 push(data,end,cb){
 let sr=this.rate*this.step
 for(let i=0;i<data.length;i++){
 this.sum+=data[i];if(++this.k<this.step)continue
 this.buf[this.len++]=this.sum/this.k;this.sum=0;this.k=0
 if(this.len===WIN){
 let ms=end-(data.length-i-1)*1000/sr
 let res=this.analyze(ms);this.buf.copyWithin(0,256);this.len-=256;cb(res)
 }
 }}
 // Spectra of a whole take, computed once, for replaying it many times with different settings.
 static frames(pcm,sr){
 let step=Math.max(1,Math.round(sr/11500)),buf=new Float32Array(WIN),len=0,sum=0,k=0,out=[],end=pcm.length*1000/sr
 for(let i=0;i<pcm.length;i++){
 sum+=pcm[i];if(++k<step)continue
 buf[len++]=sum/k;sum=0;k=0
 if(len===WIN){
 let rms=0;for(let j=WIN-512;j<WIN;j++)rms+=buf[j]**2
 out.push({ms:end-(pcm.length-i-1)*1000/sr,rms:Math.sqrt(rms/512),raw:spectrum(buf)})
 buf.copyWithin(0,256);len-=256
 }}
 return out
 }
 // A low key alone sends its upper partials (an octave, a twelfth, two octaves... up) into the treble, where they read
 // as keys (C♯2 + C♯3 alone was heard with C♯4 and G♯3). The bass decides later than the treble, so treble
 // onsets are held back for a moment. One that is a partial of a bass key struck with it is kept, with a low
 // confidence: it still counts when it is the note the player should play (the G♯3 that starts the Moonlight
 // triplets over the C♯ octave), and is otherwise not shown and not marked as a wrong note. (The bass decides up to
 // about 90 ms after the treble, so treble onsets wait 110 ms.)
 merge(right,bass,at){
 for(let o of right)this.held.push({o,until:at+110})
 this.lows=[...(this.lows||[]).filter(b=>at-b.at<300),...bass]
 for(let b of this.lows)for(let h of this.held)if(Math.abs(h.o.at-b.at)<120&&[12,19,24,28,31,34,36].includes(h.o.n-b.n)){h.o.rel=Math.min(h.o.rel,.4);h.o.partial=true}
 let out=this.held.filter(h=>h.until<=at).map(h=>h.o)
 this.held=this.held.filter(h=>h.until>at)
 return [...out,...bass]
 }
 // fast: only the onsets of the tuned path (StrikeTracker and BassTracker), which is all calibration scores.
 replay(frames,cb,fast){for(let f of frames)cb(this.analyze(f.ms,f,fast))}
 analyze(ms,pre,fast){
 let rms=0
 if(pre)rms=pre.rms;else{for(let i=WIN-512;i<WIN;i++)rms+=this.buf[i]**2;rms=Math.sqrt(rms/512)}
 let raw=pre?pre.raw:spectrum(this.buf),filtered=raw
 let open=rms>this.noise
 if(this.room){
 // Preserve quiet attacks over narrow-band hum. Ignore isolated noisy bins.
 filtered=new Float32Array(NB)
 let factor=Math.sqrt(this.sensitivity||1),peaks=0,largest=0
 for(let i=9;i<NB-1;i++){
 let floor=this.room[i]
 let reduction=Math.min(floor*2.75,floor+.024)
 let a=Math.max(0,raw[i]-reduction*Math.min(1.35,factor))
 filtered[i]=a
 if(i<550&&raw[i]>Math.max(.0025*factor,floor*(1+3.9*factor))&&a>.002*factor){
 peaks++;largest=Math.max(largest,a)
 }}
 open=peaks>=3&&largest>.0035*factor
 }
 if(!open)this.opened=Infinity;else if(this.opened===Infinity)this.opened=ms
 if(fast&&this.strikes){
 let at=ms-WIN*500/this.rate;this.bass.trebleAt=this.strikes.last
 let bass=this.bass.step(filtered,at,open),right=this.strikes.step(filtered,at,open).filter(a=>a.n>=51)
 return {ms,rms,at,raw,open,onsets:this.merge(right,bass,at)}
 }
 let v=features(filtered,this.hz)
  let {p,confidence,power}=fit(v,this.dict,this.profiles)
 let found=[],onsets=[],at=ms-WIN*500/this.rate
 this.seq.push(p)
 if(this.seq.length>8)this.seq.shift()
 for(let n=28;n<80;n++){
 let rel=confidence[n],amp=p[n],profile=this.profiles[n],min=profile?.155:(n<51?.24:.21)
 let valid=ms-this.opened>=(n<51?85:21)&&rel>min&&open&&amp>.008
 if(valid)found.push(n)
 let prior=this.seq.length>=5?this.seq[this.seq.length-5][n]:0
 let c=this.cand[n]
 if(valid&&at-this.last[n]>(n<51?650:235)&&amp>prior*1.55&&(!c||amp>c.max*1.6)){
 if(!c)c=this.cand[n]={at,max:amp,frames:0,rel:0}
 }
 if(c){
 if(valid){c.frames++;c.rel=Math.max(c.rel,rel);c.max=Math.max(amp,c.max)}
 if(at-c.at>69){
 let strong=c.rel>(profile?(n<51?.41:.32):(n<51?.53:.41))
 if(c.frames>=3&&strong&&(amp>c.max*.26||n>51&&c.rel>.35&&at-c.at<110)){
 let t=c.at+(n<51?-6:35)
 onsets.push({n,at:t,rel:c.rel,amp:c.max});this.last[n]=at
 }
 delete this.cand[n]
 }}
 }
 // Test both partial series against the single-pitch alternatives over multiple frames.
 for(let hit of onsets){
 let n=hit.n>40?hit.n-12:hit.n
 if(this.pairs[n]&&!this.pairQueue.some(q=>q.n===n))this.pairQueue.push({n,t:hit.at,votes:0})
 }
 for(let q of this.pairQueue){
 let n=q.n
 if(at-q.t<78||power<.001||!open)continue
 let [a,b,c]=this.pairs[n].map(profile=>{
 let y=0;for(let i=0;i<NB;i++)y+=profile[i]*v[i]
 return y/power})
 let independent=!this.octaveTest[n]||dot(this.octaveTest[n],v)/power>.125
 if(independent&&c>.77&&c>Math.max(a,b)+.019&&a>.62&&b>.58)q.votes++
 if(q.votes>=2){
 for(let k of [n,n+12])if(at-this.last[k]>580){
 this.last[k]=at;delete this.cand[k]
 onsets.push({n:k,at:q.t,rel:Math.min(.62,c*.65),amp:power*.45})
 }
 q.done=true
 }}
 this.pairQueue=this.pairQueue.filter(q=>!q.done&&at-q.t<230)
 found.sort((a,b)=>p[b]-p[a]);onsets.sort((a,b)=>b.amp-a.amp)
 // A sustained, stable pitch is evidence even without a sharp onset.
 let evidence=this.track(filtered,at,open,power,confidence,p,onsets)
 if(this.strikes){
 this.bass.trebleAt=this.strikes.last
 let bass=this.bass.step(filtered,at,open)
 let right=this.strikes.step(filtered,at,open).filter(a=>a.n>=51)
 onsets=this.merge(right,bass,at)
 }
 return {ms,rms,at,raw,open,found:found.slice(0,4),onsets,v,p,power,confidence,evidence}
 }
 track(bins,t,open,power,confidence,p,onsets){
 let recent=this.trail[0]
 this.trail.push(bins)
 if(this.trail.length>5)this.trail.shift()
 if(!open){this.stable={};return []}
 const peaks=[]
 let max=0
 for(let i=14;i<NB-2;i++){
 let a=bins[i]
 if(a<.001||a<bins[i-1]||a<=bins[i+1])continue
 let shift=.5*(bins[i-1]-bins[i+1])/(bins[i-1]+bins[i+1]-2*a)
 let f=(i+shift)*this.hz
 if(f<48||f>2150)continue
 max=Math.max(max,a)
 let prior=recent?Math.max(recent[i],recent[i-1],recent[i+1]):0
 peaks.push({a,f,change:Math.max(0,a-prior*1.06)})
 }
 const evidence=[],seen=new Set()
 for(let base of peaks){
 if(base.a<.045*max)continue
 let n=Math.round(69+12*Math.log2(base.f/this.tune))
 if(n<29||n>79||Math.abs(Math.log2(base.f/PITCH(n)*440/this.tune)*1200)>42)continue
 let harmonics=0,weight=base.a,flux=base.change,sub=0
 for(let peak of peaks){
 if(peak.a<max*.031||peak===base)continue
 let h=peak.f/base.f
 if(h>1.5&&h<9.5&&Math.abs(h-Math.round(h))<Math.max(.025,h*.012)){
 harmonics++;weight+=peak.a*.75;flux+=peak.change*.75
 }
 if(h<.7&&Math.abs(1/h-Math.round(1/h))<.045&&1/h<6.1)sub=Math.max(sub,peak.a)
 }
 if(sub>base.a*.28&&confidence[n]<.35)continue
 if(base.a<max*.15&&harmonics<2||harmonics===0&&base.a<max*.67)continue
 seen.add(n)
 let row=this.stable[n]??={since:t,count:0,flux:0,peak:0,conf:0}
 row.count++;row.flux=Math.max(row.flux,flux);row.peak=Math.max(row.peak,weight)
 row.conf=Math.max(row.conf,confidence[n])
 if(row.count<3)continue
 let rise=row.flux/row.peak
 let strong=weight>max*.52&&(harmonics>=1||base.a>max*.89)
 if(strong||confidence[n]>.26)evidence.push({n,level:weight,frequency:base.f,since:row.since,rel:row.conf})
 if(n>=51&&row.count>=4&&t-this.last[n]>380&&row.since>this.last[n]+80&&rise>.29&&strong&&
  (row.conf>.22||base.a>max*.85&&harmonics>=1)&&!this.cand[n]){
 this.last[n]=t
 onsets.push({n,at:row.since+12,rel:Math.min(.81,Math.max(.49,row.conf)),amp:Math.max(p[n],power*.25),stable:true})
 }}
 for(let n of Object.keys(this.stable))if(!seen.has(+n))delete this.stable[n]
 return evidence.sort((a,b)=>b.level-a.level)
 }
}

// Group attacks by score position, without waiting for every overtone of a bass octave.
// A missed voice is never manufactured as a hit.
class DuetFollower{
 constructor(){this.pending=null;this.hushUntil=-Infinity;this.lastChord=-Infinity;this.latest=-Infinity}
 route(list,pos,a){
 let here=list.filter(e=>e.t===pos), hit=here.filter(e=>e.hit),open=here.filter(e=>!e.hit&&!e.unsure)
 if(!open.length)return {kind:'ignore'}
 if(a.at<this.hushUntil&&a.n<51)return {kind:'ignore'}
 let last=Math.max(-Infinity,...hit.map(e=>e.time))
 let expected=open.some(e=>e.n===a.n)
 if(expected){
 if(a.at-this.latest<115&&here.length===1)return {kind:'ignore'}
 if(here.length===3)this.lastChord=a.at
 this.pending=null;this.latest=Math.max(a.at,this.latest)
 return {kind:'hit'}
 }
 if(here.some(e=>e.n===a.n)||a.at-last<130||a.at-this.latest<122)return {kind:'ignore'}
 if(a.n<51&&(a.at-this.lastChord<1750||here.length===1&&list.some(e=>e.hit&&e.n===a.n&&a.at-e.time<6500)))return {kind:'ignore'}
 if(a.rel<.34)return {kind:'ignore'}
 let next=list.find(e=>e.h==='R'&&e.t===pos+1)
 if(next&&next.n===a.n){
 if(here.length>1&&hit.length&&a.at-last>135){
 this.hushUntil=a.at+110;this.latest=a.at;this.pending=null
 return {kind:'follow',skip:open,hits:[a]}
 }
 // Require two distinct consecutive pitches to recover a completely missed onset.
 if(a.rel>.4)this.pending={event:a,pos}
 return {kind:'pending'}
 }
 let p=this.pending
 if(p&&pos===p.pos&&a.at-p.event.at>=135&&a.at-p.event.at<2050&&a.rel>=.40&&
 list.some(e=>e.h==='R'&&e.t===pos+2&&e.n===a.n)&&list.filter(e=>e.t===pos+1).length===1){
 this.latest=a.at;this.pending=null
 return {kind:'follow',skip:open,hits:[p.event,a]}
 }
 return {kind:'wrong'}
 }
}

// A piano envelope tracker. Use the change in the harmonic spectrum at
// each attack, so a sustained bass has less influence on treble estimates.
class StrikeTracker{
 constructor(hz,tune,profiles,knobs){
 this.k=knobs||KNOBS
 this.learned=Object.entries(profiles).filter(([n,v])=>v.length===NB).map(([n,v])=>[+n,norm(Float32Array.from(v))])
 this.hz=hz;this.tune=tune;this.frames=[];this.last=-1e4
 }
 step(bins,at,open){
 let f=this.frames,prior=f.at(-4)?.bins
 let rise=0,total=0,energy=0
 for(let i=18;i<570;i++){
 let x=bins[i],y=prior?.[i]||0
 energy+=x*x;total+=Math.sqrt(x)
 rise+=Math.max(0,Math.sqrt(x)-1.08*Math.sqrt(y))
 }
 // Keys above G♯6 have their fundamental above this band: their attack is measured from 1.67 to 2.5 kHz apart.
 let hr=0,ht=0
 for(let i=570;i<NB-30;i++){let x=bins[i],y=prior?.[i]||0;ht+=Math.sqrt(x);hr+=Math.max(0,Math.sqrt(x)-1.08*Math.sqrt(y))}
 f.push({at,bins,rise,total,energy,open,hr,ht})
 if(f.length>18)f.shift()
 if(f.length<6)return []
 let late=this.partner(at,bins)
 if(late.length)return late
 let k=f.length-5,hit=f[k]
 let main=hit.rise>=hit.total*.16*this.k.rise&&hit.rise>=.45*this.k.rise,high=!main&&hit.hr>=hit.ht*.16*this.k.rise&&hit.hr>=.45*this.k.rise
 // Smaller attacks are kept too (a key struck just before a louder one is hidden from the main analysis): their
 // rise feeds evidence() only, never the free detector.
 if(hit.open&&(main||high)&&f[k+1]&&!(this.attacks||[]).some(a=>Math.abs(a.at-hit.at+2)<30)){
 let pre=f[Math.max(0,k-5)].bins,post=f.slice(k+1,k+4),d=new Float32Array(NB),m=0
 for(let i=10;i<NB;i++){let x=0;for(let q of post)x+=q.bins[i];x/=post.length;d[i]=Math.max(0,x-1.14*pre[i]);if(d[i]>m)m=d[i]}
 this.attacks=[...(this.attacks||[]).filter(a=>hit.at-a.at<600),{at:hit.at-2,delta:d,mx:m}]
 }
 // The other hand often lands 0.1–0.17 s after the first: such an attack may only add keys not just reported.
 let soon=hit.at-this.last<173
 if(!hit.open||hit.at-this.last<100||!main&&!high)return []
 if(f.slice(Math.max(0,k-4)).some(v=>main?v.rise>hit.rise:v.hr>hit.hr))return []
 let before=f[Math.max(0,k-5)].bins,after=f.slice(-3)
 let delta=new Float32Array(NB),mx=0,avg=new Float32Array(NB)
 for(let i=10;i<NB;i++){
 let x=(after[0].bins[i]+after[1].bins[i]+after[2].bins[i])/3
 avg[i]=x;delta[i]=Math.max(0,x-1.14*before[i])
 mx=Math.max(mx,delta[i])
 }
 // Every attack is kept for evidence(): the practice screen asks whether the keys it expects rose in it.
 this.attack={at:hit.at-2,delta,mx,avg,before,early:f[Math.max(0,k-9)].bins,seq:(this.attack?.seq||0)+1}
 if(mx<.014)return []
 if(mx<.105*Math.sqrt(hit.energy)&&hit.energy<f[k-2].energy)return []
 // soft: how quiet a new key may be next to keys still ringing (a soft G5 over a held C4).
 this.loud=Math.max((this.loud||0)*Math.exp(-(at-(this.loudAt||at))/1950),mx);this.loudAt=at;if(mx<this.loud*.104*this.k.soft)return []
 let tone=(freq)=>{
 let center=freq/this.hz,span=Math.max(1.8,.013*center),val=0
 for(let i=Math.max(1,Math.floor(center-span));i<Math.min(NB-1,center+span+1);i++){
 let amp=delta[i]
 if(amp<delta[i-1]||amp<=delta[i+1])continue
 let frac=.5*(delta[i-1]-delta[i+1])/(delta[i-1]+delta[i+1]-2*amp)
 let diff=Math.abs(i+frac-center)/span
 if(diff<1.3)val=Math.max(val,amp/mx*Math.exp(-1.3*diff*diff))
 }
 return val
 }
 let partials=n=>Array.from({length:10},(_,j)=>tone(PITCH(n)*this.tune/440*(j+1)*(1+.00009*(j+1)**2)))
 let newEnergy=0,level=0
 for(let i=9;i<NB;i++){newEnergy+=delta[i]**2;level+=after[2].bins[i]**2}
 if(newEnergy<.175*this.k.soft*level&&level<f[k-2].energy*.78)return []
 if(newEnergy<.066*this.k.soft*level||newEnergy>20*mx*mx)return []
 let pitches=[]
 for(let n=28;n<=TOP_KEY;n++){
 let h=partials(n)
 pitches[n]=h
 }
 let bass=[],right=[]
 for(let n=28;n<=40;n++){
 let h=pitches[n],odd=h[2]+h[4]+h[6]+h[8],even=h[1]+h[3]+h[5]
 let score=odd+even*.6+h[0]
 if(odd>.135&&even>.17&&h[1]>.09&&h[2]>.075&&(h[0]>.09||[h[2],h[4],h[6],h[8]].filter(x=>x>.052).length>=2))bass.push({n,score,h})
 }
 bass.sort((a,b)=>b.score-a.score)
 let low=bass[0]
 // Up to C7. F5 and G5 were heard an octave low before; above E6 the second partial is past 2.6 kHz, where the
 // spectrum ends, so those keys rely on a clear fundamental alone.
 for(let n=51;n<=TOP_KEY;n++){
 let h=pitches[n],score=h[0]+.74*h[1]+.59*h[2]+.43*h[3]+.39*h[4]
 if(n===57&&h[0]>.15)score+=h[1]*.45  // A3 (Moonlight); not when its own fundamental is absent (an A4 read as A3)
 if(h[0]<.09&&!(h[1]>.28&&(h[2]>.045||h[3]>.055)))continue
 right.push({n,score,h})
 }
 right.sort((a,b)=>b.score-a.score)
 // An attack heard only above 1.67 kHz can only be a high key (C6 and up).
 if(high)right=right.filter(c=>c.n>=84)
 if(low)for(let candidate of right){
 // Suppress bass overtones that coincide with a treble fundamental.
 let ratio=2**((candidate.n-low.n)/12)
 if(Math.abs(ratio-Math.round(ratio))<.03&&ratio>=4)candidate.score*=.7
 }
 right.sort((a,b)=>b.score-a.score)
 let top=right[0],alias=null
 // A key an octave below the true one wins when its second partial is the new key's fundamental (G5 struck while
 // C4 rings was heard as G4). A real lower key shows its own fundamental or third partial in the attack.
 if(top&&top.n>=52){let up=right.find(c=>c.n===top.n+12);if(up&&top.h[0]<.45*top.h[1]&&top.h[2]<.08&&up.h[0]>.75*top.h[1]){alias=top;top=up}}
 // Above G5 the reverse also happens: the second, third or fourth partial of a key played lower rises faster than its
 // fundamental (a D5 heard as A6). A high key wins only when no key that it could be a partial of rose with it.
 // A second key above G5 has no partials inside the spectrum to support it: it needs a strong fundamental.
 // The key an octave below also wins when its third partial rose, which the high key cannot explain (a C5 struck
 // while C4 rings has its own fundamental hidden under the C4's second partial, and was heard as C6).
 if(top&&top.n>79){let low=right.find(c=>[12,19,24,28,31].includes(top.n-c.n)&&c.h[0]>.25*top.h[0]||c.n===top.n-12&&c.h[2]>=.1);if(low){alias=top;top=low}}
 // The top keys (E5 and up) through a phone often show only a fundamental: enough when no other key rose near it.
 let alone=top&&top.n>=76&&top.h[0]>(top.n>=84?.35:.55)&&right.every(c=>c===top||c===alias||c.h[0]<.5*top.h[0])
 let time=hit.at-2,onsets=[]
 function add(n,rel){onsets.push({n,at:time,rel:Math.min(.99,rel),amp:mx*rel})}
 // The top keys (E5 and up) have a weak second partial through a phone: a clear fundamental is enough there.
 if(top&&(top.score>.57*this.k.top||alone&&top.n>=84)&&(top.h.slice(1,5).some(x=>x>.04)||top.n>=76&&top.h[0]>.8&&top.h[1]>.02||alone)){
 add(top.n,Math.min(.96,.47+top.score*.34))
 // Two treble keys struck together (for example both hands above C4): report a second pitch when its own
 // fundamental rises with the attack and it is not a partial of the first (octave, twelfth, double octave...).
 // Partials that coincide with a partial of the first note are not evidence for the second.
 // A soft key under a loud one (a quiet left hand) still shows a whole harmonic series rising: its fundamental,
 // second and third partials, none of them shared with the loud key.
 let soft=c=>c.h[1]>.05&&c.h[2]>.05&&own(c)>.12&&c.score>.17*this.k.second
 let own=c=>[1,2,3].reduce((t,j)=>{const r=(j+1)*2**((c.n-top.n)/12);return Math.abs(r-Math.round(r))<.03?t:t+c.h[j]},0)
 // A key an octave, twelfth or two octaves below the first still counts when its own fundamental rose (the C4 under a C5).
 let second=right.filter(c=>c!==top&&c!==alias&&(c.n<=79||c.h[0]>.5)&&!(c.n>top.n&&[12,19,24,28,31].includes(c.n-top.n))&&!(c.n<top.n&&[12,19,24].includes(top.n-c.n)&&c.h[0]<.2)&&Math.abs(c.n-top.n)>2&&c.h[0]>.08*this.k.second&&(own(c)>(c.h[0]<.15?.1:.05)||c.h[0]>.2)&&(c.score>.25*this.k.second||soft(c))).sort((x,y)=>y.h[0]+.4*own(y)-x.h[0]-.4*own(x))[0]
 if(second)add(second.n,Math.min(.9,.42+second.score*.3))
 }
 // A clear isolated match to a personal calibration can resolve octave ambiguity: it replaces a key an octave
 // away. It never removes the other keys of a chord, and never adds a key on its own (the per-key calibration
 // stores steady sound, not attacks, so a match alone invented keys that were not played).
 if(this.learned.length&&onsets.length){
 let attack=norm(features(delta,this.hz))
 let best=this.learned.map(([n,v])=>({n,sim:dot(v,attack)})).sort((a,b)=>b.sim-a.sim)
 if(best[0].sim>.88&&best[0].sim-(best[1]?.sim||0)>.10){
 let n=best[0].n,same=onsets.find(o=>Math.abs(o.n-n)===12)
 if(same&&!onsets.some(o=>o.n===n)){same.n=n;same.rel=Math.min(.99,best[0].sim)}
 }
 }
 if(soon)onsets=onsets.filter(o=>!this.pend?.notes?.includes(o.n)&&!(this.lastNotes||[]).some(m=>[0,12,19,24].includes(Math.abs(o.n-m))))
 if(onsets.length){this.last=hit.at;this.lastNotes=onsets.map(o=>o.n);this.pend={at:hit.at,time,before,att:after[2].bins,notes:onsets.map(o=>o.n)}}
 return onsets
 }
 // How much key n rose in the last attack: its first four partials, each 0..1 of the attack's strongest rise.
 // The two hands rarely land together: 'early' measures from about 0.2 s before the attack (a hand that came first),
 // 'late' measures the newest frame against the sound before the attack (a hand that came after it).
 evidence(n,kind='now'){
 let a=this.attack;if(!a||a.mx<.004)return null
 // 'near': the best of the smaller attacks within 0.25 s of this one, each scaled to the main attack's strength.
 if(kind==='near'){
 let best=null
 for(let b of this.attacks||[]){
 if(Math.abs(b.at-a.at)>250||b.mx<.004)continue
 let h=this.evidence.call({attack:{...b,mx:Math.max(b.mx,a.mx*.25)},hz:this.hz,tune:this.tune,frames:this.frames},n)
 if(h&&(!best||h[0]>best[0]))best=h
 }
 return best
 }
 let d=a.delta
 if(kind!=='now'){
 let base=kind==='early'?a.early:a.before,cur=kind==='early'?a.avg:this.frames.at(-1).bins,k=kind==='early'?1.14:1.3
 d=new Float32Array(NB);for(let i=10;i<NB;i++)d[i]=Math.max(0,cur[i]-k*base[i])
 }
 a={...a,delta:d}
 let tone=freq=>{
 let center=freq/this.hz,span=Math.max(1.8,.013*center),val=0
 for(let i=Math.max(1,Math.floor(center-span));i<Math.min(NB-1,center+span+1);i++){
 let amp=a.delta[i];if(amp<a.delta[i-1]||amp<=a.delta[i+1])continue
 let frac=.5*(a.delta[i-1]-a.delta[i+1])/(a.delta[i-1]+a.delta[i+1]-2*amp),diff=Math.abs(i+frac-center)/span
 if(diff<1.3)val=Math.max(val,amp/a.mx*Math.exp(-1.3*diff*diff))
 }
 return val
 }
 return [1,2,3,4].map(j=>tone(PITCH(n)*this.tune/440*j*(1+.00009*j*j)))
 }
 // A quiet key struck with a loud one (a soft left hand under the right) is hidden in the attack. About 0.2 s later
 // the loud key has faded and the quiet one has not: report it then, when its fundamental, second and third partials
 // all stand well above what rang before the attack, it grew against the loud key since the attack, and it is not a
 // partial of a key already reported. A new reported attack cancels the wait.
 partner(at,bins){
 let p=this.pend
 if(!p||at-p.at<200)return []
 this.pend=null
 if(at-p.at>300)return []
 let prev=this.frames.at(-2).bins,cur=new Float32Array(NB),delta=new Float32Array(NB),mx=0
 for(let i=10;i<NB;i++){cur[i]=(bins[i]+prev[i])/2;delta[i]=Math.max(0,cur[i]-1.3*p.before[i]);mx=Math.max(mx,delta[i])}
 if(mx<.014)return []
 let peak=(a,freq)=>{let c=freq/this.hz,span=Math.max(1.8,.013*c),v=0;for(let i=Math.max(1,Math.floor(c-span));i<Math.min(NB-1,c+span+1);i++)v=Math.max(v,a[i]);return v}
 let at0=(n,j)=>PITCH(n)*this.tune/440*j*(1+.00009*j*j)
 let loud=p.notes.map(n=>[peak(cur,at0(n,1)),peak(p.att,at0(n,1))]).sort((x,y)=>y[1]-x[1])[0]
 let related=n=>p.notes.some(m=>{let d=Math.abs(n-m);return d<=2||[12,19,24,28,31].includes(d)||m>n&&[12,19,24].includes(m-n)})
 let best=null
 for(let n=51;n<=76;n++){
 if(related(n))continue
 let h=[1,2,3].map(j=>peak(delta,at0(n,j))/mx)
 if(h[0]<.15||h[1]<.08||h[2]<.06)continue
 let grew=peak(cur,at0(n,1))/Math.max(1e-9,loud[0])>1.6*peak(p.att,at0(n,1))/Math.max(1e-9,loud[1])
 if(grew&&(!best||h[0]>best.h))best={n,h:h[0]}
 }
 return best?[{n:best.n,at:p.time+30,rel:.55,amp:mx*best.h,late:true}]:[]
 }
}

// Measure bass attacks independently from treble. Require agreement over
// several frames. Nothing here reads the expected score or snaps to a target.
class BassTracker{
 constructor(hz,tune,knobs){
 this.k=knobs||KNOBS
 this.hz=hz;this.frames=[];this.last=-1e4
 this.f=Array.from({length:40},(_,n)=>PITCH(n)*tune/440)
 }
 step(bins,at,open){
 let frames=this.frames
 let old=frames.at(-4)?.bins,rise=0,energy=0
 for(let i=Math.floor(36/this.hz);i<157/this.hz;i++){
 let a=bins[i]
 rise+=Math.max(0,a-1.18*(old?.[i]||0))**2
 energy+=a*a
 }
 frames.push({at,bins,open,rise,energy})
 if(frames.length>21)frames.shift()
 if(frames.length<8)return []
 let k=frames.length-7,attack=frames[k]
 if(!attack.open||attack.at-this.last<355||attack.rise<.0002||attack.rise<attack.energy*.32*this.k.bassRise)return []
 if(frames.slice(Math.max(0,k-4)).some(r=>r.rise>attack.rise))return []
 if(attack.rise<frames[Math.max(0,k-6)].energy*.46)return []
 if(attack.rise<(this.peak||0)*.014*Math.exp(-(at-this.last)/1800))return []
 let base=frames[Math.max(0,k-6)].bins,votes=new Map()
 for(let m=k+2;m<=k+6;m++){
 let row=this.read(frames[m].bins,base)
 if(!row)continue
 let grp=votes.get(row.n)||[]
 grp.push(row);votes.set(row.n,grp)
 }
 let rows=Array.from(votes.values()).sort((a,b)=>b.length-a.length)[0]
 if(!rows||rows.length<3)return []
 let n=rows[0].n,result=[]
 const add=(n,rel)=>result.push({n,rel,amp:Math.sqrt(attack.rise),at:attack.at-15,bass:true})
 let low=rows.filter(x=>x.low).length>=3
 let upper=rows.filter(x=>x.upper).length>=3
 // A loud key's hammer knock is a short burst below 160 Hz. When the low band is only a small part of the
 // new sound, a real bass string must also show its own upper partials (4th to 8th), which a knock lacks.
 let later=frames[k+2].bins,full=0,lowRise=0
 for(let i=Math.floor(36/this.hz);i<NB;i++){const d=Math.max(0,later[i]-1.18*base[i])**2;full+=d;if(i<157/this.hz)lowRise+=d}
 let upperPartials=Math.min(...rows.map(r=>r.h.slice(3,8).filter(x=>x>.07).length))
 if(lowRise<full*.15*this.k.thud&&upperPartials<=2)return []
 // When almost all of the new sound is above the bass (under 5%) and a treble key was struck at that moment, the
 // "upper partials" are that key: on Avichai's piano this was the knock of a loud right-hand key, heard as D♯2.
 // Without a treble key it stays a bass note: a phone hears little below 150 Hz, so a real low key alone looks the same.
 if(lowRise<full*.05*this.k.thud&&Math.abs(attack.at-(this.trebleAt??-1e9))<90)return []
 if(low)add(n,.6+rows.length*.067)
 if(upper)add(n+12,.59+rows.length*.06)
 if(result.length){this.last=attack.at;this.peak=attack.rise}
 return result
 }
 read(bins,base){
 const hz=this.hz,peaks=[]
 let max=0,lowPeak=0
 for(let i=Math.ceil(34/hz);i<825/hz;i++){
 let a=bins[i]
 if(a<bins[i-1]||a<=bins[i+1]||a<.001)continue
 let dx=.5*(bins[i-1]-bins[i+1])/(bins[i-1]+bins[i+1]-2*a)
 let freq=(i+dx)*hz
 let inc=Math.max(0,a-1.07*Math.max(base[i],base[i-1],base[i+1]))
 if(!inc)continue
 peaks.push({freq,inc})
 max=Math.max(max,inc);if(freq<155)lowPeak=Math.max(lowPeak,inc)
 }
 if(!max||lowPeak<max*.062)return
 const value=freq=>{
 let best=0,w=Math.max(1.18,.013*freq)
 for(let p of peaks)if(Math.abs(p.freq-freq)<w*2.4)best=Math.max(best,p.inc*Math.exp(-.65*((p.freq-freq)/w)**2))
 return best/lowPeak
 }
 let ranked=[]
 for(let n=28;n<=39;n++){
 let h=Array.from({length:10},(_,i)=>value(this.f[n]*(i+1)*(1+.00008*(i+1)**2)))
 let [one,two,three,four,five,six,seven,eight,nine,ten]=h
 if(Math.max(one,two)<.245)continue
 let anchors=[one,three,five,seven,nine].filter(x=>x>.07).length
 let odds=Math.min(1,three)+Math.min(.72,five)+Math.min(.48,seven)+Math.min(.44,nine)
 let evens=Math.min(1,four)+Math.min(.8,six)+Math.min(.5,eight)+Math.min(.3,ten)
 let low=(one>.145&&(anchors>=2||two>.5)||anchors>=3&&odds>.48||one>.065&&three>.1&&five>.05||three>.16&&five>.12&&two>.16)
 let high=two>.13&&evens>.12
 if(!low&&!high)continue
 let score=1.7*one+two*1.3+odds*.94+evens*.55+.24*anchors
 // Look for upper-register energy beyond the ordinary second partial.
 let upper=high&&(!low||
  (four>.20&&eight>.095&&two>.60&&ten>.045)||
  (four>.42&&two>.42)||
  (two>1.07*(one+.22)&&four>.165&&six>.12)||
  (two>.32&&six>.54&&four>.08)||
  (eight>.14&&six>.18&&ten>.05)||
  (six>.24&&ten>.08&&two>.35&&four>.19)||
  (two>.5&&one>.72&&six>.195&&ten>.02))
 ranked.push({n,low,upper,score,h})
 }
 ranked.sort((a,b)=>b.score-a.score)
 let best=ranked[0]
 if(!best||best.score<1.04*this.k.bass||best.score<(ranked[1]?.score||0)*1.09)return
 return best
 }
}
