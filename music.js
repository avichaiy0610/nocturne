const RH=[
...[0,1].map(()=>[56,61,64,56,61,64,56,61,64,56,61,64]),
[57,61,64,57,61,64,57,62,66,57,62,66],
[56,60,66,56,61,64,56,61,63,54,60,63]
],LH=[[37],[35],[33,30],[32,32]]
const note=n=>['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][n%12]+(Math.floor(n/12)-1)
const he=n=>['דו','דו♯','רה','רה♯','מי','פה','פה♯','סול','סול♯','לה','לה♯','סי'][n%12]
function events(first,last,hand,mode){
 let list=[]
 for(let m=first;m<=last;m++){
 let b=m*12
 if(mode==='tap'){for(let j=0;j<12;j++)list.push({n:0,t:b+j,d:1,h:'T'});continue}
 if(hand!=='L')RH[m].forEach((n,j)=>list.push({n,t:b+j,d:1,h:'R'}))
 if(hand!=='R')LH[m].forEach((n,j)=>[n,n+12].forEach(k=>list.push({n:k,t:b+j*6,d:12/LH[m].length,h:'L'})))
 }
 return list.sort((a,b)=>a.t-b.t||a.n-b.n)
}
const mean=a=>a.length?a.reduce((a,b)=>a+b,0)/a.length:0
const pct=x=>Math.round(100*x)
// unit: ms per tick. gu: grading unit (ms of a third of a beat) for timing windows. bar: tick -> measure.
function assess(list,extra,unit,mode,mic,gu=unit,bar=t=>Math.floor(t/12)){
 const hits=list.filter(e=>e.hit),exact=hits.filter(e=>Math.abs(e.err)<=Math.min(gu*.32,110)),graded=hits.filter(e=>e.len!=null)
 let notes=pct(hits.length/(list.length+extra.length)),timing=hits.length?pct(exact.length/hits.length):null
 let lengths=graded.map(e=>e.len/(e.d*unit)),holds=lengths.length?pct(lengths.filter(x=>x>=.68&&x<=1.32).length/lengths.length):null
 let avg=Math.round(mean(hits.map(e=>e.err))),dev=Math.round(mean(hits.map(e=>Math.abs(e.err))))
 let score=mode==='learn'?notes:!hits.length?0:Math.round(notes*(.45+.4*timing/100+.15*(holds??timing)/100))
 let bars=[...new Set(list.map(e=>bar(e.t)))].map(m=>{
 let items=list.filter(e=>bar(e.t)===m),more=extra.filter(e=>bar(e.t)===m)
 let errors=items.filter(e=>!e.hit||(mode!=='learn'&&(Math.abs(e.err)>Math.min(gu*.32,110)||(e.len!=null&&Math.abs(e.len/(e.d*unit)-1)>.32)))).length+more.length
 return {m,errors,rate:errors/items.length}})
 return {notes,timing,holds,avg,dev,score,miss:list.length-hits.length,extra:extra.length,count:hits.length,total:list.length,short:lengths.filter(x=>x<.68).length,long:lengths.filter(x=>x>1.32).length,bars,worst:bars.slice().sort((a,b)=>b.rate-a.rate)[0].m}
}
function match(list,n,at,unit,gu=unit){
 return list.filter(e=>e.n===n&&!e.hit&&Math.abs(at-e.t*unit)<=Math.min(325,gu*.49)).sort((a,b)=>Math.abs(at-a.t*unit)-Math.abs(at-b.t*unit))[0]
}
function glyph(g,x,y,w,h){
 const [p,a,b,c,d]=glyphs[g]
 return '<path transform="translate('+x+' '+y+') scale('+(w/(b-a))+' '+(-h/(d-c))+') translate('+(-(a+b)/2)+' '+(-(c+d)/2)+')" d="'+p+'"/>'
}
function sheet(from,num,bounds,hand,names){
 let W=num===1?555:159+num*465.5,H=242,start=num===1?115:145,span=(W-start-14)/num,unit=span/12
 let txt=(x,y,s,size=14,c='#575667',style='')=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="'+size+'" fill="'+c+'" style="'+style+'">'+s+'</text>'
 let line=(x,y,X,Y,w=1,c='currentColor')=>'<path d="M'+x+' '+y+'L'+X+' '+Y+'" stroke="'+c+'" stroke-width="'+w+'"/>'
 let staff='',music='',labels='',areas='',coords={}
 let ink='#1a1922'
 for(let y of [74,176]){
 for(let i=0;i<5;i++)staff+=line(22,y-10*i,W-14,y-10*i,.9,'#575661')
 staff+=glyph(y===74?'treble':'bass',43,y===74?54:152,y===74?26:28,y===74?72:34)
 ;[0,15,-5,10].forEach((j,i)=>staff+=glyph('sharp',66+i*9,y-40+j+(y===74?0:10),8.4,23))
 staff+=glyph('cut',num===1?105:114,y-20,13,32)
 }
 staff+=line(22,34,22,176,1.4)+'<path d="M19 33 C-3 56 30 82 7 105 C30 127 -3 155 19 177 C4 150 34 126 11 105 C34 84 4 59 19 33"/>'
 for(let m=from;m<from+num;m++){
 let x0=start+(m-from)*span,active=m>=bounds[0]&&m<=bounds[1]
 staff+=line(x0+span,34,x0+span,176,m===3?2:1.2)
 if(m===3)staff+=line(x0+span-4,34,x0+span-4,176)
 labels+=txt(x0+10,20,m+1,14,'#777584','font-weight:bold')
 if(!active)areas+='<rect x="'+x0+'" width="'+span+'" height="242" fill="#fbfaf7" opacity=".71"/>'
 areas+='<rect class="bar" data-bar="'+m+'" x="'+x0+'" width="'+span+'" height="242"/>'
 let xpos=j=>x0+unit*(.56+j)
 let yR=n=>74+({54:6,56:5,57:4,60:3,61:2,62:1,63:1,64:0,66:-1}[n]*5)
 music+='<g opacity="'+(hand==='L'?.24:1)+'">'
 for(let j=0;j<12;j++){
 let n=RH[m][j],x=xpos(j),y=yR(n),k=j%3,t=m*12+j
 coords[t]=[x,unit]
 if(k===0){
 let X=x+5.8,Y=y-36,endY=Y-8
 music+='<path d="M'+X+' '+Y+'l'+(unit*2)+' -8v5l-'+(unit*2)+' 8z"/>'
 music+=txt(X+unit,Y-9,3,14,ink,'font:bold italic 15px Georgia')
 }
 let beam=yR(RH[m][j-k])-36-k*4
 for(let v=84;v<=y;v+=10)music+=line(x-10,v,x+10,v,1.35)
 if(n===62&&j===7)music+=glyph('natural',x-14,y,6.5,23)
 if(n===60&&j===1)music+=glyph('sharp',x-14,y,8.5,23)
 music+='<g id="n'+t+'R" fill="currentColor">'+glyph('solid',x,y,12.6,10.4)+line(x+5.75,y-1,x+5.75,beam,1.35)+'</g>'
 if(names)music+=txt(x,119,n===60?'B♯':note(n).slice(0,-1),13,'#6040b5','font-weight:bold')
 }
 music+='</g><g opacity="'+(hand==='R'?.23:1)+'">'
 LH[m].forEach((n,k)=>{
 let x=xpos(k*6),y=176+({37:4,35:5,33:6,30:8,32:7}[n]-7)*5,t=m*12+k*6
 for(let v=186;v<=y+35;v+=10)music+=line(x-12,v,x+12,v,1.45)
 music+='<g id="n'+t+'L" fill="currentColor">'
 for(let v of [y,y+35])music+=glyph(m<2?'whole':'half',x,v,m<2?17:13,10.6)
 if(m>=2)music+=line(x+5.9,y+34,x+5.9,y-33,1.4)
 music+='</g>'
 if(names)music+=txt(x+22,202,note(n).slice(0,-1),14,'#136c8c','font-weight:bold')
 })
 music+='</g>'
 }
 return {coords,svg:'<svg role="img" aria-label="תווים לפסנתר, תיבות '+(from+1)+' עד '+(from+num)+'" viewBox="0 0 '+W+' '+H+'" fill="'+ink+'" color="'+ink+'"><g id="cursor"><rect id="zone" y="24" height="201" rx="6" fill="#9175ff" opacity=".16"/><rect width="2.5" height="208" y="21" fill="#8260eb"/><circle cx="1.25" cy="21" r="4" fill="#8260eb"/></g>'+staff+music+labels+areas+'</svg>'}
}

// Estimate quarter-note BPM only from adjacent, verified triplet attacks.
function phraseTempo(notes){
 let right=notes.filter(e=>e.h==='R'&&e.hit),groups={}
 for(let i=1;i<right.length;i++){
 let a=right[i-1],b=right[i],dt=b.time-a.time
 if(b.t!==a.t+1||b.t%12===0||dt<130||dt>1450)continue
 let measure=Math.floor(a.t/12)+1
 ;(groups[measure]??=[]).push(dt)
 }
 return Object.entries(groups).filter(([m,g])=>g.length>=6).map(([measure,g])=>({measure,bpm:Math.round(20000/mean(g))}))
}
function followClip(events,attacks,hand){
 let extra=[],tracker=new DuetFollower(),end=-1
 function record(event,attack){event.hit=true;event.time=attack.at;event.err=0;end=event.t}
 for(let a of attacks){
 let current=events.find(e=>!e.hit&&!e.unsure)
 if(!current)break
 let t=current.t,step=hand==='both'?tracker.route(events,t,a):null
 if(step?.kind==='ignore'||step?.kind==='pending')continue
 if(step?.kind==='follow'){
 for(let e of step.skip)e.unsure=true
 for(let h of step.hits){
 let e=events.find(x=>x.n===h.n&&!x.hit&&!x.unsure)
 if(e)record(e,h)
 }
 continue
 }
 let e=events.find(e=>e.t===t&&!e.hit&&e.n===a.n)
 if(e){record(e,a);continue}
 if(a.rel>.64&&!events.some(e=>e.hit&&Math.abs(e.time-a.at)<160))extra.push({t,n:a.n,time:a.at})
 }
 return {events:events.filter(e=>e.t<=end),extra:extra.filter(a=>a.t<=end&&!events.some(e=>e.hit&&Math.abs(e.time-a.time)<160))}
}
