import React from 'react';
import {G,Rect} from 'react-native-svg';
import {shape,path,line,dot,oval,series} from './mq11_art_primitives';
const ink='#223B3C', orange='#D96834',sun='#FCE6AC', cream='#F4C990';
function crane(x,y,k){
return <G transform={`translate(${x} ${y}) scale(${k})`} stroke="#B87758" strokeWidth="3" fill="none">
{path('M0 130L5 8H12L22 130M-43 8L70 -16L74 -11L-39 15ZM-30 9L4 -17L62 -14M4 -17L8 8M-3 80L18 101L-2 119M1 54L16 77L0 97','none')}
{line(56,-8,56,38,'#B87758',1.5)}{line(60,-8,60,38,'#B87758',1.5)}</G>;
}
export const PortBackdrop=React.memo(function PortBackdrop(){return <G>
<Rect x="-100" y="-60" width="800" height="470" fill="#ECC394"/>
{dot(412,103,74,sun)}
{series(6,i=>line(340,135+i*4,486,135+i*4,'#EDC696',1.2))}
{path('M-80 188L-5 162L35 173L107 118L163 151L224 121L279 152L330 137L382 159L438 125L519 164L572 140L680 160V260H-80Z','#D49D7A')}
{path('M-80 204L12 185L48 196L113 168L160 186L198 163L241 178L265 170L333 190L413 153L468 183L515 169L588 189L660 167V257H-80Z','#BD9074')}
{crane(82,119,.87)}{crane(515,137,.68)}{crane(568,120,.92)}
{series(14,i=>{let x=i*49-36,h=14+(i*7)%27;return <G><Rect x={x} y={218-h} width="44" height={h} fill={i%3===0?'#986E55':'#A87B5F'}/>{series(5,j=>line(x+j*8+4,221-h,x+j*8+4,215,'#BB8F6D',1.2))}</G>})}
{path('M-80 218H680V278H-80Z','#87A29A')}
{series(28,i=>line((i*67)%680-32,223+i%7*5,(i*67)%680-16+i%4*5,223+i%7*5,'#C4C0A0',1.6))}
{shape('-90,292 84,241 423,241 689,272 689,390 -90,390','#AB866B')}
{shape('-90,308 92,253 615,253 690,273 690,390 -90,390','#D8AD84')}
{series(11,i=>line(111+i*53,251,-75+i*86,360,'#B98A6C',1.3))}
{line(-80,308,680,308,'#BA906F',1.3)}
</G>});
function pin(x,y,r){return <G>{dot(x,y,r,ink)}{dot(x,y,r*.75,'#C4B79B')}{dot(x,y,r*.53,'#556567')}{dot(x,y,r*.22,ink)}{line(x-r*.34,y+r*.12,x+r*.34,y-r*.12,'#E3C7A0',1.5)}</G>}
function crate(x,y,sz=1){
return <G transform={`translate(${x} ${y}) scale(${sz})`}>
{shape('-24,0 0,-8 25,-2 3,7','#FFDB87')}{shape('-24,0 3,7 3,34 -24,26','#C9873A')}{shape('3,7 25,-2 25,25 3,34','#9E5D31')}
{shape('-17,2 -12,3 -12,29 -17,28','#F4CE81')}{shape('14,3 18,1 18,28 14,30','#D4A467')}
{line(-20,20,-2,25,'#945927',1.4)}</G>;}
function trolley(q){
  const rad=Math.PI/180;
  return {x:255+85*Math.cos((20-10*q)*rad)+98*Math.cos((30-112*q)*rad),
    y:162+85*Math.sin((20-10*q)*rad)+98*Math.sin((30-112*q)*rad)+25};
}
export function PortActor({q=0,reps=0,jump=1,release=null,releaseQ=.72,result=false,departure=0}){
  const a=(20-q*10)*Math.PI/180, b=(30-q*112)*Math.PI/180;
  const sx=255,sy=162,ex=sx+85*Math.cos(a),ey=sy+85*Math.sin(a),wx=ex+98*Math.cos(b),wy=ey+98*Math.sin(b);
  function beam(x,y,len,ang,wide){
    return <G transform={`translate(${x} ${y}) rotate(${ang*180/Math.PI})`}>
    {path(`M-4 -${wide} L${len-16} -${wide-3} L${len+4} -7 L${len+5} 9 L${len-13} ${wide} L3 ${wide+3} L-10 8Z`,ink)}
    {shape(`-4,-${wide-4} ${len-14},-${wide-7} ${len+1},-4 ${len-6},8 3,${wide-3} -6,5`,orange)}
    {line(4,-wide+5,len-20,-wide+8,cream,3)}{line(10,wide+6,len-11,wide+1,ink,6)}
    {series(4,i=>line(14+i*7,5,11+i*7,10,'#8F492F',2))}
    </G>;
  }
  const lift=trolley(releaseQ??.72), target=trolley(.72), intake=trolley(0);
  const stack=i=>({x:91+(i%3)*28,y:226-Math.floor(i/3)*20});
  const slot=stack(Math.max(0,reps-1));
  const transit=jump<1 && reps>0 && !result;
  const open=release!==null||transit||result;
  const gate={x:169,y:191};
  const eased=t=>t*t*(3-2*t);
  const blend=(a,b,t)=>a+(b-a)*eased(t);
  const shipX=result?departure*44:0;
  return <G>
  <G transform={`translate(${-shipX} 0)`}>
    {path('M53 248l17 -2h108l17 -5l-18 20H77Z','#384F50')}
    {line(74,252,180,252,'#F0BF81',3)}{series(4,i=>dot(90+i*19,254,1.4,'#A4B6A5'))}
    {path('M59 243v-17h16v19Z','#E7C493')}{line(66,222,66,211,ink,2)}
    {series(transit?reps-1:reps,i=>crate(stack(i).x,stack(i).y,.6))}
  </G>
  {path('M163 216L360 153L399 143','none',{stroke:'#68746A',strokeWidth:5})}
  {path('M163 211L360 148L399 138','none',{stroke:'#D7B780',strokeWidth:3})}
  {series(14,i=>dot(174+i*15.8,209-i*4.95,1.7,'#EFCC99'))}
  {line(189,205,189,239,'#65756A',4)}{line(371,150,371,237,'#65756A',4)}
  {oval(target.x,target.y,20,6,'none',{stroke:'#FFF2CC',strokeDasharray:'4 3',strokeWidth:2})}
  {oval(291,285,115,11,'#B38B6D')}

  {shape('206,266 250,249 305,263 265,281',ink)}{shape('206,266 265,279 265,287 206,275','#435755')}{shape('265,279 305,263 305,272 265,287','#263D3E')}
  <Rect x="237" y="239" width="39" height="25" fill={ink}/>{oval(257,262,31,8,ink)}{oval(257,258,31,8,'#A99878')}
  {path('M229 251L236 207L244 169L265 160L278 248Q263 258 229 251Z',ink)}
  {shape('235,245 243,204 249,177 260,175 256,244','#D58248')}
  {shape('262,180 267,178 272,245 263,247','#59706B')}{line(242,238,249,195,cream,3)}
  {beam(sx,sy,85,a,20)}{beam(ex,ey,98,b,15)}
  {pin(sx,sy,22)}{pin(ex,ey,20)}{pin(wx,wy,11)}
  {line(wx,wy+5,wx,wy+17,ink,5)}
  <G transform={`translate(${wx} ${wy+17}) scale(${open?1.65:1} 1) translate(${-wx} ${-wy-17})`}>{path(`M${wx-2} ${wy+13}l-15 5v8l8 3 M${wx+2} ${wy+13}l15 5v8l-8 3`,'none',{stroke:ink,strokeWidth:4})}
  </G>
  {release!==null?crate(blend(lift.x,gate.x,release),blend(lift.y,gate.y,release),.72):
   transit?crate(blend(gate.x,slot.x,jump),blend(gate.y,slot.y,jump),.72-.12*jump):!result&&crate(wx,wy+25,.76)}
  {transit&&reps<6&&crate(intake.x+(1-jump)*42,intake.y,.76)}
  </G>;
}
