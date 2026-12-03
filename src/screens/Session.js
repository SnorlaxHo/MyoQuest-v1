import React,{useState,useEffect,useRef} from 'react';
import {View,useWindowDimensions,AppState,AccessibilityInfo,Platform,Modal} from 'react-native';
import {useSession} from '../core/useSession';
import {GAMES,MODES,GOAL} from '../core/catalog';
import {duration} from '../data/sessions';
import World from '../art/World';
import Signals,{angleSummary,Status} from '../ui/Signals';
import {enableFeedback,disableFeedback,cue} from '../ui/feedback';
import {C,Txt,Kicker,Heading,Btn,row,panel} from '../ui/Kit';
import Preparation from './Preparation';
import {exerciseSnapshot} from '../data/sessionTelemetry';

export function GameField({s,game,mode,wide,height,expanded,setExpanded}){
 const g=GAMES[game],blocked=s.paused||!s.frame.valid,returning=s.state.phase==='return';
 const phase=blocked?(s.paused?'Paused':'Signal lost'):s.leap<1?g.done:returning?(game==='robo'?'Extend arm':'Stand tall'):s.state.phase==='reset'?'Start position':game==='robo'?'Curl':'Crouch';
 const side=expanded && wide;
 return <View testID="game-dashboard" style={{gap:10,flexDirection:side?'row':'column',alignItems:side?'stretch':undefined}}>
 <View style={{borderRadius:16,overflow:'hidden',flex:side?1:undefined,backgroundColor:game==='robo'?'#ECC394':'#C2D7B9',height}}>
 <World {...{game}} q={s.q} reps={s.state.reps} jump={s.leap} release={s.release} releaseQ={s.releaseQ}/>
 <View pointerEvents="none" style={{position:'absolute',top:wide?15:8,left:wide?18:9,borderRadius:13,backgroundColor:'#FFFAEA',paddingVertical:wide?9:5,paddingHorizontal:wide?17:9,gap:1}}>
 <Kicker color={g.dark}>{g.place}</Kicker><Txt weight="800" size={wide?49:26} style={{letterSpacing:-2}}>{s.state.reps} / {GOAL}</Txt>
 <Txt weight="700" size={wide?16:12}>{s.state.reps*100} pts</Txt></View>
 <View style={{position:'absolute',top:wide?15:8,right:wide?16:8,alignItems:'flex-end',maxWidth:wide?320:'60%',gap:4}}>
 <Btn variant="light" label={expanded?'Collapse signal monitor':'Expand signal monitor'} onPress={()=>setExpanded(!expanded)} style={{paddingHorizontal:10}}>{expanded?'Hide signals':angleSummary(s.frame,game)+'   ＋'}</Btn>
 {!expanded&&<Status state={s.frame.state}/>}
 </View>
 <View style={{position:'absolute',left:0,right:0,bottom:0,backgroundColor:'rgba(31,52,44,.94)',paddingHorizontal:wide?20:10,paddingVertical:wide?10:6,...row,justifyContent:'space-between'}}>
 <Txt weight="800" size={wide?32:21} color="#FFF7DF">{phase}</Txt>
 <View style={{...row,gap:4}}>{Array.from({length:GOAL},(_,i)=><View key={i} style={{width:wide?20:10,height:7,borderRadius:4,backgroundColor:i<s.state.reps?'#E1EA9B':'#697B6C'}}/>)}</View></View>
 {(!s.paused&&s.notice||blocked||s.leap<1)&&<View pointerEvents="none" style={{position:'absolute',left:'4%',right:'4%',bottom:wide?69:42,alignItems:'center'}}>
 <View style={{paddingVertical:7,paddingHorizontal:14,maxWidth:'98%',borderRadius:10,backgroundColor:s.paused?'#F4F1E4':s.notice||!s.frame.valid?'#FFE0AD':'#E3EBAF'}}>
 <Txt accessibilityLiveRegion="polite" size={wide?21:15} weight="700">{s.paused?'Resume at your starting position':s.notice?'!  '+s.notice.message:!s.frame.valid?s.frame.link+' · check pose and EMG':'+100  ·  '+g.done}</Txt></View></View>}
 </View>{side&&<View style={{width:285,flexShrink:0,height,minHeight:0}}>
      <Signals frame={s.frame} {...{game,mode}}
        cal={s.cal} compact
        style={{flex:1,justifyContent:'space-between'}}/>
    </View>}</View>;
}
export default function Session({
  game,mode,url,onFinish,onBack,onLink,
  availableHeight,sessionSnapshot
}){
 const s=useSession({game,mode,url,onFinish,captureDelayMs:MODES[mode].pose==='live'?5000:0}),g=GAMES[game],play=s.stage==='play';
 const {width,height}=useWindowDimensions();
 const usableHeight=availableHeight||Math.max(0,height-110);
 const wide=width>=780&&usableHeight>=460;
 const [expanded,setExpanded]=useState(true),[tools,showTools]=useState(false),[feedback,setFeedback]=useState(false),[confirm,setConfirm]=useState(false);
 const resumeAfter=useRef(false),lastRep=useRef(0);
 const [headerHeight,setHeaderHeight]=useState(60);
 const [footerHeight,setFooterHeight]=useState(46);

 useEffect(()=>{
   if(sessionSnapshot){
     sessionSnapshot.current=exerciseSnapshot(s,game,mode);
   }
 });

 useEffect(()=>{
   return ()=>{
     if(sessionSnapshot){
       sessionSnapshot.current=null;
     }
   };
 },[sessionSnapshot]);
 useEffect(()=>()=>disableFeedback(),[]);
 useEffect(()=>{onLink?.(s.paused?'Paused':s.frame.link)},[onLink,s.paused,s.frame.link]);
 useEffect(()=>{const sub=AppState.addEventListener('change',v=>{if(v!=='active'){resumeAfter.current=false;s.pause();}});return ()=>sub.remove();},[s.stage]);
 useEffect(()=>{if(s.state.reps<=lastRep.current)return;
   lastRep.current=s.state.reps;
   if(feedback)cue(s.state.reps===GOAL?'finish':'rep');
   if(Platform.OS==='ios')AccessibilityInfo.announceForAccessibility(g.done+'. '+s.state.reps+' of '+GOAL);
 },[s.state.reps,feedback,g]);
 useEffect(()=>{if(s.notice&&feedback)cue('miss');},[s.notice?.at]);
 function requestEnd(){resumeAfter.current=!s.paused;s.pause();setConfirm(true);}
 function cancelEnd(){setConfirm(false);if(resumeAfter.current)s.resume();}
 const fieldHeight=wide
   ?Math.max(250,Math.floor(
      usableHeight-headerHeight-footerHeight-24
      -(tools&&mode==='sim'?65:0)
    ))
   :Math.min(400,Math.max(215,(width-34)*.55));
 return <View style={{gap:10}}>
 <View
   onLayout={e=>setHeaderHeight(
     e.nativeEvent.layout.height
   )}
   style={{...row,justifyContent:'space-between',flexWrap:'wrap'}}>
 <View style={{gap:1}}><Kicker color={g.dark}>{g.place}   /   {play?'In session':'Preparation'}</Kicker><Heading small>{g.name}</Heading></View>
 {play?<Btn variant="light" disabled={s.state.reps===GOAL} onPress={s.paused?s.resume:s.pause} icon={s.paused?'play':'pause'}>{s.paused?'Resume':'Pause'}</Btn>:<Btn variant="light" onPress={onBack} icon="back">Arcade</Btn>}</View>
 {play?<><GameField {...{s,game,mode,wide,expanded,setExpanded}} height={fieldHeight}/>
 <View
   onLayout={e=>setFooterHeight(
     e.nativeEvent.layout.height
   )}
   style={{...row,flexWrap:'wrap',justifyContent:'space-between'}}>
 {MODES[mode].pose==='sim'&&<Btn disabled={s.paused||!s.frame.valid||s.state.reps===GOAL||(!s.target&&s.state.phase==='reset')} icon="play" onPress={()=>s.setTarget(s.target?0:1)}>{s.target?(game==='robo'?'Extend arm':'Stand up'):(game==='robo'?'Bend arm':'Crouch frog')}</Btn>}
 <Txt size={14} color={C.muted}>Session time  {duration(s.seconds)}</Txt>
 <View style={{...row,flexWrap:'wrap'}}><Btn variant="light" onPress={()=>{if(feedback)disableFeedback();else enableFeedback();setFeedback(!feedback);}}>Cues {feedback?'on':'off'}</Btn>
 {mode==='sim'&&<Btn variant={tools?'mint':'light'} onPress={()=>showTools(!tools)}>Simulator</Btn>}
 <Btn variant="light" disabled={s.state.reps===GOAL} onPress={requestEnd}>End session</Btn></View></View>
 {tools&&mode==='sim'&&<View style={{...row,flexWrap:'wrap'}}><Kicker>Simulated inputs</Kicker>{[['normal','Normal'],['weak','Weak EMG'],['lost','Drop signal']].map(([v,label])=><Btn key={v} variant={s.fault===v?'mint':'light'} onPress={()=>{s.setFault(v);s.setTarget(0);}}>{label}</Btn>)}</View>}
 {expanded&&!wide&&<Signals frame={s.frame} {...{game,mode}} cal={s.cal}/>}
 </>:<Preparation
      {...{s,game,mode,wide,url,width}}
      availableHeight={Math.max(0,usableHeight-headerHeight-12)}
      onStart={s.start}/>}
 <Modal visible={confirm} transparent animationType="fade" onRequestClose={cancelEnd}>
 <View style={{flex:1,alignItems:'center',justifyContent:'center',padding:22,backgroundColor:'rgba(20,39,34,.72)'}}>
 <View accessibilityViewIsModal style={{...panel,width:'100%',maxWidth:390}}><Heading small>End session?</Heading><Txt>Progress so far will be saved.</Txt>
 <View style={{...row,flexWrap:'wrap'}}><Btn variant="mint" onPress={cancelEnd}>Cancel</Btn><Btn onPress={()=>{setConfirm(false);s.finish();}}>End &amp; save</Btn></View></View></View></Modal></View>;
}
