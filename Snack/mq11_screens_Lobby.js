import React from 'react';
import {View,Pressable,useWindowDimensions} from 'react-native';
import {sources} from './mq11_core_review';
import World from './mq11_art_World';
import {C,Txt,Kicker,Heading,Icon,row} from './mq11_ui_Kit';
import {GAMES,MODES,GOAL} from './mq11_core_catalog';
import {duration} from './mq11_data_sessions';
export function LogRow({item,onPress}){
 const spec=GAMES[item.game];
 return <Pressable accessibilityRole="button" accessibilityLabel={'View '+spec.name+' session'} onPress={onPress} style={({pressed})=>[{...row,flexWrap:'wrap',borderTopWidth:1,borderColor:C.line,paddingVertical:13,opacity:pressed?.65:1}]}>
 <View style={{width:42,height:42,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:spec.color}}><Icon name={item.game==='robo'?'box':'flag'}/></View>
 <View style={{flex:1,minWidth:115}}><Txt weight="700">{spec.name}</Txt><Txt size={13} color={C.muted}>{new Date(item.date).toLocaleString()} · {MODES[item.mode].name}</Txt><Txt size={12} color={C.muted}>Pose {sources(item).pose} · EMG {sources(item).emg}</Txt></View>
 <Txt size={14}>{item.reps*100} pts  ·  {item.reps}/{GOAL} reps</Txt><Txt size={14} color={C.muted}>{duration(item.seconds)}</Txt><Icon name="arrow"/></Pressable>;
}
export function Lobby({select,history,open,goHistory}){
 const {width,height}=useWindowDimensions(),wide=width>=680,artHeight=wide?Math.min(298,Math.max(176,height*.33)):190;
 return <View style={{gap:22}}>
 <View style={{gap:5}}><Heading>Choose your world.</Heading><Txt size={16} color={C.muted}>Two motion-powered games. Pick a movement to begin.</Txt></View>
 <View style={{flexDirection:wide?'row':'column',gap:18}}>
 {Object.entries(GAMES).map(([key,g])=><Pressable key={key} accessibilityRole="button" accessibilityLabel={'Prepare '+g.name} onPress={()=>select(key)} style={({pressed})=>({flex:wide?1:undefined,borderRadius:20,overflow:'hidden',borderWidth:1,borderColor:C.line,backgroundColor:C.surface,opacity:pressed?.85:1})}>
 <View style={{height:artHeight,backgroundColor:g.color}}><World game={key} cover q={key==='robo'?.81:0}/>
 <View pointerEvents="none" style={{position:'absolute',left:18,top:16,...row,gap:5,backgroundColor:'#FFF8E8',borderRadius:20,paddingHorizontal:10,paddingVertical:5}}><Icon name="pin" size={13}/><Txt size={12} weight="600">{g.place}</Txt></View></View>
 <View style={{...row,justifyContent:'space-between',paddingHorizontal:20,paddingVertical:17}}>
 <View style={{gap:4}}><Kicker color={g.dark}>{g.exercise}</Kicker><Txt size={32} weight="800" style={{letterSpacing:-1.4}}>{g.name}</Txt></View>
 <View style={{borderRadius:24,width:44,height:44,alignItems:'center',justifyContent:'center',backgroundColor:key==='robo'?'#F1D5B9':'#D7E4C7'}}><Icon name="arrow" size={21}/></View></View>
 </Pressable>)}</View>
 <View style={{gap:8}}><View style={{...row,justifyContent:'space-between'}}><Txt size={20} weight="700">Recent sessions</Txt><Pressable accessibilityRole="button" onPress={goHistory} style={{...row,minHeight:44}}><Txt size={14} weight="600">View history</Txt><Icon name="arrow" size={16}/></Pressable></View>
 {history.length?<LogRow item={history[0]} onPress={()=>open(history[0])}/>:<View style={{...row,borderTopWidth:1,borderColor:C.line,paddingVertical:13}}><Icon name="history" color={C.muted}/><Txt size={14} color={C.muted}>Your first session will appear here when you finish a game.</Txt></View>}</View></View>;
}
