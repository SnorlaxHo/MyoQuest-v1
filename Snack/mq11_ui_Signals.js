import React from 'react';
import {View} from 'react-native';
import {Svg,G,Path,Circle,Line,Rect,Text as Label} from 'react-native-svg';
import {angles,links,names} from './mq11_core_pose';
import {GAMES,MODES,sourceLabel} from './mq11_core_catalog';
import {Txt,Kicker,row} from './mq11_ui_Kit';

const pale='#EBEBD0',soft='#C0CFC3',lime='#DDE994',panel='#233D35';
export function Status({state}){
 const active=state==='active',warning=state==='invalid'||state==='disconnected';
 return <View style={{backgroundColor:active?lime:warning?'#F4C39B':'#40584C',borderRadius:9,paddingHorizontal:8,paddingVertical:3}}>
 <Txt size={13} weight="700" color={active||warning?'#233D35':'#E2E8DF'}>{warning?'!  ':''}{state[0].toUpperCase()+state.slice(1)}</Txt></View>;
}
const polar=(p,r,theta)=>[p.x+r*Math.cos(theta),p.y+r*Math.sin(theta)].join(' ');
function AngleArc({a,b,c,value,calibration}){
 const from=Math.atan2(a.y-b.y,a.x-b.x);
 const end=Math.atan2(c.y-b.y,c.x-b.x);
 const delta=Math.atan2(Math.sin(end-from),Math.cos(end-from));
 const arc=(start,span,r)=>'M'+polar(b,r,start)+' A'+r+' '+r+' 0 0 '+(span>=0?1:0)+' '+polar(b,r,start+span);
 const side=delta<0?-1:1;
 return <G>{calibration&&<Path d={arc(from+side*calibration[0],side*(calibration[1]-calibration[0]),18)} fill="none" stroke="#738D6D" strokeWidth="4"/>}
 <Path d={arc(from,delta,15)} fill="none" stroke="#EBC58A" strokeWidth="1.8"/>
 <Label x={b.x+20} y={b.y+3} fontSize="12" fontWeight="bold" fill="#FFF2C8">{Math.round(value)}°</Label></G>;
}
export function Skeleton({pose,game,cal}){
 const points=pose?.points??{},aspect=pose?.aspect??1,ang=angles(pose,game);
 const visible=names.filter(k=>{const p=points[k];return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&p.v>=.55});
 const xs=visible.map(k=>points[k].x*aspect),ys=visible.map(k=>points[k].y);
 const ext=a=>a.length?[Math.min(...a),Math.max(...a)]:[0,1];
 const [left,right]=ext(xs),[top,bottom]=ext(ys);
 const scale=Math.min(146/Math.max(.01,right-left),143/Math.max(.01,bottom-top));
 const map=k=>({x:100+(points[k].x*aspect-(left+right)/2)*scale,y:85+(points[k].y-(top+bottom)/2)*scale});
 const hot=game==='robo'?['shoulder','elbow','wrist']:['shoulder','hip','knee','ankle'];
 function arc(a,b,c,key){return <AngleArc a={map(a)} b={map(b)} c={map(c)} value={ang[key]} calibration={cal&&[cal.work[key],cal.rest[key]].map(v=>v*Math.PI/180)}/>;}
 return <Svg width="100%" height="100%" viewBox="0 0 220 170">
 {[20,50,80,110,140,164].map(y=><Line key={y} x1="4" x2="216" y1={y} y2={y} stroke="#425B50" strokeDasharray="2 5"/>)}
 {links.filter(([a,b])=>visible.includes(a)&&visible.includes(b)).map(([a,b])=><Line key={a+b} x1={map(a).x} y1={map(a).y} x2={map(b).x} y2={map(b).y} stroke={hot.includes(a)&&hot.includes(b)?lime:'#82998B'} strokeWidth="3" strokeLinecap="round"/>)}
 {visible.map(k=><Circle key={k} cx={map(k).x} cy={map(k).y} r={hot.includes(k)?4:2.8} fill={hot.includes(k)?pale:soft} stroke={panel} strokeWidth="1"/>)}
 {ang&&(game==='robo'?arc('shoulder','elbow','wrist','main'):<G>{arc('hip','knee','ankle','main')}{arc('shoulder','hip','knee','hip')}</G>)}</Svg>;
}
function Trace({values,threshold}){
 const y=v=>75-v*68, thresholdY=y(threshold??1);
 let lift=true;
 const offset=70-values.length;
 const d=values.map((v,i)=>{if(v===null){lift=true;return '';}const cmd=lift?'M':'L';lift=false;return cmd+((i+offset)*260/69).toFixed(1)+' '+y(v).toFixed(1);}).join(' ');
 return <Svg width="100%" height={82} viewBox="0 0 260 82" preserveAspectRatio="none">
 {threshold!=null&&<Rect x="0" y="0" width="260" height={thresholdY} fill="#324D3E"/>}
 {[7,41,75].map(h=><Line key={h} x1="0" x2="260" y1={h} y2={h} stroke="#4A6054"/>)}
 {threshold!=null&&<Line x1="0" x2="260" y1={thresholdY} y2={thresholdY} stroke="#E7BD87" strokeDasharray="4 4"/>}
 {d.trim()!==''&&<Path d={d} fill="none" stroke={lime} strokeWidth="2"/>}</Svg>;
}
export function angleSummary(frame,game){
 const a=frame.ang;
 return GAMES[game].joint+' '+(a?Math.round(a.main)+'°':'—')+(game==='frog'?'  ·  Hip '+(a?Math.round(a.hip)+'°':'—'):'');
}
export default function Signals({frame,game,mode,cal}){
 const spec=GAMES[game],src=MODES[mode];
 return <View style={{borderRadius:15,backgroundColor:panel,padding:15,gap:7}}>
 <View style={{...row,justifyContent:'space-between',flexWrap:'wrap'}}><Kicker color={soft}>{sourceLabel(src.pose)} pose</Kicker><Txt size={16} weight="700" color={pale}>{angleSummary(frame,game)}</Txt></View>
 <View style={{height:155,justifyContent:'center',alignItems:'center'}}>{frame.ang?<Skeleton pose={frame.pose} game={game} cal={cal}/>:<Txt color={soft}>Awaiting side view</Txt>}</View>
 <View style={{height:1,backgroundColor:'#546C5D'}}/>
 <View style={{...row,flexWrap:'wrap',justifyContent:'space-between'}}><Kicker color={soft}>{spec.muscle} · {sourceLabel(src.emg)} EMG</Kicker><Status state={frame.state}/></View>
 <Trace values={frame.trace} threshold={cal?.threshold}/>
 <Txt color={soft} size={12}>3.5 s window · relative sensor units{cal?' · dashed threshold':''}</Txt>
 </View>;
}
