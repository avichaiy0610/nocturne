function sky(){
const c=document.getElementById('sky'),ctx=c.getContext('2d'),H=340,W=Math.round(H*c.clientWidth/c.clientHeight);if(!W)return;c.width=W;c.height=H
let seed=313,rand=()=>((seed=seed*16807%2147483647)/2147483647),mx=W*.235,my=104,water=228
function grad(y,y2,colors){let g=ctx.createLinearGradient(0,y,0,y2);colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g}
function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
rect(0,0,W,H,grad(0,water,['#202649','#47588a','#898ece','#f9c8c1']))
for(let i=0;i<W/4;i++){let x=rand()*W,y=rand()*190,r=rand()**4*2+.45;rect(x,y,r,r,'rgba(245,250,255,'+rand()*.86+')')}
let glow=ctx.createRadialGradient(mx,my,32,mx,my,220);glow.addColorStop(0,'#fff9eabd');glow.addColorStop(.27,'#dce2ff60');glow.addColorStop(1,'#dfcfff00');rect(0,0,W,H,glow)
ctx.fillStyle='#fffbea';ctx.beginPath();ctx.arc(mx,my,46,0,Math.PI*2);ctx.fill()
for(let i=0;i<60;i++){let x=rand()*W,y=rand()*100+110;rect(x,y,rand()*220,rand()*2,'#fff1f228')}
function tree(x,y,h,color){ctx.beginPath();ctx.moveTo(x,y-h);for(let j=1;j<=12;j++){let w=h*(j+1)*.012;ctx.lineTo(x+w*(.65+.6*rand()),y-h+j*h/12);ctx.lineTo(x+w*.45,y-h+(j-.8)*h/12)}ctx.lineTo(x,y);for(let j=12;j>0;j--){let w=h*(j+1)*.012;ctx.lineTo(x-w*(.6+.6*rand()),y-h+j*h/12);ctx.lineTo(x-w*.45,y-h+(j-1)*h/12)}ctx.fillStyle=color;ctx.fill()}
function shore(layer,color,trees){let step=42+layer*11,arr=Array.from({length:Math.ceil(W/step)+2},()=>rand());let v=0;
for(let x=0;x<W;x++){let dx=Math.abs(x-mx),t=x/step,i=t|0,a=arr[i]*(1-t+i)+arr[i+1]*(t-i);v=(v+rand()*3-1.5)*.91
let y=water+layer*4-64+layer*18-Math.min(1,dx/330)*(a*57+35*Math.sin(dx/125+layer*1.6)+42)+v+17*Math.sin(x/97+layer);if(layer>=3)y=water+layer*4-Math.min(1,dx/470)**1.4*(a*50+55+38*Math.sin(x/113))+v*.4+(layer===4?43:7);
if(layer>=3&&y>water+layer*4)continue; rect(x,Math.round(y),1,layer>=3?water+layer*4-Math.round(y):260,color);if(trees&&rand()<.4)tree(x,y+4,(3+rand()**2*trees)*Math.min(1,dx/330),color)}}
shore(0,'#777fae',0);shore(1,'#515e93',0);shore(2,'#374476',10)
rect(0,water,W,H-water,grad(water,H,['#a5a5d7','#545d97','#252e58']))
for(let i=0;i<W*1.4;i++){let x=rand()*W,y=rand()*109;rect(x,water+y,rand()*80,rand()*2,rand()>.5?'#1a205b20':'#dce1ff33')}
for(let i=0;i<310;i++){let y=rand()*110;rect(mx+(rand()+rand()-1)*(y+36)-15,water+y,rand()*42,rand()*3,'rgba(255,239,217,'+(1-y/140)*rand()+')')}
shore(3,'#20294d',39);shore(4,'#151d3a',90)
for(let i=0;i<55;i++){let x=rand()*W*.134;tree(x,H+5,(.14*W-x)/W*1180+rand()*100,'#10172d')}
let im=ctx.getImageData(0,0,W,H),d=im.data;for(let i=0;i<d.length;i+=4){let a=(rand()-.5)*10;d[i]+=a;d[i+1]+=a;d[i+2]+=a}ctx.putImageData(im,0,0)
}
sky();window.addEventListener('resize',sky)
