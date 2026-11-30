/* Maat: la guía de ForMAATe, en un solo módulo para la página de prueba (maatilda-cara.html) y para el juego (index.html).
   Modelo 3.0 de Tripo (una sola malla, cara lisa) con: ojos, cejas y boca dibujados y animados encima de la cara,
   pelo que se balancea, broche con el logo de Maat, aretes de perla dorada, alas de plumas, chispas y pose de hada.
   Uso: const m = crearMaatilda({canvas, base:'', fondo:0xdde8ec|null, alas:true, hada:true});
        m.listo.then(...); m.hablar(texto, expresion[, tiempos]); m.ponerExpr('feliz'); m.encuadre('cuerpo'|'cara'); m.mirar(x,y) */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {DecalGeometry} from 'three/addons/geometries/DecalGeometry.js';

export function crearMaatilda(op={}){
const base=op.base||'', conAlas=op.alas!==false, hada=op.hada!==false, vivo=op.vivo!==false;   // vivo: luz de retrato y colores más vivos (aprobado por Erik; vivo:false vuelve a la luz plana)
const MODELO = base+'modelos/maatilda3.glb';
/* Dónde están los rasgos pintados, medidos en la vista frontal de calibración (480 × 776 px).
   Cada calcomanía tapa el rasgo pintado con piel y dibuja encima el rasgo animado. */
const CAL = {w:480, h:776, cara:400,
  ojoI:{x:128,y:350,w:190,h:160,tol:.22}, ojoD:{x:346,y:350,w:190,h:160,tol:.22},
  cejaI:{x:138,y:244,w:144,h:76,ref:[182,252]}, cejaD:{x:336,y:242,w:144,h:76,ref:[292,250]},
  boca:{x:237,y:540,w:170,h:112,tol:.5},
  piel:[{x:110,y:450},{x:360,y:450},{x:237,y:300}]};
/* rasgos dibujados, en las mismas medidas de la calibración */
const OJO={'-1':{cx:128,cy:358,rx:60,ry:52}, '1':{cx:346,cy:358,rx:60,ry:52}};
const CEJA={'-1':{x0:182,x1:82,y:246}, '1':{x0:292,x1:392,y:244}};
const BOCA={cx:237,cy:530,an:50};

const r=new THREE.WebGLRenderer({antialias:true,canvas:op.canvas,alpha:op.fondo==null,premultipliedAlpha:false});
r.setPixelRatio(Math.min(devicePixelRatio,2)); r.outputColorSpace=THREE.SRGBColorSpace;
// tono: ACES con exposición normal; los colores vivos salen de la luz de retrato y de avivar la textura (ver VIVO)
r.toneMapping=THREE.ACESFilmicToneMapping; r.toneMappingExposure=op.exposicion||1.0;   // exposicion: más luz en escenas oscuras (SepaR³a usa 1,4)
if(op.fondo==null) r.setClearColor(0x000000,0);
const s=new THREE.Scene(); if(op.fondo!=null) s.background=new THREE.Color(op.fondo);
s.environment=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;
if(vivo){ /* luz de retrato: principal cálida arriba a la derecha, relleno suave del otro lado, contraluz que dibuja la silueta y un cielo tenue */
  s.add(new THREE.HemisphereLight(0xfff6ea,0x8a7a6a,.55));
  const sol=new THREE.DirectionalLight(0xfff0dc,2.3); sol.position.set(1.2,2,2.6); s.add(sol);
  const relleno=new THREE.DirectionalLight(0xdfe9ff,.7); relleno.position.set(-2,.8,1.6); s.add(relleno);
  const contraluz=new THREE.DirectionalLight(0xfff4dd,1.6); contraluz.position.set(-.6,1.8,-2.6); s.add(contraluz);
} else { s.add(new THREE.HemisphereLight(0xffffff,0x888888,1.1)); const sol=new THREE.DirectionalLight(0xffffff,1.4); sol.position.set(1,2,3); s.add(sol); }
const cam=new THREE.PerspectiveCamera(30,1,.001,100);
function tam(w,h){ r.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix(); }

/* ---------- estado de la cara ---------- */
const F={ parp:0, mirada:new THREE.Vector2(), objMirada:new THREE.Vector2(), expr:'normal',
  ojo:{abre:1, tam:1, feliz:0}, ceja:{y:0, ang:0}, boca:{abre:0, ancho:1, redondo:0, sonrisa:1}, obj:null, habla:null };
const EXPR={
  normal:     {ojo:{abre:1,tam:1,feliz:0},     ceja:{y:0,ang:0},      boca:{sonrisa:1}},
  feliz:      {ojo:{abre:1,tam:1,feliz:.22},     ceja:{y:.25,ang:0},    boca:{sonrisa:1.8}},
  sorpresa:   {ojo:{abre:1,tam:1.14,feliz:0},  ceja:{y:.6,ang:0},     boca:{sonrisa:.2}},
  preocupada: {ojo:{abre:.82,tam:1,feliz:0},   ceja:{y:.15,ang:.45},  boca:{sonrisa:-.4}},
  advertencia:{ojo:{abre:.78,tam:1,feliz:0},   ceja:{y:-.25,ang:-.45},boca:{sonrisa:0}},
  orgullosa:  {ojo:{abre:.85,tam:1,feliz:.12},   ceja:{y:.2,ang:0},     boca:{sonrisa:1.1}},
};
const NOMBRES={normal:'🙂 Normal',feliz:'😄 Feliz',sorpresa:'😮 Sorpresa',preocupada:'😟 Preocupada',advertencia:'☝️ Advertencia',orgullosa:'😌 Orgullosa'};
let piel='#e2a06e';

/* ---------- dibujo de los rasgos ---------- */
function lienzo(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
function aCal(g,w,def){ const k=w/def.w; g.setTransform(k,0,0,k,-(def.x-def.w/2)*k,-(def.y-def.h/2)*k); }
function fondoPiel(g,w,h,col,borde,bordeY){ // piel opaca con bordes difuminados
  g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,w,h); g.globalCompositeOperation='source-over'; g.fillStyle=col; g.fillRect(0,0,w,h);
  const f=borde||.16; g.globalCompositeOperation='destination-in';
  let gr=g.createLinearGradient(0,0,w,0); gr.addColorStop(0,'#0000'); gr.addColorStop(f,'#000'); gr.addColorStop(1-f,'#000'); gr.addColorStop(1,'#0000'); g.fillStyle=gr; g.fillRect(0,0,w,h);
  const fy=bordeY||f; gr=g.createLinearGradient(0,0,0,h); gr.addColorStop(0,'#0000'); gr.addColorStop(fy,'#000'); gr.addColorStop(1-fy,'#000'); gr.addColorStop(1,'#0000'); g.fillStyle=gr; g.fillRect(0,0,w,h);
  g.globalCompositeOperation='source-over'; }
const L=(a,b,t)=>a+(b-a)*t, LP=(p,q,t)=>p.map((v,i)=>[L(v[0],q[i][0],t),L(v[1],q[i][1],t)]);
const curva=(g,c,mover=true)=>{ mover?g.moveTo(...c[0]):g.lineTo(...c[0]); g.bezierCurveTo(...c[1],...c[2],...c[3]); };
const enCurva=(c,t)=>{ const u=1-t; return [0,1].map(i=>u*u*u*c[0][i]+3*u*u*t*c[1][i]+3*u*t*t*c[2][i]+t*t*t*c[3][i]); };
const inversa=c=>[c[3],c[2],c[1],c[0]];
function sombra(col,f){ const n=parseInt(col.slice(1),16); return 'rgb('+[n>>16,(n>>8)&255,n&255].map(v=>Math.round(v*f)).join(',')+')'; }
/* ojos al estilo de Campanita: grandes y redondos abajo; el párpado de arriba hace un arco alto con una línea negra gruesa
   que engorda hacia afuera y termina en una colita hacia arriba con pestañas cortas; la esquina de afuera más alta que la de adentro;
   el iris es muy grande y queda un poco tapado arriba por el párpado; línea de abajo fina; pliegue tenue sobre el párpado. */
function dibujarOjo(g,w,h,lado,col,def){
  g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,w,h); aCal(g,w,def);
  const E=OJO[lado], o=lado, {cx,cy,rx,ry}=E;
  // forma del ojo (de la esquina de afuera a la de adentro)
  const O=[cx+o*rx*1.02,cy-ry*.28], I=[cx-o*rx*.9,cy+ry*.18];
  const ARR=[O,[cx+o*rx*.82,cy-ry*1.28],[cx-o*rx*.55,cy-ry*1.32],I];
  const ABA=[O,[cx+o*rx*.9,cy+ry*1.05],[cx-o*rx*.6,cy+ry*1.2],I];
  const ARCO=[O,[cx+o*rx*.5,cy-ry*.7],[cx-o*rx*.45,cy-ry*.66],I];  // ojo feliz: arco hacia arriba
  const fel=Math.max(0,Math.min(1,F.ojo.feliz)), abre=Math.max(0,Math.min(1,F.ojo.abre*(1-F.parp)));
  const cerr=Math.max(1-abre,fel);
  const inf=LP(ABA,ARCO,fel), sup=LP(ARR,LP(ABA,ARCO,fel),cerr);
  // cuenca: sombra suave arriba (profundidad)
  { const sg=g.createRadialGradient(cx,cy-ry*.6,ry*.5,cx,cy-ry*.6,ry*1.3); sg.addColorStop(0,'rgba(120,55,35,.16)'); sg.addColorStop(1,'rgba(120,55,35,0)');
    g.fillStyle=sg; g.beginPath(); g.ellipse(cx,cy-ry*.6,rx*1.35,ry*1.3,0,0,7); g.fill(); }
  // pliegue del párpado: una línea tenue que acompaña el arco de arriba
  { const pl=[ARR[0],ARR[1],ARR[2],ARR[3]].map(([x,y])=>[x,y-ry*.34]); g.lineCap='round'; g.strokeStyle='rgba(150,80,65,'+(.38*(1-fel))+')'; g.lineWidth=2.2;
    g.beginPath(); for(let k=0;k<=14;k++){ const q=enCurva(pl,.12+k/14*.62); k?g.lineTo(...q):g.moveTo(...q); } g.stroke(); }
  // solo se dibuja lo que queda entre los dos párpados
  g.save(); g.beginPath(); curva(g,ARR); curva(g,inversa(ABA),false); g.closePath(); g.clip();
  g.beginPath(); curva(g,sup); curva(g,inversa(inf),false); g.closePath(); g.clip();
  let gr=g.createRadialGradient(cx,cy+ry*.2,ry*.3,cx,cy,rx*1.15); gr.addColorStop(0,'#ffffff'); gr.addColorStop(.6,'#f7f2ee'); gr.addColorStop(1,'#cfc2ba'); g.fillStyle=gr; g.fillRect(cx-rx*1.4,cy-ry*1.5,rx*2.8,ry*3);
  // iris muy grande, un poco tapado arriba por el párpado
  const t=F.ojo.tam, ir=ry*.82*t, ix=cx+F.mirada.x*rx*.34-o*rx*.06, iy=cy+ry*.12+F.mirada.y*ry*.16;
  gr=g.createRadialGradient(ix-ir*.2,iy+ir*.5,ir*.05,ix,iy,ir); gr.addColorStop(0,'#f2b466'); gr.addColorStop(.42,'#b8682a'); gr.addColorStop(.82,'#633015'); gr.addColorStop(1,'#2a1308');
  g.fillStyle=gr; g.beginPath(); g.arc(ix,iy,ir,0,7); g.fill();
  g.strokeStyle='rgba(40,18,8,.55)'; g.lineWidth=2.4; g.stroke();   // aro oscuro del iris
  g.fillStyle='#120704'; g.beginPath(); g.arc(ix,iy,ir*(t>1.05?.36:.43),0,7); g.fill();
  // el brillo es el reflejo de la luz: queda casi quieto aunque el ojo se mueva
  const bx=cx+rx*.24+F.mirada.x*rx*.08, by=cy-ry*.22+F.mirada.y*ry*.05, br=ry*.24;
  g.save(); g.beginPath(); g.arc(ix,iy,ir*1.02,0,7); g.clip();
  gr=g.createRadialGradient(bx,by,0,bx,by,br); gr.addColorStop(0,'rgba(255,255,255,.97)'); gr.addColorStop(.55,'rgba(255,255,255,.92)'); gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr; g.beginPath(); g.arc(bx,by,br,0,7); g.fill(); g.restore();
  // sombra que deja el párpado sobre el ojo
  g.save(); g.translate(0,ry*.14); g.beginPath(); curva(g,sup); g.lineTo(cx-o*rx*1.4,cy-ry*2); g.lineTo(cx+o*rx*1.4,cy-ry*2); g.closePath();
  g.fillStyle='rgba(70,30,15,.3)'; g.fill(); g.restore();
  g.restore();
  // línea de abajo, fina y suave
  g.lineCap='round'; g.strokeStyle='rgba(95,45,25,'+(.5*(1-fel)*(1-cerr*.7))+')'; g.lineWidth=1.8;
  g.beginPath(); for(let k=0;k<=14;k++){ const q=enCurva(inf,k/14*.72); k?g.lineTo(...q):g.moveTo(...q); } g.stroke();
  // línea de pestañas sobre el borde del párpado: gruesa afuera, fina adentro
  g.save(); g.shadowColor='rgba(60,20,10,.45)'; g.shadowBlur=8; g.shadowOffsetY=4;
  g.fillStyle='#1a0c06'; const N=26, gro=k=>L(24,7,Math.pow(k,.8)); const pts=[]; for(let k=0;k<=N;k++) pts.push(enCurva(sup,k/N));
  g.beginPath(); pts.forEach((q,k)=>{ const gg=gro(k/N); k?g.lineTo(q[0],q[1]-gg*.72):g.moveTo(q[0],q[1]-gg*.72); });
  for(let k=N;k>=0;k--){ const q=pts[k], gg=gro(k/N); g.lineTo(q[0],q[1]+gg*.22); } g.closePath(); g.fill();
  // colita hacia arriba y afuera en la esquina
  g.beginPath(); g.moveTo(O[0]-o*8,O[1]-15); g.quadraticCurveTo(O[0]+o*12,O[1]-13,O[0]+o*26,O[1]-24);
  g.quadraticCurveTo(O[0]+o*12,O[1]+2,O[0]-o*4,O[1]+4); g.closePath(); g.fill(); g.restore();
  // tres pestañas cortas hacia afuera
  g.strokeStyle='#1a0c06'; g.lineCap='round';
  [[.02,16,.95],[.1,14,.7],[.19,11,.45]].forEach(([tt,lar,an])=>{ const q=enCurva(sup,tt); g.lineWidth=3.4; g.beginPath(); g.moveTo(q[0],q[1]-12);
    g.quadraticCurveTo(q[0]+o*lar*.5,q[1]-lar*.55-10,q[0]+o*lar*Math.cos(1.05-an),q[1]-lar*Math.sin(1.05-an)-lar*.4-10); g.stroke(); });
  g.setTransform(1,0,0,1,0,0);
}
/* cejas al estilo de Campanita: finas, en arco alto con el punto más alto hacia afuera, que bajan y se afinan en la punta */
function dibujarCeja(g,w,h,lado,col,def){
  g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,w,h); aCal(g,w,def);
  const C=CEJA[lado], dy=-F.ceja.y*20, ai=-F.ceja.ang*20, ae=F.ceja.ang*6;
  const x0=C.x0, x1=C.x1, y0=C.y+dy+ai, y1=C.y+dy+ae+18, xm=L(x0,x1,.6), ym=C.y+dy-34+(ai+ae)*.3;
  const forma=()=>{ g.beginPath(); g.moveTo(x0,y0-5.5); g.quadraticCurveTo(xm,ym-9,x1,y1);
    g.quadraticCurveTo(xm,ym+4,x0,y0+5.5); g.closePath(); };
  g.save(); g.shadowColor='rgba(80,35,15,.3)'; g.shadowBlur=8; g.shadowOffsetY=3; g.fillStyle='#5a3018'; forma(); g.fill();
  g.lineWidth=9; g.lineCap='round'; g.strokeStyle='#5a3018'; g.beginPath(); g.moveTo(x0,y0); g.lineTo(x0+(x1-x0)*.03,y0-.5); g.stroke(); g.restore();
  const gr=g.createLinearGradient(0,ym-12,0,ym+12); gr.addColorStop(0,'#7a4425'); gr.addColorStop(.6,'#5a3018'); gr.addColorStop(1,'#43230f');
  g.fillStyle=gr; forma(); g.fill();
  g.setTransform(1,0,0,1,0,0); }
function dibujarBoca(g,w,h,lado,col,def){
  g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,w,h); aCal(g,w,def);
  const {cx,cy}=BOCA, son=F.boca.sonrisa, red=F.boca.redondo;
  const an=BOCA.an*F.boca.ancho*(1-red*.38)*(1+Math.max(0,son-1)*.12);
  // al sonreír de verdad, la boca se abre un poco y se ven los dientes
  const ab=Math.max(0,F.boca.abre)+Math.max(0,son-1.1)*.7;
  const ah=ab<.04?0:4+ab*40, ey=cy-son*9;            // alto de la abertura y altura de las comisuras
  const sup=[[cx-an,ey],[cx-an*.4,cy-ah*.12+son*1.5-red*ah*.2],[cx+an*.4,cy-ah*.12+son*1.5-red*ah*.2],[cx+an,ey]];
  const inf=[[cx+an,ey],[cx+an*.5,cy+ah+son*7+red*ah*.15],[cx-an*.5,cy+ah+son*7+red*ah*.15],[cx-an,ey]];
  g.lineCap='round'; g.lineJoin='round';
  let lunar;
  if(ah<1){ // boca cerrada: labios llenos, coral rosado, bordes suaves y brillo de gloss
    const M=[[cx-an,ey],[cx-an*.35,cy+son*7],[cx+an*.35,cy+son*7],[cx+an,ey]], my=.25*ey+.75*(cy+son*7);
    lunar=[cx+an*.58,L(my-15.5,ey,.42)-6];
    const arriba=()=>{ g.beginPath(); g.moveTo(cx-an,ey);
      g.bezierCurveTo(cx-an*.75,my-9,cx-an*.42,my-16,cx-an*.2,my-15.5); g.quadraticCurveTo(cx-an*.07,my-15,cx,my-11);
      g.quadraticCurveTo(cx+an*.07,my-15,cx+an*.2,my-15.5); g.bezierCurveTo(cx+an*.42,my-16,cx+an*.75,my-9,cx+an,ey); curva(g,inversa(M),false); g.closePath(); };
    const abajo=()=>{ g.beginPath(); curva(g,M); g.bezierCurveTo(cx+an*.8,my+12,cx+an*.45,my+21,cx,my+21); g.bezierCurveTo(cx-an*.45,my+21,cx-an*.8,my+12,cx-an,ey); g.closePath(); };
    // halo suave del mismo color: bordes difuminados como en la pintura
    g.save(); g.shadowColor='rgba(210,90,100,.55)'; g.shadowBlur=9; g.fillStyle='#d2606c'; arriba(); g.fill(); abajo(); g.fill(); g.restore();
    // labio de arriba: más oscuro junto a la línea, con volumen en el centro
    let gr=g.createLinearGradient(0,my-16,0,my+1); gr.addColorStop(0,'#e0727b'); gr.addColorStop(.55,'#cc4f5c'); gr.addColorStop(1,'#9c3040'); g.fillStyle=gr; arriba(); g.fill();
    // labio de abajo: más lleno y claro en el centro
    gr=g.createRadialGradient(cx+3,my+8,2,cx,my+9,an*.95); gr.addColorStop(0,'#f08f92'); gr.addColorStop(.45,'#e0707a'); gr.addColorStop(.85,'#c95562'); gr.addColorStop(1,'#b44454'); g.fillStyle=gr; abajo(); g.fill();
    // comisuras un poco más oscuras
    [-1,1].forEach(d=>{ const cg=g.createRadialGradient(cx+d*an,ey,0,cx+d*an,ey,10); cg.addColorStop(0,'rgba(120,35,45,.45)'); cg.addColorStop(1,'rgba(120,35,45,0)'); g.fillStyle=cg; g.beginPath(); g.arc(cx+d*an,ey,10,0,7); g.fill(); });
    // línea entre los labios, suave
    g.save(); g.shadowColor='rgba(110,30,38,.5)'; g.shadowBlur=5; g.shadowOffsetY=1.5; g.strokeStyle='#7d2a33'; g.lineWidth=2.2; g.lineCap='round'; g.beginPath(); curva(g,M); g.stroke(); g.restore();
    // brillos de gloss: un trazo curvo y puntos de luz (la luz viene de arriba a la derecha, como en los ojos)
    g.save(); abajo(); g.clip();
    g.fillStyle='rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(cx+an*.12,my+8,an*.28,2.6,-.06,0,7); g.fill();
    g.fillStyle='rgba(255,255,255,.9)'; [[cx+an*.05,my+7.5,1.8],[cx+an*.32,my+7,1.3],[cx-an*.18,my+9,1.1],[cx+an*.5,my+5.5,.9]].forEach(([x,y,r])=>{ g.beginPath(); g.arc(x,y,r,0,7); g.fill(); });
    g.restore();
    g.save(); arriba(); g.clip(); g.fillStyle='rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(cx+an*.22,my-10,an*.13,1.7,-.25,0,7); g.fill();
    g.fillStyle='rgba(255,255,255,.85)'; g.beginPath(); g.arc(cx+an*.3,my-11,1.1,0,7); g.fill(); g.restore();
    // sombra suave bajo el labio de abajo
    g.strokeStyle='rgba(150,70,60,.14)'; g.lineWidth=5; g.lineCap='round'; g.beginPath(); curva(g,[[cx-an*.4,my+25],[cx-an*.15,my+28],[cx+an*.15,my+28],[cx+an*.4,my+25]]); g.stroke();
  } else {
    lunar=[cx+an*.58,L(cy-ah*.12+son*1.5-10,ey-1,.42)-6];
    g.fillStyle='#d46670'; g.beginPath(); curva(g,[[cx-an-3,ey-1],[cx-an*.4,cy-ah*.12+son*1.5-10],[cx+an*.4,cy-ah*.12+son*1.5-10],[cx+an+3,ey-1]]); curva(g,inversa(sup),false); g.fill();
    g.fillStyle='#e07f86'; g.beginPath(); curva(g,inf); g.bezierCurveTo(cx-an*.5,inf[2][1]+12,cx+an*.5,inf[1][1]+12,cx+an+2,ey+1); g.fill();
    // sombra bajo el labio de abajo
    g.strokeStyle='rgba(140,60,45,.2)'; g.lineWidth=5; g.beginPath(); curva(g,[[cx-an*.5,inf[1][1]+12],[cx-an*.2,inf[1][1]+16],[cx+an*.2,inf[1][1]+16],[cx+an*.5,inf[1][1]+12]]); g.stroke();
    g.save(); g.beginPath(); curva(g,sup); curva(g,inf,false); g.closePath();
    const gb=g.createLinearGradient(0,cy-ah*.2,0,cy+ah+son*7); gb.addColorStop(0,'#2e0810'); gb.addColorStop(1,'#6e1a26'); g.fillStyle=gb; g.fill(); g.clip();
    g.fillStyle='#fbf6f1'; g.beginPath(); g.ellipse(cx,cy-ah*.12+son*1.5,an*.78,Math.min(9,ah*.32),0,0,7); g.fill();
    g.fillStyle='#d9505f'; g.beginPath(); g.ellipse(cx,inf[1][1]+2,an*.55,ah*.38,0,0,7); g.fill();
    // sombra que hace el labio de arriba sobre los dientes
    g.fillStyle='rgba(40,5,10,.35)'; g.beginPath(); curva(g,sup); g.lineTo(cx+an,ey+6); g.bezierCurveTo(cx+an*.4,cy-ah*.12+son*1.5+5,cx-an*.4,cy-ah*.12+son*1.5+5,cx-an,ey+6); g.fill(); g.restore();
    g.strokeStyle='#9c3a44'; g.lineWidth=2; g.beginPath(); curva(g,sup); curva(g,inf,false); g.closePath(); g.stroke();
    // gloss en el labio de abajo
    const fondo=enCurva(inf,.5)[1];
    g.fillStyle='rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(cx+an*.15,fondo+5,an*.2,1.8,0,0,7); g.fill();
    g.fillStyle='rgba(255,255,255,.9)'; [[cx+an*.08,fondo+4.5,1.4],[cx+an*.34,fondo+3.5,1]].forEach(([x,y,r])=>{ g.beginPath(); g.arc(x,y,r,0,7); g.fill(); });
  }
  // lunar arriba del labio, a la izquierda de ella: va pegado al labio de arriba y se mueve con la boca
  { const lx=lunar[0], ly=lunar[1], lg=g.createRadialGradient(lx-.6,ly-.6,0,lx,ly,3.2); lg.addColorStop(0,'#5a3424'); lg.addColorStop(.7,'#4a2a1c'); lg.addColorStop(1,'rgba(74,42,28,0)');
    g.fillStyle=lg; g.beginPath(); g.arc(lx,ly,3.2,0,7); g.fill(); }
  // hoyuelos en las comisuras al sonreír
  if(son>.8){ g.strokeStyle='rgba(150,70,50,'+Math.min(.45,(son-.8)*.6)+')'; g.lineWidth=2.2; g.lineCap='round';
    [-1,1].forEach(d=>{ g.beginPath(); g.moveTo(cx+d*(an+1),ey-6); g.quadraticCurveTo(cx+d*(an+8),ey+1,cx+d*(an+2),ey+8); g.stroke(); }); }
  g.setTransform(1,0,0,1,0,0);
}

/* colores más vivos: la textura de Tripo viene algo desaturada; se le sube la saturación y un poco el contraste en la GPU */
const VIVO={sat:1.12, contraste:1.05};
function avivar(mat){ const antes=mat.onBeforeCompile; mat.envMapIntensity=.55;
  mat.onBeforeCompile=(sh,rd)=>{ antes&&antes.call(mat,sh,rd);
    sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      { float l=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722)); diffuseColor.rgb=mix(vec3(l),diffuseColor.rgb,${VIVO.sat.toFixed(2)});
        diffuseColor.rgb=clamp((diffuseColor.rgb-.5)*${VIVO.contraste.toFixed(2)}+.5,0.,1.); }`); };
  mat.needsUpdate=true; }

/* ---------- pelo que se balancea ----------
   El modelo es una sola malla: el pelo se reconoce por su color en la textura (castaño), punto por punto.
   En la GPU, cada punto de pelo se corre según qué tan abajo esté de la cabeza: la raíz casi no se mueve y las puntas sí.
   El movimiento sale de un resorte que sigue a la cabeza, más una brisa suave. */
const pelo={u:{uSway:{value:new THREE.Vector3()},uTop:{value:0},uLen:{value:1}}, v:new THREE.Vector3(), prev:null, piezas:[]};
function esPelo(r,g,b){ // castaño: oscuro, saturado y de tono rojizo-café (el dorado es más amarillo y el rojo de la banda, más puro)
  const mx=Math.max(r,g,b), mn=Math.min(r,g,b), l=.3*r+.59*g+.11*b; if(l<14||l>120||mx-mn<25) return false;
  const sat=(mx-mn)/mx; if(sat<.45||r!==mx||g<b) return false;
  const tono=60*(g-b)/(mx-mn); return tono>8 && tono<31 && r<g*2.7; }
function prepararPelo(mallas,cadera){
  for(const x of mallas){ if(!x.isSkinnedMesh||!x.material.map) continue;
    const img=x.material.map.image, c=document.createElement('canvas'); c.width=img.width; c.height=img.height;
    const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(img,0,0); const d=g.getImageData(0,0,c.width,c.height).data;
    const uv=x.geometry.attributes.uv, n=uv.count, peso=new Float32Array(n), vp=new THREE.Vector3(); let k=0;
    for(let i=0;i<n;i++){ const px=Math.min(c.width-1,Math.max(0,Math.floor(uv.getX(i)*c.width))), py=Math.min(c.height-1,Math.max(0,Math.floor(uv.getY(i)*c.height)));
      const o=(py*c.width+px)*4; if(!esPelo(d[o],d[o+1],d[o+2])) continue;
      x.getVertexPosition(i,vp); vp.applyMatrix4(x.matrixWorld); if(vp.y<cadera) continue;   // el pelo no baja de la cintura
      peso[i]=1; k++; }
    x.geometry.setAttribute('aPelo',new THREE.BufferAttribute(peso,1));
    const mat=x.material.clone(); mat.onBeforeCompile=sh=>{ Object.assign(sh.uniforms,pelo.u);
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aPelo; uniform vec3 uSway; uniform float uTop; uniform float uLen;')
        .replace('#include <project_vertex>',`vec4 mundo = modelMatrix * vec4( transformed, 1.0 );
          float pw = clamp( ( uTop - mundo.y ) / uLen, 0.0, 1.0 ); pw = pw * pw * aPelo;
          mundo.xyz += uSway * pw;
          vec4 mvPosition = viewMatrix * mundo; gl_Position = projectionMatrix * mvPosition;`); };
    x.material=mat; pelo.piezas.push(x); pelo.puntos=k; } }
/* ---------- hebilla ----------
   La hebilla del modelo salió con gemas abultadas. Se reemplaza por un broche con el logo de Maat hecho en código.
   La vieja se aplana hacia el cinturón para que quede escondida detrás:
   solo se mueven sus propios puntos (se reconocen por color), la tela del vestido no se toca. */
const HEB={c:[0.002,0.468], r:0.058, base:0.087, factor:0.12, escala:1.15};
/* pieza que se deforma con la malla: cada punto copia los huesos y pesos del punto más cercano del modelo */
function pegarConHuesos(malla,geo,material){
  const pos=malla.geometry.attributes.position, si=malla.geometry.attributes.skinIndex, sw=malla.geometry.attributes.skinWeight;
  const inv=malla.matrixWorld.clone().invert(), v=new THREE.Vector3(), cerca=[];
  const caja=new THREE.Box3().setFromBufferAttribute(geo.attributes.position).expandByScalar(.02);
  for(let i=0;i<pos.count;i++){ v.fromBufferAttribute(pos,i).applyMatrix4(malla.matrixWorld); if(caja.containsPoint(v)) cerca.push([i,v.x,v.y,v.z]); }
  const gp=geo.attributes.position, gn=geo.attributes.normal, n=gp.count, SI=new Float32Array(n*4), SW=new Float32Array(n*4);
  for(let k=0;k<n;k++){ v.fromBufferAttribute(gp,k); let mejor=0,md=1e9; for(const [i,x,y,z] of cerca){ const d=(x-v.x)**2+(y-v.y)**2+(z-v.z)**2; if(d<md){md=d;mejor=i;} }
    for(let j=0;j<4;j++){ SI[k*4+j]=si.getComponent(mejor,j); SW[k*4+j]=sw.getComponent(mejor,j); }
    v.applyMatrix4(inv); gp.setXYZ(k,v.x,v.y,v.z); if(gn){ v.fromBufferAttribute(gn,k).transformDirection(inv); gn.setXYZ(k,v.x,v.y,v.z); } }
  geo.setAttribute('skinIndex',new THREE.Float32BufferAttribute(SI,4)); geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(SW,4));
  const me=new THREE.SkinnedMesh(geo,material); me.position.copy(malla.position); me.quaternion.copy(malla.quaternion); me.scale.copy(malla.scale);
  malla.parent.add(me); me.bind(malla.skeleton,malla.bindMatrix); me.frustumCulled=false; return me; }
/* broche con el logo de Maat: base dorada redonda y los cuatro pétalos del logo, cada uno engastado en su marco dorado.
   Va pegado al esqueleto, encima de la hebilla vieja ya aplanada, así que no flota ni deforma el cuerpo. */
const BROCHE={radio:0.033, grosor:0.005, alto:0.006, ancho:0.058};
function redondeado(pts,r){ const sh=new THREE.Shape(), n=pts.length;
  for(let i=0;i<n;i++){ const a=pts[(i+n-1)%n], b=pts[i], c=pts[(i+1)%n];
    const d1=new THREE.Vector2(a[0]-b[0],a[1]-b[1]).normalize().multiplyScalar(r), d2=new THREE.Vector2(c[0]-b[0],c[1]-b[1]).normalize().multiplyScalar(r);
    const p1=[b[0]+d1.x,b[1]+d1.y], p2=[b[0]+d2.x,b[1]+d2.y]; i?sh.lineTo(...p1):sh.moveTo(...p1); sh.quadraticCurveTo(b[0],b[1],...p2); }
  sh.closePath(); return sh; }
function taparHebillaVieja(malla){
  // alrededor del broche queda la hebilla vieja aplanada: se pinta encima la tela del vestido y el cinturón que pasa por detrás
  const EXT=0.066, cinta=0.0136, px=v=>v/EXT*256;
  const capa=(dibujar,material,orden)=>{ const c=document.createElement('canvas'); c.width=c.height=512; const g=c.getContext('2d'); dibujar(g);
    const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=8; Object.assign(material,{map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4-orden});
    const geo=new DecalGeometry(malla,new THREE.Vector3(HEB.c[0],HEB.c[1],HEB.base+.003),new THREE.Euler(0,0,0),new THREE.Vector3(EXT*2,EXT*2,0.05));
    const pz=geo.attributes.position, nz=geo.attributes.normal, e=.0003*(orden+1); for(let i=0;i<pz.count;i++) pz.setXYZ(i,pz.getX(i)+nz.getX(i)*e,pz.getY(i)+nz.getY(i)*e,pz.getZ(i)+nz.getZ(i)*e);
    const me=pegarConHuesos(malla,geo,material); me.renderOrder=3+orden; };
  capa(g=>{ const rb=g.createRadialGradient(256,256,px(HEB.r),256,256,256); rb.addColorStop(0,'rgba(236,231,223,1)'); rb.addColorStop(.55,'rgba(236,231,223,.9)'); rb.addColorStop(1,'rgba(236,231,223,0)');
    g.fillStyle=rb; g.beginPath(); g.arc(256,256,256,0,7); g.fill(); }, new THREE.MeshStandardMaterial({roughness:.85}), 0);
  capa(g=>{ const h=px(cinta); const gr=g.createLinearGradient(0,256-h,0,256+h); gr.addColorStop(0,'#b88a2c'); gr.addColorStop(.1,'#fff0b8'); gr.addColorStop(.35,'#ffd979'); gr.addColorStop(.7,'#e8b54e'); gr.addColorStop(.92,'#c48f2e'); gr.addColorStop(1,'#9c6f1c');
    g.fillStyle=gr; g.fillRect(0,256-h,512,2*h); g.globalCompositeOperation='destination-in'; const fx=g.createLinearGradient(0,0,512,0); fx.addColorStop(0,'#0000'); fx.addColorStop(.08,'#000'); fx.addColorStop(.92,'#000'); fx.addColorStop(1,'#0000'); g.fillStyle=fx; g.fillRect(0,0,512,512); },
    new THREE.MeshStandardMaterial({metalness:.35,roughness:.3}), 1); }
function ponerHebilla(malla){
  taparHebillaVieja(malla);
  const W=1226, Hh=1149, cx=640, cy=575, esc=BROCHE.ancho/1030, z0=HEB.base+.001;
  // contornos de los pétalos sacados de la imagen del logo
  const P=[ {pts:[[352,256],[466,84],[494,70],[708,122],[728,152],[664,516]], lado:0x4f6a3a},
            {pts:[[688,520],[894,224],[926,214],[1126,324],[1134,344],[1092,546],[1080,552]], lado:0x8f98a3},
            {pts:[[552,916],[652,568],[700,562],[1034,786],[1058,822],[902,1056],[874,1060],[586,954]], lado:0x8f2a1f},
            {pts:[[108,714],[124,576],[180,438],[214,434],[630,540],[446,874],[414,878]], lado:0x3a5f9c} ];
  const tex=new THREE.TextureLoader().load(base+'logo-maat-color.png'); tex.colorSpace=THREE.SRGBColorSpace; tex.repeat.set(1/W,1/Hh); tex.anisotropy=8;
  const cara=new THREE.MeshPhysicalMaterial({map:tex,roughness:.25,clearcoat:1,clearcoatRoughness:.1});
  const oro=new THREE.MeshStandardMaterial({color:0xf3c862,metalness:.7,roughness:.3,emissive:0x2a1a00});
  const enMundo=(geo,mat)=>pegarConHuesos(malla,geo,mat);
  const aMundo=(geo,z)=>{ geo.translate(-cx,-(Hh-cy),0); geo.scale(esc,esc,esc); geo.translate(HEB.c[0],HEB.c[1],z); return geo; };
  // base: disco dorado con canto redondeado
  const disco=new THREE.CylinderGeometry(BROCHE.radio,BROCHE.radio*1.02,BROCHE.grosor,72,1); disco.rotateX(Math.PI/2); disco.translate(HEB.c[0],HEB.c[1],z0+BROCHE.grosor/2);
  enMundo(disco,oro);
  const aro=new THREE.TorusGeometry(BROCHE.radio*.98,BROCHE.grosor*.45,14,96); aro.translate(HEB.c[0],HEB.c[1],z0+BROCHE.grosor); enMundo(aro,oro);
  const zp=(z0+BROCHE.grosor)/esc;
  for(const p of P){ const pts=p.pts.map(([x,y])=>[x,Hh-y]);
    // marco dorado: el mismo pétalo, un poco más grande
    const cxp=pts.reduce((a,q)=>a+q[0],0)/pts.length, cyp=pts.reduce((a,q)=>a+q[1],0)/pts.length;
    const marco=new THREE.ExtrudeGeometry(redondeado(pts.map(([x,y])=>[cxp+(x-cxp)*1.12,cyp+(y-cyp)*1.12]),22),{depth:40,bevelEnabled:true,bevelThickness:14,bevelSize:10,bevelSegments:3,curveSegments:6});
    marco.translate(0,0,zp); enMundo(aMundo(marco,0),oro);
    // gema con la imagen del logo al frente
    const gema=new THREE.ExtrudeGeometry(redondeado(pts,18),{depth:50,bevelEnabled:true,bevelThickness:22,bevelSize:6,bevelSegments:4,curveSegments:6});
    gema.translate(0,0,zp+30); const g2=aMundo(gema,0);
    pegarConHuesos(malla,g2,[cara,new THREE.MeshPhysicalMaterial({color:p.lado,roughness:.3,clearcoat:1})]); } }
function bajarHebilla(malla){
  const pos=malla.geometry.attributes.position, uv=malla.geometry.attributes.uv, v=new THREE.Vector3(), inv=malla.matrixWorld.clone().invert();
  const img=malla.material.map.image, c=document.createElement('canvas'); c.width=img.width; c.height=img.height; const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(img,0,0);
  const d=g.getImageData(0,0,c.width,c.height).data; let k=0;
  const esTela=i=>{ const x=Math.min(c.width-1,Math.floor(uv.getX(i)*c.width)), y=Math.min(c.height-1,Math.floor(uv.getY(i)*c.height)), o=(y*c.width+x)*4;
    const r=d[o],gg=d[o+1],b=d[o+2], mx=Math.max(r,gg,b), mn=Math.min(r,gg,b); return mx>200 && (mx-mn)/mx<.13 && r>=b; };   // blanco crema del vestido
  for(let i=0;i<pos.count;i++){ v.fromBufferAttribute(pos,i).applyMatrix4(malla.matrixWorld);
    if(v.z<=HEB.base) continue; const r=Math.hypot(v.x-HEB.c[0],v.y-HEB.c[1]); if(r>HEB.r||esTela(i)) continue;
    v.z=HEB.base+(v.z-HEB.base)*HEB.factor; v.applyMatrix4(inv); pos.setXYZ(i,v.x,v.y,v.z); k++; }
  pos.needsUpdate=true; return k; }

/* ---------- aretes ----------
   Perlas doradas del mismo material de los brazaletes. El cinturón y la hebilla se dejan como vienen en el modelo. */
const LOBULOS=[[-0.088,0.6556,0.019,-1],[0.0918,0.6556,0.019,1]];   // lóbulo, en la parte cercana a la cara (medido en reposo)
const ORO=new THREE.MeshStandardMaterial({color:0xdcae4a,metalness:1,roughness:.28});
function ponerAretes(puntos){ for(const [p,lado] of puntos){ if(!p) continue;
    const perla=new THREE.Mesh(new THREE.SphereGeometry(alto*.009,24,16),ORO); perla.position.copy(p).add(new THREE.Vector3(lado*.0022,-.0008,.0016));
    s.add(perla); perla.updateMatrixWorld(true); cabeza.attach(perla); } }

/* los brazos del reposo quedan muy pegados a la falda: se abren un poco hacia afuera después de la animación */
const BRAZOS={ang:.1, huesos:[]};
function abrirBrazos(){ for(const [b,sg] of BRAZOS.huesos) b.rotateZ(sg*BRAZOS.ang); }
/* la animación de reposo del modelo dobla la muñeca izquierda unos 70° (la mano se ve torcida); se endereza a su posición de origen */
const MUNECAS=[];
function enderezarMunecas(){ for(const [b,q0] of MUNECAS) b.quaternion.copy(q0); }
function moverPelo(dt,now){
  if(!cabeza||!pelo.piezas.length||dt<=0) return;
  const p=cabeza.getWorldPosition(new THREE.Vector3());
  pelo.u.uTop.value=p.y+alto*.06; pelo.u.uLen.value=alto*.55;
  const vel=pelo.prev? p.clone().sub(pelo.prev).divideScalar(dt) : new THREE.Vector3(); pelo.prev=p.clone();
  // el pelo se queda atrás cuando la cabeza se mueve, y una brisa lo mece
  const meta=vel.multiplyScalar(-.09).add(new THREE.Vector3(Math.sin(now*1.3)*alto*.006,0,Math.sin(now*.9+1)*alto*.004));
  meta.y=0; const S=pelo.u.uSway.value;
  const acc=meta.sub(S).multiplyScalar(40).sub(pelo.v.clone().multiplyScalar(7));
  pelo.v.addScaledVector(acc,dt); S.addScaledVector(pelo.v,dt); S.clampLength(0,alto*.08); }

/* ---------- alas de plumas y chispas (hechas en código) ---------- */
/* una pluma dibujada con detalle: raquis, barbas finas, borde suave, punta dorada y una sombra leve hacia la base */
function texPluma(tono){ const W=96, H=384, c=document.createElement('canvas'); c.width=W; c.height=H; const g=c.getContext('2d');
  const forma=()=>{ g.beginPath(); g.moveTo(W/2,H-6); g.bezierCurveTo(W*.02,H*.66,W*.12,H*.16,W*.5,4); g.bezierCurveTo(W*.9,H*.18,W*.98,H*.66,W/2,H-6); g.closePath(); };
  let gr=g.createLinearGradient(0,H,0,0); gr.addColorStop(0,'#efe6d2'); gr.addColorStop(.35,'#fffdf8'); gr.addColorStop(.78,'#fff9ec'); gr.addColorStop(.93,tono||'#f1d589'); gr.addColorStop(1,'#d9ad4a');
  g.save(); forma(); g.clip(); g.fillStyle=gr; g.fillRect(0,0,W,H);
  // sombra hacia la base y hacia el borde de atrás
  gr=g.createLinearGradient(0,0,W,0); gr.addColorStop(0,'rgba(120,95,60,.18)'); gr.addColorStop(.5,'rgba(0,0,0,0)'); gr.addColorStop(1,'rgba(120,95,60,.10)'); g.fillStyle=gr; g.fillRect(0,0,W,H);
  // barbas: rayitas finas en diagonal desde el raquis
  for(let y=14;y<H-10;y+=3.2){ const k=y/H, a=.10+.06*Math.random();
    g.strokeStyle=`rgba(150,120,70,${a})`; g.lineWidth=.8; g.beginPath(); g.moveTo(W/2,y); g.quadraticCurveTo(W*.3,y-8,W*.05,y-20-k*6); g.stroke();
    g.beginPath(); g.moveTo(W/2,y); g.quadraticCurveTo(W*.7,y-8,W*.95,y-20-k*6); g.stroke(); }
  // pequeñas separaciones en el borde, como plumas reales
  g.globalCompositeOperation='destination-out'; for(let n=0;n<5;n++){ const y=H*(.25+Math.random()*.55), lado=Math.random()<.5?0:W; g.beginPath(); g.moveTo(lado,y); g.lineTo(W/2+(lado?6:-6),y-14); g.lineTo(lado,y-6); g.fill(); }
  g.restore(); g.globalCompositeOperation='source-over';
  // borde un poco más oscuro para que cada pluma se lea sola
  g.save(); forma(); g.strokeStyle='rgba(140,110,60,.55)'; g.lineWidth=3; g.stroke(); g.restore();
  // raquis (el tallo central)
  gr=g.createLinearGradient(0,H,0,0); gr.addColorStop(0,'rgba(170,130,60,.9)'); gr.addColorStop(1,'rgba(200,160,80,.3)');
  g.strokeStyle=gr; g.lineWidth=2.4; g.beginPath(); g.moveTo(W/2,H-4); g.quadraticCurveTo(W/2+2,H*.5,W/2,10); g.stroke();
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; t.flipY=false; return t; }   // la base de la pluma queda pegada al ala
/* un ala como la de un ave: tres filas de plumas que salen de un brazo curvo (largas de vuelo, medianas y cobertoras cortas).
   Al estilo de las alas de la diosa Maat, las cobertoras llevan una franja suave con los colores de Maat. */
function hacerAla(lado){
  const ala=new THREE.Group();
  const mat=t=>new THREE.MeshStandardMaterial({map:t,transparent:true,alphaTest:.12,side:THREE.DoubleSide,roughness:.55,metalness:.05,emissive:0x2a2008,emissiveIntensity:.18});
  const mBlanca=mat(texPluma()), mMaat=['#cfe0a8','#a9c9e8','#f2b9a8','#f1d589'].map(c=>mat(texPluma(c)));
  const brazo=k=>new THREE.Vector3(.02+k*.30, .02+Math.sin(k*Math.PI*.55)*.20, 0);   // del hombro a la punta del ala
  const fila=(n,largo,ancho,z,desde,hasta,ang0,ang1,mats)=>{ for(let i=0;i<n;i++){ const k=i/(n-1), u=desde+(hasta-desde)*k, b=brazo(u);
      const Lg=largo*(.75+.25*Math.sin(k*Math.PI*.95)), geo=new THREE.PlaneGeometry(ancho,Lg); geo.translate(0,-Lg/2,0);
      const f=new THREE.Mesh(geo,Array.isArray(mats)?mats[i%mats.length]:mats); f.position.set(b.x,b.y,z-.002*i);
      f.rotation.z=ang0+(ang1-ang0)*k; ala.add(f); } };
  fila(13,.42,.075,-.012,.05,1,-.05,.95,mBlanca);    // plumas largas de vuelo: abajo cerca del cuerpo, hacia afuera en la punta
  fila(11,.25,.07,-.004,.04,.88,-.1,.75,mBlanca);    // medianas
  fila(9,.12,.06,.004,.02,.72,-.15,.55,mMaat);       // cobertoras con los colores de Maat
  ala.scale.x=lado; return ala; }
const alas=[], ALAS={y:.45,batir:.28}; let chispas=null, semillas=[];
function ponerAlas(espalda,cuerpo){
  const e=espalda.getWorldPosition(new THREE.Vector3());
  for(const lado of [1,-1]){ const piv=new THREE.Group(); piv.position.set(e.x+.02*lado,e.y+.06,e.z-.08); const a=hacerAla(lado); a.scale.multiplyScalar(.72); piv.add(a);
    cuerpo.add(piv); alas.push({piv,lado}); }   // van con el cuerpo (no con el hueso) para que el aleteo sea siempre hacia atrás
  const N=60, geo=new THREE.BufferGeometry(), pos=new Float32Array(N*3); geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  semillas=Array.from({length:N},()=>({a:Math.random()*6.28,r:.12+Math.random()*.22,y:Math.random()*.9,v:.5+Math.random()*1.2,sube:.04+Math.random()*.14}));
  const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d'); const gr=g.createRadialGradient(32,32,0,32,32,32); gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64);
  chispas=new THREE.Points(geo,new THREE.PointsMaterial({map:new THREE.CanvasTexture(c),color:0xffd86b,size:.02,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.9}));
  s.add(chispas); }
function moverAlas(t,dt){
  for(const a of alas){ a.piv.rotation.set(.12,a.lado*(ALAS.y+Math.sin(t*9)*ALAS.batir),0); }
  if(chispas&&H){ const arr=chispas.geometry.attributes.position.array, c=raiz.position;
    semillas.forEach((q,i)=>{ q.a+=dt*q.v; q.y+=dt*q.sube; if(q.y>1) q.y=.05; arr[i*3]=c.x+Math.cos(q.a)*q.r; arr[i*3+1]=c.y+.05+q.y*.95; arr[i*3+2]=c.z+Math.sin(q.a)*q.r*.7; });
    chispas.geometry.attributes.position.needsUpdate=true; chispas.material.opacity=.6+Math.sin(t*6)*.25; } }

/* ---------- pose de hada (como Campanita volando, según la foto de referencia) ----------
   Cuerpo: en diagonal, la cabeza arriba a la derecha y los pies abajo a la izquierda (inclinado unos 17°), girado
   un poco hacia su izquierda (vista de tres cuartos) e inclinado hacia adelante, como avanzando en vuelo.
   Cabeza: vuelve hacia la cámara (gira menos que el cuerpo) y se ladea apenas; mira a quien la ve.
   Brazos: abiertos casi en horizontal, codos casi rectos y manos abiertas sin girar.
   Piernas: juntas, muslos un poco adelante y rodillas dobladas hacia atrás, una más que la otra; puntas estiradas.
   Los giros se hacen en los ejes del cuerpo (no en los del hueso), así cada articulación dobla hacia donde debe. */
const POSE={huesos:{}, lado:1, ladoObj:1, p:{ladeo:-.3, giro:.38, avance:.16, cabezaGiro:-.24, cabezaLadeo:.14, cabezaSube:-.05,
  brazo:.77, brazo2:.65, brazoAdelante:.25, codo:.12, muslo:.3, muslo2:.14, rodilla:1.0, rodilla2:.6, pie:.7, juntar:.06}};
const _q=new THREE.Quaternion(), _qp=new THREE.Quaternion(), _eje=new THREE.Vector3();
const EJE_X=new THREE.Vector3(1,0,0), EJE_Y=new THREE.Vector3(0,1,0), EJE_Z=new THREE.Vector3(0,0,1);
const raizQ=new THREE.Quaternion();
function girarCuerpo(b,eje,ang){ if(!b||!ang) return;   // gira el hueso alrededor de un eje del cuerpo
  b.parent.updateWorldMatrix(true,false); b.parent.getWorldQuaternion(_qp); _eje.copy(eje).applyQuaternion(raizQ).applyQuaternion(_qp.invert());
  _q.setFromAxisAngle(_eje.normalize(),ang); b.quaternion.premultiply(_q); b.updateMatrixWorld(true); }
function poseHada(t){
  const h=POSE.huesos, p=POSE.p; if(!hada||!raiz) return;
  const v=Math.sin(t*1.3)*.06, w=Math.sin(t*1.3+1.4)*.05, a=Math.sin(t*1.7)*.05;
  // todo el cuerpo en diagonal, de tres cuartos y hacia adelante
  const dtL=Math.min(.1,Math.max(0,t-(POSE.tl??t))); POSE.tl=t; POSE.lado+=(POSE.ladoObj-POSE.lado)*(1-Math.exp(-dtL*4)); const L=POSE.lado, LC=L<0?L*1.7:L, LH=L<0?L*1.9:L;   // en espejo gira más el cuerpo y la cabeza compensa para mirar a la pantalla   // lado: 1 cuerpo hacia un lado (normal), -1 en espejo (cuando está a la derecha de la pantalla)
  raiz.rotation.set(p.avance,p.giro*LC,p.ladeo*L);
  if(POSE.pivote){ const q=POSE.pivote; raiz.position.copy(q).sub(q.clone().applyEuler(raiz.rotation)); }   // gira alrededor del centro del cuerpo
  raiz.updateMatrixWorld(true); raiz.getWorldQuaternion(raizQ);
  // piernas juntas que se quedan atrás
  girarCuerpo(h.LeftUpLeg,EJE_X,-(p.muslo+v)); girarCuerpo(h.RightUpLeg,EJE_X,-(p.muslo2+w));
  girarCuerpo(h.LeftUpLeg,EJE_Z,-p.juntar); girarCuerpo(h.RightUpLeg,EJE_Z,p.juntar);
  girarCuerpo(h.LeftLeg,EJE_X,p.rodilla+v*1.5); girarCuerpo(h.RightLeg,EJE_X,p.rodilla2+w*1.5);
  girarCuerpo(h.LeftFoot,EJE_X,p.pie); girarCuerpo(h.RightFoot,EJE_X,p.pie*.9);
  // brazos abiertos casi en horizontal, un poco hacia adelante, codos suaves; las manos siguen al brazo sin girar
  girarCuerpo(h.LeftArm,EJE_Z,p.brazo+a); girarCuerpo(h.RightArm,EJE_Z,-(p.brazo2-a));
  girarCuerpo(h.LeftArm,EJE_Y,-p.brazoAdelante); girarCuerpo(h.RightArm,EJE_Y,p.brazoAdelante);
  girarCuerpo(h.LeftForeArm,EJE_Z,p.codo); girarCuerpo(h.RightForeArm,EJE_Z,-p.codo);
  // la cabeza vuelve hacia la cámara y se ladea un poco
  girarCuerpo(h.Neck,EJE_Y,p.cabezaGiro*.5*LH); girarCuerpo(h.Head,EJE_Y,p.cabezaGiro*.5*LH);
  girarCuerpo(h.Head,EJE_Z,p.cabezaLadeo*L); girarCuerpo(h.Head,EJE_X,p.cabezaSube); }

/* ---------- gestos de explicar ----------
   Se suman a la pose de hada. Cada gesto es una lista de giros [hueso, eje del cuerpo, ángulo]; los dedos usan su eje propio (local).
   Al cambiar de gesto se mezclan suave (el anterior se va apagando mientras el nuevo aparece).
   Lado: «la mano de adelante» es la izquierda de ella (su lado +X), la que queda hacia la escena cuando el cuerpo gira de tres cuartos;
   por eso señalar usa esa mano. Espejado en x, todo se ve igual pero al otro lado. */
const DEDOS=['Index','Middle','Ring','Pinky'];
const cerrarDedos=(lado,cuales,ang)=>cuales.flatMap(d=>[1,2,3].map(k=>[lado+'Hand'+d+k,'dedo',ang*(k===1?.8:1)]));
const GESTOS={
  // las dos manos adelante y abiertas hacia los lados, a la altura de la cintura, como presentando algo
  presentar:[['LeftArm','z',-.4],['RightArm','z',.4],['LeftArm','x',-.35],['RightArm','x',-.35],['LeftForeArm','x',-.75],['RightForeArm','x',-.75],
             ['LeftForeArm','z',.75],['RightForeArm','z',-.75],['LeftHand','z',.3],['RightHand','z',-.3],
             ...['Left','Right'].flatMap(l=>DEDOS.map(d=>[l+'Hand'+d+'1','dedo',-.15]))],
  // señala hacia la escena con la mano de adelante (índice estirado, los otros dedos cerrados) y gira un poco la cabeza hacia allá
  senalar:[['LeftArm','z',.25],['LeftArm','x',-.75],['LeftForeArm','z',-.1],['LeftHand','z',-.15],
           ...cerrarDedos('Left',['Middle','Ring','Pinky'],1.3),['LeftHandThumb2','dedo',.6],['RightArm','z',.3],['Head','y',.15]],
  // cuenta con los dedos: la mano de adelante sube al pecho con el índice arriba
  contar:[['LeftArm','z',-.5],['LeftArm','x',-.45],['LeftForeArm','x',-1.35],['LeftForeArm','z',.5],
          ...cerrarDedos('Left',['Middle','Ring','Pinky'],1.3),['LeftHandThumb2','dedo',.6],['RightArm','z',.35]],
  // asiente: las manos tranquilas al frente y la cabeza que dice «sí»
  asentir:[['LeftArm','z',-.62],['RightArm','z',.62],['LeftArm','x',-.25],['RightArm','x',-.25],['LeftForeArm','x',-.6],['RightForeArm','x',-.6],
           ['LeftForeArm','z',-.85],['RightForeArm','z',.85],['Head','x',-.04]],
  // espera al terminar: los brazos bajan, tranquila
  espera:[['LeftArm','z',-.62],['RightArm','z',.62],['LeftArm','x',-.25],['RightArm','x',-.25],['LeftForeArm','x',-.6],['RightForeArm','x',-.6],
          ['LeftForeArm','z',-.85],['RightForeArm','z',.85]],
};
const GESTO={actual:null, w:0, previo:null, wp:0};
const EJES={x:EJE_X,y:EJE_Y,z:EJE_Z};
function ponerGesto(n){ if(n===GESTO.actual) return; if(n&&!GESTOS[n]) n=null; GESTO.previo=GESTO.actual; GESTO.wp=GESTO.w; GESTO.actual=n; GESTO.w=0; }
function aplicarGesto(n,w,t){ if(!n||w<=.001) return; const h=POSE.huesos;
  const ritmo=F.habla?1+Math.sin(t*5.2)*.06+F.boca.abre*.06:1;   // al hablar, las manos acompañan el ritmo
  for(const [b,eje,ang] of GESTOS[n]){ const hb=h[b]; if(!hb) continue;
    if(eje==='dedo'){ hb.rotateZ(ang*w); continue; }
    const extra=(n==='asentir'&&b==='Head')?Math.sin(t*3.2)*.035:0;   // la cabeza dice «sí»
    girarCuerpo(hb,EJES[eje],(ang*ritmo+extra)*w); } }
function moverGesto(dt,t){ const k=1-Math.pow(.004,dt);
  GESTO.w+=(1-GESTO.w)*k; GESTO.wp+=(0-GESTO.wp)*k;
  aplicarGesto(GESTO.previo,GESTO.wp,t); aplicarGesto(GESTO.actual,GESTO.w,t); }
/* escoge un gesto según lo que dice: preguntas → presentar; números o «primero, cada» → contar; «mira, fíjate, allá» → señalar;
   «soy, te ayudo, bien, listo» → asentir; si no, alterna presentar y señalar */
let _alterna=0;
function gestoPara(texto){ const t=texto.toLowerCase();
  if(/\b(mira|fíjate|fijate|allá|alla|ahí|ahi|aquí|aqui|este|esta|esos|esas)\b/.test(t)) return 'senalar';
  if(/\d|\b(primero|segundo|tercero|cada|dos|tres|cuatro|cinco)\b/.test(t)) return 'contar';
  if(/\b(soy|yo|te acompaño|te muestro|te ayudo|juntas|bien|listo|eso)\b/.test(t)) return 'asentir';
  if(/[¿?]/.test(t)) return 'presentar';
  return (_alterna++%2)?'senalar':'presentar'; }

const reloj=new THREE.Clock(); let mixer=null, cabeza=null, H=null, alto=1, piezas=[];
new GLTFLoader().load(MODELO,g=>{ try{
  const m=g.scene; s.add(m); m.updateMatrixWorld(true);
  let malla=null, hips=null; const mallas=[]; m.traverse(x=>{ if(x.isMesh) mallas.push(x); if(x.isBone&&/Head$/.test(x.name)) cabeza=x; if(x.isBone&&/Hips$/.test(x.name)) hips=x; });
  H=cabeza.getWorldPosition(new THREE.Vector3()); const P=hips.getWorldPosition(new THREE.Vector3()); alto=H.distanceTo(P)*2.4;
  // cámara de calibración: igual a la vista en que se midieron los rasgos
  const cal=new THREE.PerspectiveCamera(30,CAL.w/CAL.h,.001,100); cal.position.set(H.x,H.y+alto*.1,H.z+alto*1.25); cal.lookAt(H.x,H.y+alto*.1,H.z); cal.updateMatrixWorld(true);
  const ray=new THREE.Raycaster(); const ndc=(x,y)=>new THREE.Vector2(x/CAL.w*2-1,1-y/CAL.h*2);
  { ray.setFromCamera(ndc(CAL.w/2,CAL.cara),cal); const h0=ray.intersectObjects(mallas,false)[0]; malla=h0.object; }
  const hit=(x,y)=>{ ray.setFromCamera(ndc(x,y),cal); return ray.intersectObject(malla,false)[0]; };
  // color de piel: promedio de la textura en mejillas y tabique
  const img=malla.material.map.image; const tc=lienzo(img.width,img.height); const tg=tc.getContext('2d',{willReadFrequently:true}); tg.drawImage(img,0,0);
  let rr=0,gg=0,bb=0,n=0; for(const p of CAL.piel){ const h=hit(p.x,p.y); if(!h) continue; const px=tg.getImageData(Math.floor(h.uv.x*img.width),Math.floor(h.uv.y*img.height),1,1).data; rr+=px[0];gg+=px[1];bb+=px[2];n++; }
  if(n) piel='#'+[rr,gg,bb].map(v=>Math.round(v/n).toString(16).padStart(2,'0')).join('');
  const mpp=2*alto*1.25*Math.tan(THREE.MathUtils.degToRad(15))/CAL.h; // metros por pixel en la calibración
  const pielDe=(def)=>{ let r2=0,g2=0,b2=0,k=0; for(let a=0;a<12;a++){ const ang=a/12*Math.PI*2, x=def.x+Math.cos(ang)*def.w*.5, y=def.y+Math.sin(ang)*def.h*.55, h=hit(x,y); if(!h) continue;
      const px=tg.getImageData(Math.floor(h.uv.x*img.width),Math.floor(h.uv.y*img.height),1,1).data; if(px[0]<120||px[1]<70) continue; r2+=px[0];g2+=px[1];b2+=px[2];k++; }
    return k? '#'+[r2,g2,b2].map(v=>Math.round(v/k).toString(16).padStart(2,'0')).join('') : piel; };
  // la cara del modelo 3 es lisa: no hay que alisar nada
  const crear=(def,dibujar,lado)=>{
    const h=hit(def.x,def.y); if(!h) return; const col=pielDe(def);
    const size=new THREE.Vector3(def.w*mpp,def.h*mpp,def.w*mpp*(def.prof||.6));
    const geo0=new DecalGeometry(malla,h.point,cal.rotation.clone(),size);
    // quitar triángulos que quedan por delante de la cara (mechones de pelo): solo se pinta la piel de atrás
    const dirCam=new THREE.Vector3(); cal.getWorldDirection(dirCam); dirCam.negate();
    const ref=def.ref?hit(def.ref[0],def.ref[1]).point:h.point; // punto de piel con que se compara (no el mechón)
    const tol=def.w*mpp*(def.tol||.05), pos=geo0.attributes.position, nor=geo0.attributes.normal, uv=geo0.attributes.uv, P=[],N=[],U=[], v=new THREE.Vector3();
    for(let t=0;t<pos.count;t+=3){ let fuera=false; for(let k=0;k<3;k++){ v.fromBufferAttribute(pos,t+k).sub(ref); if(v.dot(dirCam)>tol){ fuera=true; break; } }
      if(fuera) continue; const eps=alto*.0012; for(let k=0;k<3;k++){ P.push(pos.getX(t+k)+nor.getX(t+k)*eps,pos.getY(t+k)+nor.getY(t+k)*eps,pos.getZ(t+k)+nor.getZ(t+k)*eps); N.push(nor.getX(t+k),nor.getY(t+k),nor.getZ(t+k)); U.push(uv.getX(t+k),uv.getY(t+k)); } }
    const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); geo.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
    const c=lienzo(512,Math.round(512*def.h/def.w)); const tex=new THREE.CanvasTexture(c); tex.colorSpace=THREE.SRGBColorSpace; tex.anisotropy=8;
    const mat=new THREE.MeshStandardMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,roughness:.6});
    const me=new THREE.Mesh(geo,mat); s.add(me); cabeza.attach(me); // sigue a la cabeza
    piezas.push({c,g:c.getContext('2d'),tex,dibujar,lado,col,me,def}); me.renderOrder=def.orden||1;
  };
  crear(CAL.ojoI,dibujarOjo,-1); crear(CAL.ojoD,dibujarOjo,1);
  // cejas: la piel se tapa solo donde no hay pelo; el trazo va encima, también sobre el mechón
  crear({...CAL.cejaI,orden:2},dibujarCeja,-1); crear({...CAL.cejaD,orden:2},dibujarCeja,1);
  crear(CAL.boca,dibujarBoca,0);
  prepararPelo(mallas,P.y+(H.y-P.y)*.25);
  bajarHebilla(malla); ponerHebilla(malla); _mallas=mallas;
  ponerAretes(LOBULOS.map(([x,y,z,l])=>[new THREE.Vector3(x,y,z),l]));
  m.traverse(x=>{ if(x.isBone&&/LeftArm$/.test(x.name)) BRAZOS.huesos.push([x,-1]); if(x.isBone&&/RightArm$/.test(x.name)) BRAZOS.huesos.push([x,1]); });
  m.traverse(x=>{ if(x.isBone&&/LeftHand$/.test(x.name)) MUNECAS.push([x,x.quaternion.clone()]); });
  if(g.animations.length){ mixer=new THREE.AnimationMixer(m); mixer.clipAction(g.animations[0]).play(); }
    m.traverse(x=>{ if(x.isBone){ const k=x.name.replace(/^mixamorig:?/,''); POSE.huesos[k]=x; } });
    POSE.pivote=H.clone().add(P).multiplyScalar(.5);
    if(vivo) m.traverse(x=>{ if(x.isMesh&&x.material&&x.material.map&&!x.material.transparent) avivar(x.material); });
    if(conAlas) ponerAlas(POSE.huesos.Spine2||POSE.huesos.Spine1||hips,m);
    raiz=m; ponerExpr('normal'); encuadre(op.encuadre||'cuerpo'); listoOk(api);
  }catch(e){ listoMal(e); } },undefined,e=>listoMal(e));
let raiz=null, _mallas=[], listoOk, listoMal; const listo=new Promise((a,b)=>{ listoOk=a; listoMal=b; });

/* encuadre de la cámara: 'cara' o 'cuerpo' (todo el cuerpo con las alas) */
function encuadre(tipo){ if(!H) return null; let tg, ps;
  if(tipo==='cara'){ tg=new THREE.Vector3(H.x,H.y+alto*.1,H.z); ps=new THREE.Vector3(H.x,H.y+alto*.1,H.z+alto*1.5); }
  else if(tipo==='hada'){ tg=new THREE.Vector3(H.x,H.y-alto*.42,H.z); ps=new THREE.Vector3(H.x,H.y-alto*.3,H.z+alto*4.6); }   // con margen para la pluma de la cabeza y las alas
  else { tg=new THREE.Vector3(H.x,H.y-alto*.5,H.z); ps=new THREE.Vector3(H.x,H.y-alto*.38,H.z+alto*3.6); }
  cam.position.copy(ps); cam.lookAt(tg); cam.near=alto/500; cam.updateProjectionMatrix(); return {target:tg,pos:ps}; }

/* ---------- comportamiento ---------- */
function ponerExpr(k){ if(!EXPR[k]) k='normal'; F.expr=k; F.obj=EXPR[k]; op.alCambiarExpr&&op.alCambiarExpr(k); }
let proxParp=1.5;
const VIS={a:{abre:1,red:0,an:1.05},e:{abre:.55,red:0,an:1.15},i:{abre:.4,red:0,an:1.1},o:{abre:.75,red:.9,an:.9},u:{abre:.45,red:1,an:.8},m:{abre:0,red:0,an:.95},b:{abre:0,red:0,an:.95},p:{abre:0,red:0,an:.95},f:{abre:.2,red:0,an:1},v:{abre:.2,red:0,an:1}};
/* hablar: la boca sigue las letras y la cara gesticula con el texto.
   Cada palabra levanta un poco las cejas (más las palabras largas), las preguntas suben las cejas, las exclamaciones abren los ojos
   y en las pausas (comas y puntos) parpadea. Mientras habla tiene los ojos abiertos y mira a la cámara.
   Con voz, se le pasan los tiempos de cada letra del audio ({inicio, fin}) en vez de calcularlos. Devuelve cuántos segundos dura. */
function hablar(texto,expr,tiempos=null,op2={}){ ponerGesto(op2.gesto===undefined?gestoPara(texto):op2.gesto); clearTimeout(GESTO.fin); const antes=F.habla?F.habla.antes:F.expr; if(expr) ponerExpr(expr); const seq=[], gestos=[]; let t=0, palabra=null, abierta=null, i=0;
  for(const ch of texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')){ let d=.065, v=VIS[ch];
    if(/[.,;:!?¡¿]/.test(ch)){ d=.22; v={abre:0,red:0,an:1}; } else if(ch===' '){ d=.04; v=null; } else if(!v) v={abre:.3,red:0,an:1};
    // con voz: el tiempo de cada letra sale del audio (inicio y fin de cada letra)
    if(tiempos&&tiempos.inicio[i]!=null){ t=tiempos.inicio[i]; d=Math.max(.01,tiempos.fin[i]-tiempos.inicio[i]); } i++;
    if(/[a-zñ]/.test(ch)){ if(!palabra){ palabra={t,n:0}; gestos.push({tipo:'palabra',t,p:palabra}); } palabra.n++; } else palabra=null;
    if(ch==='¿'||ch==='¡'){ abierta={tipo:ch==='¿'?'pregunta':'exclama',t0:t,t1:t+9}; gestos.push(abierta); }
    if((ch==='?'||ch==='!')&&abierta){ abierta.t1=t+.25; abierta=null; }
    if(/[.,;:!?]/.test(ch)) gestos.push({tipo:'pausa',t:t+.05});
    if(v) seq.push({t,v}); t+=d; }
  F.habla={seq,gestos,antes,t0:performance.now()/1000,fin:t+.15}; return t+.15; }
function callar(){ if(F.habla){ const a=F.habla.antes; F.habla=null; ponerExpr(a); } terminarGesto(); }
function terminarGesto(){ ponerGesto('espera'); clearTimeout(GESTO.fin); GESTO.fin=setTimeout(()=>{ if(!F.habla) ponerGesto(null); },2500); }

function suav(a,b,k){ return a+(b-a)*k; }
function paso(dt,now){
  if(mixer){ mixer.update(dt); enderezarMunecas(); if(hada) poseHada(now); else abrirBrazos(); moverGesto(dt,now); } moverPelo(dt,now); moverAlas(now,dt);
  if(raiz&&hada){ raiz.position.y+=Math.sin(now*1.7)*alto*.025; raiz.updateMatrixWorld(true); }
  // parpadeo automático
  // el parpadeo se mide con el reloj real: siempre dura 0,16 s aunque el navegador dibuje pocos cuadros
  proxParp-=dt; if(proxParp<=0){ F.parpT=now; proxParp=2+Math.random()*3.5; }
  if(F.parpT!==undefined){ const k=(now-F.parpT)/.16; F.parp=k<1&&k>=0?Math.sin(k*Math.PI):0; if(k>=1||k<0) delete F.parpT; }
  // gestos mientras habla
  let g={y:0,ang:0,tam:0}, th=F.habla?now-F.habla.t0:-1;
  if(F.habla){ for(const x of F.habla.gestos){
      if(x.tipo==='palabra'){ const f=Math.min(1,x.p.n/7), u=(th-x.t)/.14; if(u>-2&&u<3) g.y+=.22*f*Math.exp(-u*u); }
      else if(x.tipo==='pregunta'&&th>x.t0&&th<x.t1){ g.y+=.4; g.ang+=.25; }
      else if(x.tipo==='exclama'&&th>x.t0&&th<x.t1){ const u=Math.min(1,(th-x.t0)/.2); g.y+=.3*u; g.tam+=.07*u; }
      else if(x.tipo==='pausa'&&!x.hecho&&th>=x.t){ x.hecho=true; if(F.parpT===undefined){ F.parpT=now; proxParp=1.5+Math.random()*2; } } } }
  // mirada: al hablar mira a la cámara (con movimientos pequeños); si no, a donde le digan
  const micro=new THREE.Vector2(Math.sin(now*.7)*.08,Math.cos(now*.9)*.05);
  const objM=F.habla?new THREE.Vector2(Math.sin(now*1.7)*.06,Math.cos(now*1.3)*.04):F.objMirada.clone().clampScalar(-1,1).add(micro);
  F.mirada.lerp(objM,1-Math.pow(F.habla?.0001:.002,dt));
  // expresión (al hablar los ojos quedan abiertos aunque la expresión sea feliz)
  const o=F.obj||EXPR.normal, k=1-Math.pow(.0005,dt), kg=1-Math.pow(.00002,dt);
  const ojoAbre=F.habla?Math.max(o.ojo.abre,.92):o.ojo.abre, ojoFeliz=F.habla?Math.min(o.ojo.feliz,.18):o.ojo.feliz;
  F.ojo.abre=suav(F.ojo.abre,ojoAbre,k); F.ojo.tam=suav(F.ojo.tam,o.ojo.tam+g.tam,kg); F.ojo.feliz=suav(F.ojo.feliz,ojoFeliz,k);
  F.ceja.y=suav(F.ceja.y,Math.min(.85,o.ceja.y+g.y),kg); F.ceja.ang=suav(F.ceja.ang,o.ceja.ang+g.ang,kg);
  // boca: habla o reposo
  let objB={abre:0,red:0,an:1};
  if(F.habla){ const t=now-F.habla.t0; if(t>F.habla.fin){ const antes=F.habla.antes; F.habla=null; ponerExpr(antes); terminarGesto(); op.alCallar&&op.alCallar(); }
    else { let cur=null; for(const x of F.habla.seq){ if(x.t<=t) cur=x.v; else break; } if(cur) objB=cur; } }
  const kb=1-Math.pow(.00001,dt);
  F.boca.abre=suav(F.boca.abre,objB.abre,kb); F.boca.redondo=suav(F.boca.redondo,objB.red,kb); F.boca.ancho=suav(F.boca.ancho,objB.an,kb);
  F.boca.sonrisa=suav(F.boca.sonrisa,F.habla?Math.min(o.boca.sonrisa,.6):o.boca.sonrisa,k);
  for(const p of piezas){ p.dibujar(p.g,p.c.width,p.c.height,p.lado,p.col,p.def); p.tex.needsUpdate=true; }
  op.antesDeDibujar&&op.antesDeDibujar(dt,now);
  r.render(s,cam);
}
let andando=true;
requestAnimationFrame(function bucle(){ requestAnimationFrame(bucle); if(andando) paso(Math.min(.05,reloj.getDelta()),performance.now()/1000); });

/* punto de la pantalla (en píxeles del lienzo) justo encima de la cabeza, para poner el globo de texto */
function sobreCabeza(){ if(!cabeza) return null; const p=cabeza.getWorldPosition(new THREE.Vector3()); p.y+=alto*.66; p.project(cam);   // por encima de la pluma de la cabeza
  const el=r.domElement, w=el.clientWidth, h=el.clientHeight; return {x:(p.x+1)/2*w, y:(1-p.y)/2*h}; }

const api={listo, cam, escena:s, renderer:r, F, EXPR, tam, encuadre, ponerExpr, hablar, callar, paso, sobreCabeza,
  gesto:ponerGesto, GESTOS:Object.keys(GESTOS), get gestoActual(){ return GESTO.actual; },
  mirar:(x,y)=>F.objMirada.set(x,y), lado:v=>{ POSE.ladoObj=v<0?-1:1; },   // lado(-1): el cuerpo gira hacia el otro lado y la cara sigue mirando a la pantalla pausar:v=>{ andando=!v; }, get hablando(){ return !!F.habla; },
  _depurar:()=>({mallas:_mallas, piezas, pelo, BRAZOS, POSE, alas, ALAS, GESTOS, GESTO})};
return api;
}
