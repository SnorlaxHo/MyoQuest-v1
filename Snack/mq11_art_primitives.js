import React from 'react';
import {Path,Circle,G,Line,Polygon,Ellipse} from 'react-native-svg';
export const shape=(points,color,props={})=><Polygon points={points} fill={color} {...props}/>;
export const path=(d,color,props={})=><Path d={d} fill={color} {...props}/>;
export const line=(x1,y1,x2,y2,color,w=1)=><Line {...{x1,y1,x2,y2}} stroke={color} strokeWidth={w}/>;
export const dot=(cx,cy,r,fill)=><Circle {...{cx,cy,r,fill}}/>;
export const oval=(cx,cy,rx,ry,fill,props={})=><Ellipse {...{cx,cy,rx,ry,fill}} {...props}/>;
export const series=(count,draw)=>Array.from({length:count},(_,i)=><G key={i}>{draw(i)}</G>);
function stipple(){
  let seed=8211;
  const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  return Array.from({length:1250},()=>{const x=(rand()*720-60).toFixed(1),y=(rand()*365-20).toFixed(1);return 'M'+x+' '+y+'h'+(.55+rand()*1.1).toFixed(1);}).join('');
}
const grain=stipple();
export const Paper=React.memo(function Paper(){return <Path d={grain} stroke="#fff7dc" strokeWidth=".9" opacity=".36"/>;});
