// Falling-notes view: coloured bars fall onto the keyboard below and glow while they sound.
// Shown under the sheet music when the "falling notes" button is on. It reads the app's state each frame.
function fallView(canvas,keybed,get){
 const g=canvas.getContext('2d'),COL={R:'#9b7cff',L:'#2fb4d8',A:'#6f6d80',T:'#9b7cff'}
 let raf=0,shown=0,W=0,H=0,ratio=1,geo={}
 function measure(){
  ratio=window.devicePixelRatio||1
  const r=canvas.getBoundingClientRect(),k=keybed.getBoundingClientRect()
  W=r.width;H=r.height
  if(canvas.width!==Math.round(W*ratio)||canvas.height!==Math.round(H*ratio)){canvas.width=Math.round(W*ratio);canvas.height=Math.round(H*ratio)}
  geo={}
  for(const b of keybed.querySelectorAll('.key')){const q=b.getBoundingClientRect();geo[b.dataset.n]={x:q.left-r.left,w:q.width,black:b.classList.contains('black')}}
  geo.shift=k.left-r.left
 }
 function round(x,y,w,h,rad){rad=Math.min(rad,w/2,h/2);g.beginPath();g.moveTo(x+rad,y);g.arcTo(x+w,y,x+w,y+h,rad);g.arcTo(x+w,y+h,x,y+h,rad);g.arcTo(x,y+h,x,y,rad);g.arcTo(x,y,x+w,y,rad);g.closePath()}
 function frame(){
  raf=requestAnimationFrame(frame)
  if(canvas.hidden)return
  const s=get();if(!s)return
  if(!W||canvas.width!==Math.round(canvas.getBoundingClientRect().width*ratio))measure()
  // Smooth the clock in step-by-step learning, where it jumps from note to note.
  shown=s.smooth?shown+(s.now-shown)*.18:s.now
  if(Math.abs(s.now-shown)>s.bar*4)shown=s.now
  const win=Math.max(s.bar*1.25,3200/s.unit),py=H/win,now=shown
  g.setTransform(ratio,0,0,ratio,0,0)
  g.fillStyle='#07080e';g.fillRect(0,0,W,H)
  // Faint lanes at every C and F, like the guide lines of a keyboard.
  g.fillStyle='#ffffff0d'
  for(const n in geo)if(n%12===0||n%12===5)g.fillRect(geo[n].x,0,1,H)
  // Bar lines.
  g.fillStyle='#ffffff1a'
  for(const t of s.bars){const y=H-(t-now)*py;if(y>=0&&y<=H)g.fillRect(0,y,W,1)}
  const lit=new Set()
  for(const e of s.notes){
   if(e.t>now+win||e.t+e.d<now-.5)continue
   const k=geo[e.n];if(!k)continue
   const y1=H-(e.t-now)*py,y0=H-(e.t+e.d-now)*py,h=Math.max(5,y1-y0-2),x=k.x+(k.black?0:1.5),w=k.w-(k.black?0:3)
   const on=e.t<=now+.01&&now<e.t+e.d,dim=s.hand!=='both'&&e.h!=='A'&&e.h!==s.hand
   let c=e.h==='A'?COL.A:COL[e.h]||COL.R
   if(e.hit)c='#2fd39a';else if(e.miss)c='#e2615a'
   g.globalAlpha=dim?.3:e.h==='A'?.55:1
   if(on){g.shadowColor=c;g.shadowBlur=18}
   g.fillStyle=c;round(x,y0,w,h,Math.min(6,w/3));g.fill()
   g.shadowBlur=0
   g.fillStyle='#ffffff40';g.fillRect(x+2,y0+2,Math.max(1,w-4),Math.min(3,h/3))
   if(on&&!dim){lit.add(e.n);g.fillStyle='#fff';g.globalAlpha=.25;round(x,y0,w,h,Math.min(6,w/3));g.fill()}
   // The finger number from the sheet, in a white dot at the bottom of the bar, so it reaches the key with the note.
   let low=y1
   if(e.f&&e.h!=='A'&&!dim&&h>12&&w>9){const r=Math.min(8,w*.42,h/2-1),cx=x+w/2,cy=y1-r-3
    g.globalAlpha=.95;g.fillStyle='#fff';g.beginPath();g.arc(cx,cy,r,0,7);g.fill()
    g.fillStyle='#14102a';g.font='bold '+Math.round(r*1.45)+'px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(e.f,cx,cy+.5);g.textBaseline='alphabetic'
    low=cy-r-2}
   if(s.names&&low-y0>16&&w>13&&!dim){g.globalAlpha=.9;g.fillStyle='#0d0b1a';g.font='bold '+Math.min(12,w*.55)+'px Arial';g.textAlign='center';g.fillText(s.name(e.n),x+w/2,low-5)}
   g.globalAlpha=1
  }
  // A glowing line where the notes meet the keys.
  const grad=g.createLinearGradient(0,H-14,0,H);grad.addColorStop(0,'#b29cff00');grad.addColorStop(1,'#b29cff55')
  g.fillStyle=grad;g.fillRect(0,H-14,W,14)
  for(const n of lit){const k=geo[n],gl=g.createRadialGradient(k.x+k.w/2,H,0,k.x+k.w/2,H,k.w*1.6);gl.addColorStop(0,'#ffffffcc');gl.addColorStop(1,'#ffffff00');g.fillStyle=gl;g.fillRect(k.x-k.w,H-k.w*1.6,k.w*3,k.w*1.6)}
 }
 return{
  start(){if(!raf){measure();raf=requestAnimationFrame(frame)}},
  stop(){cancelAnimationFrame(raf);raf=0},
  measure,
  jump(t){shown=t}
 }
}
