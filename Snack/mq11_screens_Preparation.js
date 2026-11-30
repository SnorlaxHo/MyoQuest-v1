import React,{useState,useEffect,useRef} from 'react';
import {View} from 'react-native';
import {GAMES,MODES} from './mq11_core_catalog';
import {simPose} from './mq11_core_pose';
import Signals,{Skeleton} from './mq11_ui_Signals';
import {C,Btn,Txt,Kicker,row,panel} from './mq11_ui_Kit';
import World from './mq11_art_World';
import LivePreview from './mq11_ui_LivePreview';
import {enableFeedback,cue} from './mq11_ui_feedback';
const steps=['Start pose','Movement','Ready'];
export function sensitivityName(f){return f===.25?'Low':f===.5?'High':'Standard';}
export default function Preparation({s,game,mode,wide,onStart,url}){
 const g=GAMES[game],src=MODES[mode],step=['rest','work','ready'].indexOf(s.stage);
 const [advanced,showAdvanced]=useState(false);
 const live=src.pose==='live';
 const waiting=s.countdown!=null;
 const busy=s.progress>0||waiting;
 const previous=useRef(s.stage);

 useEffect(()=>{
   const old=previous.current;
   previous.current=s.stage;
   if(live&&((old==='rest'&&s.stage==='work')||(old==='work'&&s.stage==='ready'))){
     try{cue('rep');}catch{}
   }
 },[s.stage,live]);

 function action(){
   if(live){try{enableFeedback();}catch{}}
   if(step===2)onStart();
   else s.capture();
 }
 const range=(a,b)=>Math.round(a)+'° → '+Math.round(b)+'°';
 return <View style={{flexDirection:wide?'row':'column',gap:14,alignItems:wide?'flex-start':'stretch'}}>
 <View style={{...panel,flex:wide?1.45:undefined,gap:13}}>
 {live?(wide?null:<LivePreview url={url} game={game}/>):<View style={{...row,alignItems:'stretch',backgroundColor:game==='robo'?'#ECC394':'#C2D7B9',borderRadius:10,overflow:'hidden'}}>
 <View style={{height:132,flex:1.7}}><World game={game} q={step===1?.96:0}/></View>
 <View style={{backgroundColor:'#29443A',width:'30%',padding:6,alignItems:'center'}}><Kicker color="#DBE9C8">Pose guide</Kicker><View style={{width:'100%',height:99}}><Skeleton pose={simPose(game,step===1?1:0)} game={game}/></View></View></View>}
 <View style={{...row,gap:5}}>{steps.map((name,i)=><View key={name} style={{flex:1,gap:5}}><View style={{height:4,borderRadius:3,backgroundColor:i<=step?g.dark:C.line}}/><Txt weight="700" size={13} color={i<=step?C.ink:C.muted}>{i<step?'✓ ':i+1+'  '}{name}</Txt></View>)}</View>
 <Txt weight="800" size={25}>{['Capture your starting position','Capture comfortable movement','Ready to play'][step]}</Txt>
 <Txt color={C.muted}>{step===2?g.brief:g[s.stage]+' '+(src.pose==='sim'?'The simulator sets this pose.':'Keep your side facing the camera.')}</Txt>
 {step===1&&<Txt weight="700" color={g.dark}>✓ Starting position saved</Txt>}
 {step===2?<View style={{backgroundColor:'#E7ECDE',borderRadius:10,padding:12,gap:4}}>
 <Txt weight="700">{g.joint}  {range(s.cal.rest.main,s.cal.work.main)}{game==='frog'?'   ·   Hip  '+range(s.cal.rest.hip,s.cal.work.hip):''}</Txt>
 <Txt size={14}>EMG threshold · {sensitivityName(s.fraction)} · {s.cal.threshold.toFixed(3)} relative units</Txt></View>:
 <Txt size={14} color={C.muted}>{src.emg==='sim'?'EMG input is simulated.':g.muscle+' bridge input. Physical EMG verification is pending. Use approved, off-body test input for integration.'}</Txt>}
 {step===0&&!busy&&<><Btn variant="light" style={{alignSelf:'flex-start'}} onPress={()=>showAdvanced(!advanced)}>{advanced?'Hide advanced settings':'Advanced settings'}</Btn>
 {advanced&&<View style={{...row,flexWrap:'wrap'}}><Txt size={14}>Activation threshold</Txt>{[.25,.35,.5].map(v=><Btn key={v} variant={s.fraction===v?'mint':'light'} onPress={()=>s.setFraction(v)}>{sensitivityName(v)}</Btn>)}</View>}</>}
 {busy&&<View style={{height:6,borderRadius:3,backgroundColor:C.line,overflow:'hidden'}}><View style={{height:6,width:(s.progress*100)+'%',backgroundColor:g.dark}}/></View>}
 {!!s.note&&<Txt color="#913D24">{s.note}</Txt>}
 {!s.frame.valid&&<Txt color={mode==='pose'?C.muted:'#913D24'}>{
    mode==='pose'
      ? 'Waiting for valid side-view pose'
      : 'Waiting for valid pose and EMG'
    } · {s.frame.link}</Txt>}
 {waiting&&<View style={{backgroundColor:'#E4EADB',borderRadius:12,padding:12,alignItems:'center',gap:4}}>
   <Txt size={48} weight="800" accessibilityLiveRegion="polite">{s.countdown}</Txt>
   <Txt weight="700">Get into position</Txt>
   <Txt size={14} color={C.muted}>{step===2?'The game will start automatically.':'Hold still when the countdown ends.'}</Txt>
   <Btn variant="light" onPress={s.cancelCountdown}>Cancel countdown</Btn>
 </View>}
 <Btn onPress={action} disabled={busy||(!live&&!s.frame.valid)} icon={step===2?'play':'compass'}>{waiting?'Get ready…':step===2?'Enter world':busy?'Capturing…':step===0?'Capture starting position':'Capture movement'}</Btn>
 </View><View style={{flex:wide?1:undefined,gap:12}}>
    {live&&wide&&<LivePreview url={url} game={game}/>}
    <Signals frame={s.frame} {...{game,mode}} cal={s.cal}/></View></View>;
}
