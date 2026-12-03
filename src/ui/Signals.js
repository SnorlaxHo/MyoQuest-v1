import React from 'react';
import Timeline from './Timeline';
import {View} from 'react-native';
import {Svg,G,Path,Circle,Line,Text as Label} from 'react-native-svg';
import {angles,links} from '../core/pose.js';
import {GAMES,MODES} from '../core/catalog.js';
import {Txt,Kicker,row} from './Kit';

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
 const required=game==='robo'
    ? ['shoulder','elbow','wrist']
    : ['shoulder','hip','knee','ankle'];
  const visible=required.filter(k=>{const p=points[k];return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&p.v>=.55});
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
export function angleSummary(frame,game){
 const a=frame.ang;
 return GAMES[game].joint+' '+(a?Math.round(a.main)+'°':'—')+(game==='frog'?'  ·  Hip '+(a?Math.round(a.hip)+'°':'—'):'');
}
export function BenchRms({frame,compact=false}) {
  const connected = frame.benchConnected === true;
  const diagnostic = frame.benchDiagnostic;

  const normText = !connected
    ? 'Test norm: —'
    : diagnostic?.error
      ? 'Baseline unstable'
      : Number.isFinite(diagnostic?.value)
        ? 'Test norm (+100): '+diagnostic.value.toFixed(3)
        : 'Baseline '+(diagnostic?.count??0)+'/40';
  const values = frame.benchTrace ?? [];
  const valid = values.filter(Number.isFinite);
  const ceiling = Math.max(
    10,
    Math.ceil(Math.max(0,...valid)/10)*10
  );

  let started = false;
  const segments = [];

  values.forEach((value,index)=>{
    if(!Number.isFinite(value)){
      started=false;
      return;
    }

    const x=index*240/Math.max(1,values.length-1);
    const y=40-Math.min(1,value/ceiling)*36;

    segments.push(
      (started?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)
    );

    started=true;
  });

  return <View
    testID="wireless-rms-monitor"
    style={{
      backgroundColor:'#192F28',
      borderRadius:10,
      padding:compact?7:10,
      gap:3
    }}>
    <View style={{
      ...row,
      justifyContent:'space-between',
      flexWrap:'wrap'
    }}>
      <Kicker color={soft}>Wireless RMS / Bench</Kicker>
      <Txt size={11} weight="700"
        color={connected?lime:'#F4C39B'}>
        {connected?'Receiving':'Awaiting sensor'}
      </Txt>
    </View>

    <View style={{...row,justifyContent:'space-between'}}>
      <Txt size={compact?19:23} weight="700" color={pale}>
        {connected?frame.benchRms.toFixed(2):'--'}
      </Txt>
      <Txt size={11} color={soft}>ADC counts · 0–{ceiling}</Txt>
    </View>

    <Svg width="100%" height={compact?26:50}
      viewBox="0 0 240 44"
      preserveAspectRatio="none">
      {[4,16,28,40].map(y=>
        <Line key={y} x1="0" x2="240"
          y1={y} y2={y}
          stroke="#425B50" strokeDasharray="3 4"/>
      )}
      <Path d={segments.join(' ')}
        stroke={lime} strokeWidth="1.8" fill="none"/>
    </Svg>

    <View style={{
      ...row,
      justifyContent:'space-between',
      flexWrap:'wrap'
    }}>
      <Txt size={10} color={soft}>
        {normText}
      </Txt>
      <Txt size={10} weight="700" color={soft}>
        Not scored
      </Txt>
    </View>
  </View>;
}

export default function Signals({
  frame,game,mode,cal,
  compact=false,
  showSkeleton=true,
  horizontal=false,
  balanced=false,
  plotHeight,
  style
}){
 const spec=GAMES[game],src=MODES[mode];

  const Body = balanced ? View : React.Fragment;

  const bodyProps = balanced ? {
    style:{
      flexGrow:1,
      flexShrink:0,
      justifyContent:'space-evenly',
      gap:compact?4:7
    }
  } : {};
 return <View testID="signal-monitor" style={[{
    borderRadius:15,
    backgroundColor:panel,
    padding:compact?9:15,
    gap:compact?4:7
  },style]}>
 <View style={{...row,justifyContent:'space-between',flexWrap:'wrap'}}><Kicker color={soft}>{src.pose==='sim'?'Simulated':'Bridge input'} pose</Kicker><Txt size={16} weight="700" color={pale}>{angleSummary(frame,game)}</Txt></View>
 {showSkeleton&&<View style={{height:compact?66:155,justifyContent:'center',alignItems:'center'}}>{frame.ang?<Skeleton pose={frame.pose} game={game} cal={cal}/>:<Txt color={soft}>Awaiting side view</Txt>}</View>}
 <View style={{height:1,backgroundColor:'#546C5D'}}/>

  <Body {...bodyProps}>
 <View style={{...row,flexWrap:'wrap',justifyContent:'space-between'}}><Kicker color={soft}>{spec.muscle} · {src.emg==='sim'?'Simulated':'Bridge input'} EMG</Kicker><Status state={frame.state}/></View>
 <Timeline {...{frame,game,cal,compact,horizontal,plotHeight}}/>
 {frame.rmsEvaluation &&
    <View style={{
      backgroundColor:'#192F28',
      borderRadius:10,
      padding:compact?7:10,
      gap:3
    }}>
      <Kicker color={soft}>Experimental RMS input</Kicker>
      <Txt size={20} weight="700" color={pale}>
        {Number.isFinite(frame.rmsRaw)
          ? frame.rmsRaw.toFixed(2)+' counts'
          : 'Unavailable'}
      </Txt>
      <Txt size={11} color={soft}>
        {cal?.rms
          ? 'Measured-reference normalization'
          : 'Awaiting two-position calibration'}
      </Txt>
      <Txt size={10} color={soft}>
        Experimental / Not clinically validated
      </Txt>
    </View>}

  {mode!=='sim'&&!frame.rmsEvaluation&&
    <BenchRms frame={frame} compact={compact}/>}

  </Body>

 </View>;
}
