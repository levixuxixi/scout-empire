function paint(){
const canvas=document.querySelector('canvas');if(!canvas)return;
const c=canvas.getContext('2d'),w=canvas.width=1300,h=canvas.height=760;
let seed=7341;function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
let g=c.createRadialGradient(920,400,40,920,400,760);g.addColorStop(0,'#ff8c36');g.addColorStop(.48,'#8e3514');g.addColorStop(1,'#141617');c.fillStyle=g;c.fillRect(0,0,w,h)
for(let i=0;i<800;i++){
 let x=rand()*w,y=rand()*h;c.fillStyle='rgba(255,173,90,'+rand()*.28+')';c.fillRect(x,y,rand()*4,rand()*4)
}
c.save();c.translate(940,380);c.rotate(-.55);
for(let i=0;i<11;i++){
 c.strokeStyle=i%3?'#ffaf6140':'#ffb76299';c.lineWidth=i%4?2:6;c.beginPath();c.ellipse(0,0,500+i*22,186+i*17,0,0,7);c.stroke()
}
c.restore()
const r=292,x0=917,y0=360;
c.shadowColor='#140702dd';c.shadowBlur=65;c.shadowOffsetY=42;c.fillStyle='#160b05';c.beginPath();c.arc(x0,y0,r,0,7);c.fill();c.shadowColor='transparent'
let im=c.getImageData(x0-r,y0-r,r*2,r*2);
for(let j=0;j<r*2;j++)for(let i=0;i<r*2;i++){
 let x=(i-r)/r,y=(j-r)/r,z=Math.sqrt(1-x*x-y*y);if(!z)continue;
 let a=x*.82-y*.572,b=x*.572+y*.82,u=a*.96+z*.28,v=b*.94-.341*(z*.96-a*.28),t=(z*.96-a*.28)*.94+b*.341;
 let seam=Math.min(Math.abs(u),Math.abs(v),Math.abs(Math.abs(u)-.47-.46*v*v+.13*t));
 let light=Math.max(0,-.51*x-.71*y+.48*z),rim=(1-z)**4;
 let row=Math.asin(y)*55,col=Math.atan2(x,z)*Math.max(0.1,Math.sqrt(1-y*y))*55;
 let dx=col+Math.floor(row)%2*.5;dx-=Math.round(dx);let dy=row%1;dy-=Math.round(dy);
 let grain=(dx*dx+dy*dy<.19?1-.38*dy-.35*dx:.78)+rand()*.13;
 let l=(.085+light**1.3*1.03)*grain+(seam>.017&&seam<.025?.14:0)
 let k=(j*r*2+i)*4;
 let stripe=seam<.017?.048:1;
 im.data[k]=246*l*stripe+rim*255+6;im.data[k+1]=(62*l+39*l*l)*stripe+rim*131+4;im.data[k+2]=(10*l+24*l**4)*stripe+rim*46+4
}
c.putImageData(im,x0-r,y0-r)
}
function crest(color,n=0){return `<svg viewBox="0 0 100 110" width="54" aria-hidden="true"><path d="M50 4L94 19 89 72Q81 91 50 105Q19 91 11 72L6 19Z" fill="${color}"/><path d="M50 12L86 25 82 69Q75 85 50 96Q25 85 18 69L14 25Z" fill="none" stroke="#121416" stroke-width="3"/><g fill="#121416">${['<path d="M62 18L26 59H47L39 90 76 45H55Z"/>','<path d="M21 34L48 43 76 28 61 52 77 49 50 81 26 55 41 59Z"/>','<circle cx="50" cy="53" r="26"/><path d="M24 53H76M50 26V80M31 34Q58 53 31 73M69 34Q42 53 69 73" stroke="'+color+'" fill="none" stroke-width="4"/>'][n]}</g></svg>`}
