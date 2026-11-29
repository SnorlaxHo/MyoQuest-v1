import React from 'react';
import {G,Rect} from 'react-native-svg';
import {shape,path,line,dot,oval,series} from './mq11_art_primitives';
const deep='#214C49', fern='#477B60';
function reeds(x,y,s,fill){
  return <G transform={`translate(${x} ${y}) scale(${s})`}>
  {path('M0 0Q-10 -33 -38 -48Q-12 -44 3 -9Q-2 -71 -17 -92Q5 -82 9 -22Q14 -93 40 -110Q17 -66 15 -14Q34 -53 68 -62Q33 -38 24 0Z',fill)}
  {path('M10 -4Q-1 -59 -29 -82M13 -2Q29 -83 61 -96','none',{stroke:fill,strokeWidth:2})}
  </G>;
}
function lily(x,y,s){return <G transform={`translate(${x} ${y}) scale(${s})`}>
{oval(0,5,44,8,'#50918A')}{path('M-44 0C-44 -12 18 -17 39 -6Q47 -3 42 2L10 1L31 7C8 16 -40 12 -44 0Z','#587F55')}
{path('M-44 -3C-44 -15 18 -20 39 -9Q47 -6 42 -1L10 -2L31 4C8 13 -40 9 -44 -3Z','#B6CA80')}
{path('M-31 -3L6 -3L-6 -10M6 -3L-12 4','none',{stroke:'#8DA86D',strokeWidth:1.4})}</G>;}
export const FernBackdrop=React.memo(function FernBackdrop({reps=0}){return <G>
<Rect x="-100" y="-80" width="800" height="520" fill={["#C2D7B9","#C6DABB","#CDDCB7","#D7DEB6","#E0DEB5","#E9DCB2","#EBD7AF"][reps]}/>{dot(395-reps*9,96-reps*3,56,'#F7EBC2')}
{path('M-90 127Q-15 94 42 128T167 123T281 118T395 141T523 109T690 132V238H-90Z','#A1BC9C')}
{path('M-80 115Q5 154 70 145T190 134T321 157T468 138T660 119V226H-80Z','#7FA88F')}
{path('M-80 189Q25 154 85 174T210 163T339 178T489 159T685 169V210H-80Z','#679382')}
{shape('-90,191 690,191 690,390 -90,390','#84B9A8')}
{series(52,i=>{const x=(i*107)%730-68,y=194+(i*17)%135;return line(x,y,x+8+i%7*4,y,i%3?'#A8CCB4':'#6AA699',1.6)})}
{path('M455 206Q508 190 546 197T671 185V219Q616 223 580 215T455 206Z','#639785')}
{reeds(518,200,.32,'#648E76')}{reeds(552,198,.42,'#648E76')}
{lily(79,214,.48)}{lily(465,225,.64)}{lily(518,249,.38)}
{path('M-85 -60H86C89 2 47 12 43 47C18 31 7 56 -4 78Q-42 64 -85 89Z','#6A9580')}
{path('M-80 225Q-22 143 37 134Q7 155 -14 192Q30 164 73 172Q43 190 25 215Q-8 231 -80 242Z','#477E70')}
</G>});
// Two rigid links solve from a moving shoulder/hip to a planted or airborne foot.
function leg(x,y,fx,fy,l1,l2,bend,back) {
  const dx=fx-x, dy=fy-y, dist=Math.max(.01,Math.hypot(dx,dy));
  const reach=Math.min(dist,l1+l2-.01);
  const along=(l1*l1-l2*l2+reach*reach)/(2*reach);
  const across=bend*Math.sqrt(Math.max(0,l1*l1-along*along));
  const kx=x+(dx*along-dy*across)/dist, ky=y+(dy*along+dx*across)/dist;
  const thick=back?11:5, fill=back?'#80A55A':'#CBD28A';
  const length=Math.hypot(kx-x,ky-y),angle=Math.atan2(ky-y,kx-x)*180/Math.PI;
  return <G><G transform={`translate(${x} ${y}) rotate(${angle})`}>
    {path(`M-5 -3Q-7 ${-thick*1.45} ${length*.38} ${-thick}Q${length+3} -5 ${length+2} 1Q${length-1} 7 ${length*.46} ${thick*.7}Q-7 ${thick} -5 -3Z`,fill,{stroke:'#456B4E',strokeWidth:1.6})}
    {back&&path(`M1 -4Q${length*.4} -9 ${length-2} -2`,'none',{stroke:'#A5BF72',strokeWidth:1.8})}</G>
    {path(`M${kx} ${ky}Q${(kx+fx)/2} ${(ky+fy)/2-3} ${fx} ${fy}`,'none',{stroke:'#42694D',strokeWidth:back?8:5,strokeLinecap:'round'})}
    {path(`M${kx} ${ky}L${fx} ${fy}`,'none',{stroke:back?'#A0B96D':fill,strokeWidth:back?5:2.6,strokeLinecap:'round'})}
    {dot(kx,ky,back?5:3,fill)}
    <G transform={`translate(${fx} ${fy}) rotate(${Math.atan2(fy-ky,fx-kx)*180/Math.PI*.16})`}>
      {path('M-3 -3Q1 -4 8 -2L17 -1Q20 1 16 2L4 2L-3 1Z',fill,{stroke:'#456C4F',strokeWidth:1.5})}</G></G>;
}
export function FernActor({q=0,reps=0,jump=1,cover=false}){
  const t=jump, flight=Math.min(1,t/.79), air=Math.sin(Math.PI*flight);
  const landing=t>.79?Math.sin(Math.PI*(t-.79)/.21):0;
  const progress=Math.max(0,reps-(1-t)), scroll=progress*83, center=cover?300:260;
  const x=center+83*(flight-t)+air*9, y=253-74*air;
  const crouch=q+landing*.48, drop=13*crouch;
  const extend=Math.sin(Math.PI*Math.min(1,t/.65))*(t<1?1:0);
  const pitch=7*crouch-11*air;
  const shore=center+6*83-scroll;
  const target=center+(Math.min(6,reps+(t===1?1:0))*83)-scroll;
  return <G>
  {series(8,i=>lily(center+(i-2)*83-scroll,258+(i%2)*2+(i===reps+2?landing*4:0),.88))}
  {path(`M${shore-39} 260q17 -16 58 -15q43 -9 100 0l80 30q-121 20 -238 -5Z`,'#648E66')}
  {path(`M${shore-39} 256q24 -17 65 -15q42 -9 108 1l70 23q-121 14 -241 -4Z`,'#BACA85')}
  {line(shore+40,242,shore+40,200,'#41634A',2.4)}{path(`M${shore+41} 201l19 4l-19 8Z`,'#DA925E')}
  {reps<6&&<G>{oval(target,263,37,4,'none',{stroke:'#F9E8A5',strokeWidth:2})}{path(`M${target-4} 233l4 4l4 -4`,'none',{stroke:'#496E51',strokeWidth:2})}</G>}
  {oval(x,257,Math.max(16,31-12*air),4,'#699877')}
  {landing>.02&&<G opacity={landing}>{oval(x,260,38+16*landing,5+3*landing,'none',{stroke:'#E2EBC7',strokeWidth:2})}
    {series(6,i=>dot(x+(i<3?-1:1)*(23+6*(i%3)),254-landing*(5+5*(i%3)),2,'#EDF0CD'))}</G>}
  <G transform={`translate(${x} ${y}) scale(${cover?1.08:.88})`}>
  {leg(-15,-34+drop*.75,-33-29*extend,-1+8*extend,29,29,-1,true)}
  <G transform={`translate(0 ${drop}) rotate(${pitch} -12 -24) scale(.9 .9)`}>  {path('M-41 -9C-51 -31 -28 -59 -8 -57C5 -58 7 -78 25 -78Q45 -80 47 -62Q62 -60 60 -47Q60 -36 37 -29Q14 -14 -10 -13Q-30 -10 -41 -9Z','#365D47')}
  {path('M-38 -12C-49 -31 -25 -55 -7 -54Q9 -55 14 -66Q24 -80 36 -70L42 -57Q61 -57 56 -46Q49 -33 33 -33Q13 -17 -9 -16Q-28 -13 -38 -12Z','#92B85E')}
  {path('M3 -44Q17 -49 25 -52Q34 -68 45 -59L53 -53Q62 -44 48 -37L29 -32L16 -20L5 -17Z','#D6D896')}
  {path('M13 -39Q34 -33 53 -46','none',{stroke:'#4E714D',strokeWidth:2.2})}
  {dot(31,-64,10,'#C9D27D')}{dot(32,-65,6.7,'#ECD78B')}{dot(34,-65,4.1,'#294940')}{dot(35,-67,1.3,'#FFF1C7')}
  {series(7,i=>oval(-25+i*4,-45+(i%3)*3,2.6,1.6,'#557E4B'))}
  {dot(51,-53,1.4,'#45634B')}</G>
  {leg(-22,-34+drop*.75,-36-31*extend,0+8*extend,23,29,-1,true)}
  {leg(19,-30+drop,21+15*air,-1-9*air,19,18,1,false)}
  </G>
  {reeds(-4,313,.9,deep)}{reeds(598,317,.86,deep)}{reeds(575,326,.64,fern)}
  {lily(89,306,1.1)}{path('M78 297Q65 291 65 282Q76 283 82 292Q82 279 88 276Q94 284 89 292Q96 284 105 285Q102 296 88 299Z','#EDD5AD')}
  </G>;
}
