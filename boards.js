// Score views for ABC pieces. Both boards share one interface:
// render() · cursor(t) · paint(e, state: true|false|'skip') · clear() · destroy()
const HAND_COLOR={R:'#8a6ae8',L:'#1f93b4',A:'#9a98a6',T:'#8a6ae8'},PAINT={true:'#008c69',false:'#bf4441',skip:'#a3a1ad'}
const noteKey=e=>e.t+'-'+e.n

// Notation drawn by abcjs. opts: {first,last,hand,names,onBar(m)}
function abcBoard(host,piece,opts){
 host.innerHTML='<div class="abcwrap"><div class="abcsvg"></div><div class="abccursor" hidden></div><div class="abcnames"></div></div>'
 const wrap=host.firstChild,svgHost=wrap.children[0],cur=wrap.children[1],namesHost=wrap.children[2]
 const narrow=host.clientWidth<640,painted=new Set(),strip=opts.strip!==false
 let visual,lastLine=-1,lastBar=-1,shift=0,staffBox=null
 const a=piece.measureStart(opts.first),b=piece.measureStart(opts.last+1)
 const els=src=>{let x=visual.getElementFromChar(src+shift);return x&&x.abselem?x.abselem.elemset.filter(Boolean):[]}
 function color(list,c){
 for(const el of list)for(const node of [el,...el.querySelectorAll('*')]){
 if(c==null){node.style.fill=node.style.stroke='';continue}
 if(node.getAttribute('fill')!=='none')node.style.fill=c
 if(node.getAttribute('stroke')&&node.getAttribute('stroke')!=='none')node.style.stroke=c
 }}
 function box(list){
 let r=wrap.getBoundingClientRect(),x0=1e9,y0=1e9,x1=-1e9,y1=-1e9
 for(const el of list){const q=el.getBoundingClientRect();if(!q.width&&!q.height)continue;x0=Math.min(x0,q.left);y0=Math.min(y0,q.top);x1=Math.max(x1,q.right);y1=Math.max(y1,q.bottom)}
 return x0>1e8?null:{x:x0-r.left,y:y0-r.top,w:x1-x0,h:y1-y0}
 }
 function render(){
 const width=Math.max(300,host.clientWidth-8)
 // Layout directives go right after the X: line; note offsets shift by their length.
 const cut=piece.abc.indexOf('\n')+1,fmt='%%staffsep '+(opts.names?100:72)+'\n%%sysstaffsep '+(opts.names?66:42)+'\n'
 shift=fmt.length
 // Strip: the whole piece on one long line that scrolls so the current measure stays first.
 const line1=(piece.abc.split('\n').find(l=>l.startsWith('[V:'))||''),bars=Math.max(1,(line1.match(/:*\|+[:\]]*/g)||[]).length)
 const dens=new Set(piece.notes.filter(e=>e.h!=='A').map(e=>e.t)).size/Math.max(1,piece.measures.length)
 const per=Math.max(105,Math.min(380,55+19*dens)),scale=narrow?.85:1.05
 host.classList.toggle('strip',strip)
 const draw=sc=>{
 const layout=strip?{staffwidth:bars*per*sc/scale,scale:sc}:{staffwidth:width/(narrow?1:1.12)-30,scale:narrow?1:1.12,wrap:{minSpacing:1.5,maxSpacing:2.4,preferredMeasuresPerLine:narrow?2:4}}
 visual=ABCJS.renderAbc(svgHost,piece.abc.slice(0,cut)+fmt+piece.abc.slice(cut),{add_classes:true,...layout,paddingtop:6,paddingbottom:6,paddingleft:6,paddingright:6,
 format:{gchordfont:'Arial 11',annotationfont:'Arial 11'},
 clickListener:el=>{const e=piece.notes.find(x=>x.src===el.startChar-shift);if(e&&opts.onBar)opts.onBar(piece.measureOf(e.t),e.t)}})[0]
 }
 draw(scale)
 // Shrink the strip a little when it is taller than the space for the score (e.g. iPad in landscape); never below 70%.
 // The strip scrolls vertically too (very high or low notes); shrink only if the two staves themselves don't fit.
 if(strip){const maxH=parseFloat(getComputedStyle(host).maxHeight),lines=box([...svgHost.querySelectorAll('.abcjs-staff')])
 const need=lines?lines.h+(opts.names?150:110):0
 if(maxH>0&&need>maxH)draw(scale*Math.max(.7,maxH/need))
 staffBox=box([...svgHost.querySelectorAll('.abcjs-staff')])}
 // Dim the other hand, the teacher part and measures outside the practised range.
 // A note written once can sound several times (repeats): it is "in range" if any occurrence is.
 const inRange=new Set(piece.notes.filter(e=>e.t>=a&&e.t<b).map(e=>e.src))
 for(const e of piece.notes){
 const other=opts.hand!=='both'&&e.h!==opts.hand
 for(const el of els(e.src).concat(...(e.also||[]).map(els)))el.style.opacity=e.h==='A'?.45:other?.25:inRange.has(e.src)?'':.4
 }
 namesHost.innerHTML=''
 if(opts.names){
 const done=new Set(),parts=[]
 for(const e of piece.notes){
 if(e.h==='A'||done.has(e.src+'-'+e.n))continue
 done.add(e.src+'-'+e.n)
 const q=box(els(e.src));if(!q)continue
 const same=piece.notes.filter(x=>x.src===e.src&&x.h===e.h).map(x=>x.n).filter((v,i,s)=>s.indexOf(v)===i).sort((x,y)=>y-x)
 if(same[0]!==e.n)continue
 const up=e.h==='R'
 parts.push('<span class="nn '+(up?'r':'l')+'" style="left:'+(q.x+q.w/2)+'px;top:'+(up?q.y-15:q.y+q.h+1)+'px">'+same.map(n=>note(n).slice(0,-1)).join('<br>')+'</span>')
 }
 namesHost.innerHTML=parts.join('')
 }
 lastLine=-1;lastBar=-1
 }
 function cursor(t){
 const at=piece.notes.filter(e=>e.h!=='A'&&e.t<=t&&e.t>=a&&e.t<b)
 if(!at.length){cur.hidden=true;return}
 const t0=at.at(-1).t,list=at.filter(e=>e.t===t0).flatMap(e=>els(e.src))
 const q=box(list);if(!q){cur.hidden=true;return}
 // Stretch the cursor over the whole system (both staves) of this note.
 const line=(list[0].getAttribute('class')||'').match(/abcjs-l(\d+)/)
 let sys=line?box([...svgHost.querySelectorAll('.abcjs-staff.abcjs-l'+line[1]+',.abcjs-staff-extra.abcjs-l'+line[1])]):null
 if(!sys)sys={y:q.y-20,h:q.h+40}
 cur.hidden=false
 cur.style.cssText='left:'+(q.x-6)+'px;top:'+(sys.y-10)+'px;width:'+(q.w+12)+'px;height:'+(sys.h+20)+'px'
 if(strip){scrollTo(t);return}
 if(line&&+line[1]!==lastLine){lastLine=+line[1];const top=sys.y-20;if(top<host.scrollTop||sys.y+sys.h>host.scrollTop+host.clientHeight)host.scrollTo({top,behavior:'smooth'})}
 }
 // Keep the current measure at the left edge; the next ones stay visible to its right.
 function scrollTo(t){
 const m=piece.measureOf(t);if(m===lastBar)return
 const s0=piece.measureStart(m),s1=piece.measureStart(m+1),inBar=piece.notes.filter(e=>e.t>=s0&&e.t<s1)
 const own=inBar.filter(e=>e.h!=='A'),pick=(own.length?own:inBar)
 if(!pick.length)return
 const t0=Math.min(...pick.map(e=>e.t)),q=box(pick.filter(e=>e.t===t0).flatMap(e=>els(e.src)))
 if(!q)return
 lastBar=m
 const left=m===0?0:Math.max(0,q.x-34)
 // Vertically: keep the staves and the notes of this and the next measures in view.
 let top=host.scrollTop
 if(staffBox&&host.scrollHeight>host.clientHeight+4){
 const ahead=piece.notes.filter(e=>e.t>=s0&&e.t<piece.measureStart(m+3)),nb=box(ahead.flatMap(e=>els(e.src)))
 let y0=staffBox.y-28,y1=staffBox.y+staffBox.h+(opts.names?44:24)
 if(nb&&Math.max(y1,nb.y+nb.h+8)-Math.min(y0,nb.y-8)<=host.clientHeight){y0=Math.min(y0,nb.y-8);y1=Math.max(y1,nb.y+nb.h+8)}
 top=Math.max(0,(y0+y1)/2-host.clientHeight/2)
 }
 if(host.scrollTo)host.scrollTo({left,top,behavior:Math.abs(left-host.scrollLeft)>host.clientWidth*1.5?'auto':'smooth'})
 }
 function paint(e,state){const list=els(e.src).concat(...(e.also||[]).map(els));for(const el of list)painted.add(el);color(list,PAINT[state])}
 function clear(){color([...painted],null);painted.clear()}
 return {render,cursor,paint,clear,destroy(){host.innerHTML=''}}
}

// Piano roll: time left to right, pitch bottom to top. Works for any piece with events().
function rollBoard(host,piece,opts){
 const a=piece.measureStart(opts.first),b=piece.measureStart(opts.last+1)
 const notes=piece.events(opts.first,opts.last,'both','learn').concat(piece.accomp?piece.accomp(opts.first,opts.last):[])
 let lo=Math.min(...notes.map(e=>e.n))-1,hi=Math.max(...notes.map(e=>e.n))+1
 if(hi-lo<12){lo-=Math.floor((12-(hi-lo))/2);hi=lo+12}
 let svg,cur,x
 function render(){
 const W=Math.max(host.clientWidth-4,(b-a)/piece.barTicks*(host.clientWidth<640?170:230)),rows=hi-lo+1,rh=Math.max(7,Math.min(16,230/rows)),H=rows*rh+22,left=34
 x=t=>left+(t-a)/(b-a)*(W-left-8)
 const y=n=>(hi-n)*rh+18,black=n=>[1,3,6,8,10].includes(n%12)
 let s='<svg class="roll" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'">'
 for(let n=lo;n<=hi;n++){
 s+='<rect x="0" y="'+y(n)+'" width="'+W+'" height="'+rh+'" fill="'+(black(n)?'#eeedf2':'#f9f8f6')+'"/>'
 if(n%12===0)s+='<text x="4" y="'+(y(n)+rh-2)+'" font-size="10" fill="#77768a">'+note(n)+'</text>'
 }
 for(let m=opts.first;m<=opts.last;m++){
 const s0=piece.measureStart(m),len=piece.measureStart(m+1)-s0
 for(let k=0;k<len;k+=piece.beatTicks)s+='<path d="M'+x(s0+k)+' 14V'+H+'" stroke="'+(k?'#e2e0ea':'#b9b6c8')+'" stroke-width="'+(k?1:1.4)+'"/>'
 s+='<text x="'+(x(s0)+3)+'" y="11" font-size="11" font-weight="bold" fill="#777584">'+(m+1)+'</text>'
 }
 for(const e of notes){
 const w=Math.max(4,x(e.t+e.d)-x(e.t)-2)
 s+='<rect class="rn" data-k="'+noteKey(e)+'" data-m="'+piece.measureOf(e.t)+'" x="'+x(e.t)+'" y="'+(y(e.n)+1)+'" width="'+w+'" height="'+(rh-2)+'" rx="3" fill="'+HAND_COLOR[e.h]+'" opacity="'+(e.h==='A'?.45:opts.hand!=='both'&&e.h!==opts.hand?.3:1)+'"/>'
 if(opts.names&&w>18&&rh>=10)s+='<text x="'+(x(e.t)+3)+'" y="'+(y(e.n)+rh-3)+'" font-size="'+Math.min(11,rh-2)+'" fill="white" pointer-events="none">'+note(e.n).slice(0,-1)+'</text>'
 }
 s+='<rect id="rollcur" y="12" width="3" height="'+(H-12)+'" fill="#8260eb" opacity=".85"/></svg>'
 host.innerHTML='<div class="rollwrap">'+s+'</div>'
 svg=host.querySelector('svg');cur=svg.getElementById?svg.getElementById('rollcur'):svg.querySelector('#rollcur')
 svg.onclick=ev=>{const m=ev.target.dataset&&ev.target.dataset.m;if(m!=null&&opts.onBar)opts.onBar(+m)}
 }
 function cursor(t){
 if(!cur)return
 const X=x(Math.max(a,Math.min(b,t)));cur.setAttribute('x',X-1.5)
 const w=host.firstChild;if(w&&(X<w.scrollLeft+40||X>w.scrollLeft+w.clientWidth-60))w.scrollTo({left:X-60,behavior:'smooth'})
 }
 function paint(e,state){for(const r of svg.querySelectorAll('[data-k="'+noteKey(e)+'"]')){r.setAttribute('fill',PAINT[state]);r.dataset.p=1}}
 function clear(){for(const r of svg.querySelectorAll('[data-p]')){const e=notes.find(n=>noteKey(n)===r.dataset.k);r.setAttribute('fill',HAND_COLOR[e?e.h:'R']);delete r.dataset.p}}
 return {render,cursor,paint,clear,destroy(){host.innerHTML=''}}
}
