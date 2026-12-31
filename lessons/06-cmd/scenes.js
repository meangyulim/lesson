// 06 성단과 C-M도. 지금은 시안의 세 장면만 있다. 나머지는 2단계에서.
// 별 자료: Stauffer et al. 2007 (VizieR J/ApJS/172/663) · 사진: NASA, ESA, AURA/Caltech, Palomar Observatory (퍼블릭 도메인)
// 별 406개 가운데 이름 있는 9개만 실제 위치다. 나머지는 B, V 값만 실제이고 자리는 임의다.
export default {
  id: '06-cmd', title: '성단과 C-M도', count: 3,
  dur: [0, 6.5, 5],                                          // 앞 장면에서 넘어오는 데 걸리는 시간(초)
  text: [
    ['c0', '<h1>푸른 별만 모여 있을까?</h1>'],
    ['c1', '<h1>별빛을 색지수 순서로</h1><p>왼쪽일수록 뜨겁고 푸른 별이다.</p>'],
    ['c1', '<h1>밝기만큼 띄우면 C-M도</h1><p>가로는 색지수, 세로는 겉보기 등급.</p>']
  ],
  credit: '사진: NASA, ESA, AURA/Caltech, Palomar Observatory · 자료: Stauffer 외(2007)',
  // k번 글이 u에서 얼마나 진하게 보이는지
  show(k, u) { const c = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a))), s = n => Math.min(1, Math.max(0, u - n + 1)); return (k ? c(s(k), k === 2 ? .5 : .62, .8) : 1) * (1 - c(s(k + 1), 0, .1)); },
  async create(g) {
    const S = await (await fetch(new URL('stars.json', import.meta.url))).json();
    const img = new Image(); let ready = false; const seen = new Promise(ok => { img.onload = () => { ready = true; ok(); }; img.onerror = ok; }); img.src = new URL('photo.jpg', import.meta.url);
    const draw = paint(g, S, img, () => ready);
    return { draw, ready: seen };                            // ready: 사진까지 다 받은 때(작은 그림은 이때 그린다)
  }
};

function paint(g, S, img, isReady) {
const W=1920,H=1080,N=S.v.length,TAU=Math.PI*2,still=false;let clock=0,ready=false;
/* ───── 여기부터 시안 draft/parts.js 그대로 ───── */
const cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,sub=(p,a,b)=>cl((p-a)/(b-a)),mix=(a,b,t)=>a+(b-a)*t,io=t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2,out=t=>1-(1-t)**3,back=t=>1+2.2*(t-1)**3+1.2*(t-1)**2;
let sd=11;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;const R1=S.v.map(rnd),R2=S.v.map(rnd),R3=S.v.map(rnd);
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),rgb=(a,o=1)=>'rgba('+a.map(Math.round)+','+o+')';
const ramp=(T,c)=>{c=cl(c,T[0][0],T.at(-1)[0]);let i=1;while(T[i][0]<c)i++;const [a,p]=T[i-1],[b,q]=T[i],t=(c-a)/(b-a),A=hex(p),B=hex(q);return A.map((v,j)=>mix(v,B[j],t))};
const sgn=c=>(c>0?'+':c<0?'−':'')+Math.abs(c).toFixed(1);
const txt=(t,x,y,f,c,al='center',bl='middle')=>{g.font=f;g.fillStyle=c;g.textAlign=al;g.textBaseline=bl;g.fillText(t,x,y)};
const line=(x0,y0,x1,y1)=>{g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke()};
const X=c=>435+c*616;
/* 줄 서기: 겹치지 않게 쌓기 */
function pile(D,rad){const x=[],y=[],pl=[];[...Array(N).keys()].sort((a,b)=>R1[a]-R1[b]).forEach(i=>{let best=null;for(const dx of [0,3,-3,6,-6,9,-9]){const px=X(S.c[i])+dx;let h=rad,hit=true;const nr=pl.filter(q=>Math.abs(q[0]-px)<D);while(hit){hit=false;for(const q of nr){const w=q[0]-px,n=Math.sqrt(Math.max(0,D*D-w*w));if(Math.abs(q[1]-h)<n-1e-6){h=q[1]+n;hit=true}}}if(!best||h<best[1]-2)best=[px,h]}pl.push(best);x[i]=best[0];y[i]=best[1]});return{x,y}}
const P1=pile(20.5,10);
const seg=(u,k)=>cl(u-k+1);

/* ═════════ 나. 우주 ═════════ */
const LB=[[-.12,'#5C8DFF'],[0,'#A9C4FF'],[.25,'#F1F5FF'],[.55,'#FFE9B8'],[.85,'#FFC46B'],[1.15,'#FF9442'],[1.45,'#FF5F2E'],[2.2,'#FF3A22']],cb=S.c.map(c=>ramp(LB,Math.round(c*16)/16));
const spr={},glow=c=>{const k=c.map(Math.round).join();if(spr[k])return spr[k];const s=document.createElement('canvas');s.width=s.height=128;const x=s.getContext('2d'),q=x.createRadialGradient(64,64,0,64,64,64);[[0,'255,255,255',1],[.055,'255,255,255',.9],[.12,k,.92],[.2,k,.5],[.34,k,.14],[.62,k,.035],[1,k,0]].forEach(([o,c,a])=>q.addColorStop(o,'rgba('+c+','+a+')'));x.fillStyle=q;x.fillRect(0,0,128,128);return spr[k]=s};
const bms={},beam=c=>{const k=c.map(Math.round).join();if(bms[k])return bms[k];const s=document.createElement('canvas');s.width=16;s.height=128;const x=s.getContext('2d'),q=x.createLinearGradient(0,0,0,128);q.addColorStop(0,'rgba('+k+',1)');q.addColorStop(.4,'rgba('+k+',.35)');q.addColorStop(1,'rgba('+k+',0)');x.fillStyle=q;x.fillRect(5,0,6,128);x.globalAlpha=.35;x.fillRect(0,0,16,128);return bms[k]=s};
const DUST=[...Array(700)].map(()=>[(rnd()-.5)*5200,(rnd()-.5)*3000,(rnd()-.5)*3600,rnd()]);
function B(u){
  const p1=seg(u,1),p2=seg(u,2),tm=still?0:clock,q2=io(sub(p2,0,.7));
  const bg=g.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#02040C');bg.addColorStop(.62,'#070B1C');bg.addColorStop(1,'#02030A');g.fillStyle=bg;g.fillRect(0,0,W,H);
  /* 사진 속으로 */
  const dash=sub(p1,0,.5)**2;
  if(ready&&p1<.5){const z=1.05+.025*Math.sin(tm*.18)+2.4*dash;g.globalAlpha=1-sub(p1,.18,.48);g.drawImage(img,960-960*z,430-560*z,W*z,H*z);const q=g.createLinearGradient(0,520,0,H);q.addColorStop(0,'rgba(2,4,12,0)');q.addColorStop(.6,'rgba(2,4,12,.84)');q.addColorStop(.8,'rgba(2,4,12,1)');g.fillStyle=q;g.fillRect(0,520,W,560);g.globalAlpha=1}
  /* 바닥에 번지는 별빛 */
  const wash=sub(p1,.55,1);
  g.globalCompositeOperation='lighter';
  if(wash>0)for(const [c,x,r] of [[-.1,330,560],[.45,800,520],[.9,1120,560],[1.45,1420,640]]){const k=ramp(LB,c),q=g.createRadialGradient(x,900,0,x,900,r);q.addColorStop(0,rgb(k,.2*wash));q.addColorStop(1,rgb(k,0));g.fillStyle=q;g.save();g.translate(0,900*(1-.42));g.scale(1,.42);g.fillRect(x-r,900-r,2*r,2*r);g.restore()}
  /* 카메라 */
  const yaw=mix(mix(0,.46,io(sub(p1,.4,1))),0,q2)+.018*Math.sin(tm*.35),pit=mix(mix(0,.13,io(sub(p1,.4,1))),.03,q2),ty=mix(mix(300,190,sub(p1,.4,1)),300,q2),d=mix(mix(1500,1470,sub(p1,.4,1)),1570,q2),cy=mix(mix(540,690,sub(p1,.4,1)),606,q2),f=1500;
  const cyw=Math.cos(yaw),syw=Math.sin(yaw),cp=Math.cos(pit),sp=Math.sin(pit);
  const P=(x,y,z,fw=0)=>{y-=ty;const a=x*cyw-z*syw,b=x*syw+z*cyw,yy=y*cp-b*sp,zz=y*sp+b*cp,q=d-fw-zz;if(q<40)return null;const s=f/q;return[960+a*s,cy-yy*s,s]};
  /* 먼지 */
  const fw=dash*2600;for(const [x,y,z,r] of DUST){const o=P(x,y+300,z-1500+((fw*1.0)%3600),0);if(!o)continue;const a=(.25+.6*r)*mix(sub(p1,0,.2),1,p1>.5?1:0)*(p1>0?1:0);if(a<=0)continue;g.globalAlpha=a*.75;const R=(.7+1.3*r)*Math.min(2.4,o[2]*1.4);g.fillStyle='#DCE6FF';if(dash>0&&p1<.6){const st=Math.min(150,60*o[2]*sub(p1,.05,.35)*(1-sub(p1,.42,.6)));const an=Math.atan2(o[1]-540,o[0]-960);g.strokeStyle='#BFD0FF';g.lineWidth=R;line(o[0],o[1],o[0]+Math.cos(an)*st,o[1]+Math.sin(an)*st)}else g.fillRect(o[0],o[1],R,R)}
  g.globalAlpha=1;
  const lab=[];
  /* 바닥 선과 눈금 */
  const ax=out(sub(p1,.55,.85));
  if(ax>0){const a=P(X0B(-.3),0,0),b=P(mix(X0B(-.3),X0B(2.2),ax),0,0);const q=g.createLinearGradient(a[0],0,b[0],0);for(let c=-.3;c<=2.2;c+=.1)q.addColorStop(cl((c+.3)/2.5),rgb(ramp(LB,c),.95));g.strokeStyle=q;g.lineWidth=3;line(a[0],a[1],b[0],b[1]);g.globalAlpha=.25;g.lineWidth=14;line(a[0],a[1],b[0],b[1]);g.globalAlpha=1;
    for(const c of [0,.5,1,1.5,2]){const o=P(X0B(c),0,0);lab.push([sgn(c).replace('0.0','0'),o[0],o[1]+44,(30+10*(o[2]-.9)),sub(ax,.6,1),'500'])}
    const m=P(X0B(1),0,0);lab.push(['색지수 B − V',m[0],m[1]+98,36,sub(ax,.8,1),'500'])}
  /* 별 */
  const rise=i=>{const dl=.12+.34*sub(S.c[i],-.12,1.8)+.1*R1[i];return io(sub(p2,dl,dl+.42))};
  const up=sub(p2,.3,1);
  for(let i=0;i<N;i++){const c=cb[i],G=glow(c);
    if(p1<.5&&p1>0){const o=P(S.x[i]-960,840-S.y[i],(R1[i]-.5)*1100,dash*1700);if(o){const a=sub(p1,0,.12)*(1-sub(p1,.36,.5)),R=cl(15*10**(-.06*(S.v[i]-2.87)),2.4,15)*4.2*Math.min(o[2],3.2);g.globalAlpha=a;g.drawImage(G,o[0]-R/2,o[1]-R/2,R,R)}}
    if(p1>.34){const dl=.36+.26*sub(S.c[i],-.12,1.8)+.08*R2[i],t=io(sub(p1,dl,dl+.3)),an=R1[i]*TAU+(1-t)*2.6,rr=1500+900*R2[i];
      const lx=P1.x[i]-1025,ly=P1.y[i]*1.02,t2=rise(i),x=mix(mix(Math.cos(an)*rr,lx,t),X0B(S.c[i]),t2),y=mix(mix(300+Math.sin(an)*rr*.6,ly,t),(19-S.v[i])*36,t2),z=mix((R3[i]-.5)*1600,(R3[i]-.5)*mix(110,50,t2),t);
      const a=sub(p1,dl-.06,dl+.08),o=P(x,y,z);if(!o||a<=0)continue;const R=mix(56,50,t2)*o[2]*(1+.05*Math.sin(tm*2+R1[i]*40)),fl=P(x,0,z);
      if(p1<1&&t<1){const an2=an+.10*(1-t),o2=P(mix(Math.cos(an2)*rr,lx,t*.96),mix(300+Math.sin(an2)*rr*.6,ly,t*.96),z);if(o2){g.strokeStyle=rgb(c,.4*a);g.lineWidth=3;line(o[0],o[1],o2[0],o2[1])}}
      if(up>0&&fl){g.globalAlpha=.16*t2;g.drawImage(beam(c),o[0]-9,o[1],18,Math.max(0,fl[1]-o[1]))}
      if(fl&&t>.7){const yy=2*fl[1]-o[1];g.globalAlpha=.26*a*(t-.7)/.3*(1-sub(yy-fl[1],0,mix(230,170,t2)));if(g.globalAlpha>.01)g.drawImage(G,o[0]-R/2,yy-R/2,R,R*1.25)}
      g.globalAlpha=a*mix(1,.82,t2);g.drawImage(G,o[0]-R/2,o[1]-R/2,R,R)}
    g.globalAlpha=1}
  g.globalCompositeOperation='source-over';
  /* 세로축 */
  const ay=out(sub(p2,.4,.8));if(ay>0){const b=P(X0B(-.3),0,0),t=P(X0B(-.3),620*ay,0);g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=2;line(b[0],b[1],t[0],t[1]);for(const v of [5,10,15]){const o=P(X0B(-.3),(19-v)*36,0),e=P(X0B(2.2),(19-v)*36,0),al=sub(ay,.5,1);g.globalAlpha=.16*al;line(o[0],o[1],e[0],e[1]);g.globalAlpha=1;lab.push([String(v),o[0]-30,o[1],34,al,'500'])}const m=P(X0B(-.3),320,0);g.save();g.globalAlpha=sub(ay,.6,1);g.translate(m[0]-98,m[1]);g.rotate(-Math.PI/2);txt('겉보기 등급 V',0,0,'500 36px Pret','#fff');g.restore();g.globalAlpha=1}
  for(const [t,x,y,s,a,w] of lab){g.globalAlpha=a;txt(t,x,y,w+' '+s.toFixed(0)+'px Pret','#fff')}g.globalAlpha=1;
}
const X0B=c=>X(c)-1025;
/* ───── 여기까지 ───── */
return (u,t)=>{clock=t;ready=isReady();B(u)};
}
