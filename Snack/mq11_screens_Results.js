import React,{useEffect,useState} from 'react';
import {View,useWindowDimensions,AccessibilityInfo} from 'react-native';
import {GAMES,MODES,GOAL} from './mq11_core_catalog';
import {duration} from './mq11_data_sessions';
import {C,Txt,Heading,Kicker,panel,row,Btn} from './mq11_ui_Kit';
import ReviewPanel from './mq11_screens_ReviewPanel';
import {sources} from './mq11_core_review';
import World from './mq11_art_World';
import {sensitivityName} from './mq11_screens_Preparation';
export default function Results({item,back,replay,archived}){
 const g=GAMES[item.game],m=MODES[item.mode],complete=item.reps===GOAL,wide=useWindowDimensions().width>=800;
 const [arrival,setArrival]=useState(archived||!complete?1:0);
 useEffect(()=>{
  if(archived||!complete){setArrival(1);return;}
  let running=true,timer;
  const start=performance.now();
  timer=setInterval(()=>{const t=Math.min(1,(performance.now()-start)/1300);setArrival(t);if(t===1)clearInterval(timer);},50);
  AccessibilityInfo.isReduceMotionEnabled?.().then(reduce=>{if(running&&reduce){clearInterval(timer);setArrival(1);}}).catch(()=>{});
  return ()=>{running=false;clearInterval(timer);};
 },[item.id,archived,complete]);
 const stats=[[item.reps+' / '+GOAL,item.game==='robo'?'Cargo delivered':'Crossings'],[item.reps*100,'Points'],[duration(item.seconds),'Session time']];
 if(Number.isFinite(item.movementSeconds))stats.push([duration(item.movementSeconds),'Movement time']);
 if(Number.isFinite(item.meanRange))stats.push([item.meanRange+'°','Avg. '+g.joint.toLowerCase()+' travel']);
 if(Number.isFinite(item.invalidAttempts))stats.push([item.invalidAttempts,'Missed attempts']);
 return <View style={{gap:15}}><Kicker color={g.dark}>{g.place}   /   {archived?'Exercise history':'Session results'}</Kicker><Heading>{complete?'World complete.':'Session ended.'}</Heading>
 <View style={{...panel,padding:0,gap:0,overflow:'hidden',flexDirection:wide?'row':'column'}}>
 <View style={{flex:wide?1.1:undefined,backgroundColor:item.game==='robo'?'#ECC394':'#C2D7B9',justifyContent:'center'}}>
 <View style={{width:'100%',aspectRatio:600/320}}><World game={item.game} q={item.game==='robo'?.35:0} reps={item.reps} result departure={arrival} jump={item.game==='frog'&&complete&&!archived?Math.min(1,.8+arrival*.2):1}/></View></View>
 <View style={{flex:wide?1:undefined,padding:20,gap:12}}>
 <Txt weight="800" size={29}>{g.name}</Txt><Txt size={14} color={C.muted}>{new Date(item.date).toLocaleString()}</Txt>
 <View style={{...row,flexWrap:'wrap',gap:12,opacity:.35+.65*arrival}}>{stats.map(([v,k])=><View key={k} style={{minWidth:'44%',gap:1}}><Txt weight="800" size={26}>{v}</Txt><Txt size={13} color={C.muted}>{k}</Txt></View>)}</View>
 <View style={{height:1,backgroundColor:C.line}}/><Txt size={14}>{m.name} · Pose {sources(item).pose} · EMG {sources(item).emg} · {sources(item).verification}</Txt>
 {Number.isFinite(item.threshold)&&<Txt size={13} color={C.muted}>EMG threshold  {item.threshold.toFixed(3)} relative units{item.sensitivity!=null?' · '+sensitivityName(item.sensitivity):''}</Txt>}</View></View>
 <View style={{...row,flexWrap:'wrap'}}><Btn icon="play" onPress={replay}>Play again</Btn><Btn variant="light" icon="back" onPress={back}>{archived?'History':'Arcade'}</Btn></View><ReviewPanel key={item.id} item={item}/></View>;
}
