import React from 'react';
import {View} from 'react-native';
import {Svg,Line,Path} from 'react-native-svg';
import {Txt,row} from './Kit';
import {pathFor} from '../data/monitor';
import {classifyPhase} from '../core/phaseAnalysis';
import {travel} from '../core/engine';
import {GAMES} from '../core/catalog';

const cream='#FFF4D7';
const sage='#DDE994';
const peach='#F1B887';

function Plot({label,max,lines,threshold,compact,horizontal,plotHeight}){
  return <View style={{
    gap:3,
    minWidth:0,
    flex:horizontal?1:undefined
  }}>
    <Txt color={cream} size={13} weight="700">{label}</Txt>
    <Svg
      width="100%"
      height={plotHeight??(compact?34:54)}
      viewBox="0 0 280 62"
      preserveAspectRatio="none"
    >
      {[4,31,58].map(y=>
        <Line key={y} x1={0} x2={280}
          y1={y} y2={y} stroke="#486354"/>
      )}
      {Number.isFinite(threshold)&&
        <Line x1={0} x2={280}
          y1={58-54*threshold/max}
          y2={58-54*threshold/max}
          stroke={peach} strokeDasharray="5 3"/>
      }
      {lines.map(([d,color,dash],i)=>d?
        <Path key={i} d={d} fill="none"
          stroke={color} strokeWidth={2}
          strokeDasharray={dash}/>:null
      )}
    </Svg>
  </View>;
}

export default function Timeline({
  frame,game,cal,compact=false,horizontal=false,plotHeight
}){
  const {pose,emg}=frame.window;
  const [prev,last]=pose.slice(-2);

  const phase=frame.ang&&cal&&prev?.data&&last?.data&&!last.gap
    ? classifyPhase(
        game,
        travel(prev.data,cal),
        travel(last.data,cal),
        last.sourceTime-prev.sourceTime
      )
    : null;

  const joint=GAMES[game].joint;
  const lines=[[pathFor(pose,'main',frame.at,180),sage]];

  if(game==='frog'){
    lines.push([
      pathFor(pose,'hip',frame.at,180),peach,'5 3'
    ]);
  }

  const timing=!frame.poseTiming||!frame.emgTiming
    ? 'Missing or expired samples'
    : frame.poseTiming.clock==='packet'||
      frame.emgTiming.clock==='packet'
      ? 'Legacy packet timing'
      : Number.isFinite(frame.pairSkew)
        ? 'Host sample offset '+Math.round(frame.pairSkew)+' ms'+
          (frame.pairSkew>150?' · Outside analysis window':'')
        : 'Device display time';

  return <View style={{gap:compact?5:7}}>

    <View style={{
      flexDirection:horizontal?'row':'column',
      gap:horizontal?12:7
    }}>
      <Plot
        label={joint+' 0–180°'+
          (game==='frog'?' · Hip dashed':'')}
        max={180}
        lines={lines}
        {...{compact,horizontal,plotHeight}}
      />
      <Plot
        label={'EMG 0–1 a.u.'+
          (cal?' · Threshold '+cal.threshold.toFixed(3):'')}
        max={1}
        threshold={cal?.threshold}
        lines={[[pathFor(emg,'value',frame.at,1),sage]]}
        {...{compact,horizontal,plotHeight}}
      />
    </View>

    <View style={{...row,justifyContent:'space-between'}}>
      <Txt size={12} color={cream}>−3.5 s</Txt>
      <Txt size={12} color={cream}>Now</Txt>
    </View>

    <Txt size={13} color={cream}>
      Estimated phase · {frame.valid&&phase?phase:'—'}
    </Txt>

    <Txt size={12} color="#CFDCD0">
      {timing}
      {compact
        ?' · Gaps = unavailable. Transit unknown.'
        :' · Gaps show unavailable intervals. Network transit is unknown.'}
    </Txt>

  </View>;
}
