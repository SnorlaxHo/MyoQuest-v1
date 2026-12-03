import React from 'react';
import {View,Text,Pressable,Platform} from 'react-native';
import {Svg,Path,Circle,Rect} from 'react-native-svg';
export const C={paper:'#F5F3E9',surface:'#FDFAF1',ink:'#20362F',muted:'#52675B',line:'#CFD4C5',mint:'#C8DCAB',amber:'#E9A870'};
const paths={
  arcade:'M3 5h7v7H3z M14 5h7v7h-7z M3 16h7v4H3z M14 16h7v4h-7z',
  history:'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v6l4 2',
  link:'M2 13h4l3-7 4 13 3-8 2 2h4',
  arrow:'M4 12h15m-6-6 6 6-6 6', back:'M20 12H5m6-6-6 6 6 6',
  compass:'M12 2v3m0 14v3M2 12h3m14 0h3 M8 16l2-6 6-2-2 6z',
  check:'M4 12l5 5L20 6', pause:'M8 4v16m8-16v16',clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',
  play:'M7 4l13 8-13 8z',pin:'M12 21s7-7 7-12a7 7 0 1 0-14 0c0 5 7 12 7 12z M12 7a2 2 0 1 0 .01 0',
  box:'M3 7l9-4 9 4v10l-9 4-9-4zm0 0 9 4 9-4m-9 4v10',
  flag:'M5 21V3l7 2 7-2v11l-7 2-7-2',close:'M5 5l14 14M19 5 5 19'
};
export function Icon({name,size=18,color=C.ink}){return <Svg width={size} height={size} viewBox="0 0 24 24" {...(Platform.OS==='web'?{'aria-hidden':true}:{accessible:false})}><Path d={paths[name]} fill="none" stroke={color} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round"/></Svg>}
export function Brand(){return <View style={{flexDirection:'row',alignItems:'center',gap:9}}>
<Svg width={37} height={37} viewBox="0 0 40 40"><Rect width="40" height="40" rx="11" fill={C.ink}/><Path d="M7 27L14 12H19L22 21L26 12H31L23 29H19L16 20L12 29Z" fill={C.mint}/><Circle cx="32" cy="8" r="2" fill="#EEAB76"/></Svg>
<Txt size={23} weight="800" style={{letterSpacing:-1.1}}>MyoQuest</Txt></View>}
export function Txt({children,size=16,weight='400',color=C.ink,style,...props}){return <Text {...props} style={[{fontFamily:Platform.select({ios:'System',default:'System'}),fontWeight:weight,fontSize:size,color},style]}>{children}</Text>}
export function Kicker({children,color=C.muted}){return <Txt size={11} color={color} weight="700" style={{letterSpacing:1.45,textTransform:'uppercase'}}>{children}</Txt>}
export function Heading({children,small=false}){return <Txt accessibilityRole="header" weight="800" size={small?32:44} style={{letterSpacing:small?-1.3:-2,lineHeight:small?38:49}}>{children}</Txt>}
export function Btn({children,onPress,icon,variant='dark',disabled,style,label,...props}){
 const dark=variant==='dark', fg=dark?'#FFFDF2':C.ink;
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:!!disabled}} disabled={disabled} onPress={onPress} {...props}
 style={({pressed})=>[{minHeight:46,paddingHorizontal:17,backgroundColor:dark?C.ink:variant==='mint'?C.mint:C.surface,borderRadius:12,borderWidth:1,borderColor:dark?C.ink:C.line,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:8,opacity:disabled?.42:pressed?.75:1},style]}>
 {icon&&<Icon name={icon} color={fg}/>}<Txt size={15} color={fg} weight="700">{children}</Txt></Pressable>;
}
export const row={flexDirection:'row',alignItems:'center',gap:10};
export const panel={backgroundColor:C.surface,borderRadius:17,borderColor:C.line,borderWidth:1,padding:21,gap:14};
export function Source({mode,link}){
 const simulated=mode==='sim',healthy=link==='Connected',paused=link==='Paused';
 const label=simulated?'Simulation':mode==='pose'?'Pose input · EMG sim':mode==='emg'?'Pose sim · EMG input':'Pose + EMG inputs';
 const color=paused?'#78837B':simulated?'#A96836':healthy?'#39724C':'#986043';
 return <View style={{...row,gap:7}}><View style={{width:8,height:8,backgroundColor:color,borderRadius:4}}/><Txt size={13} weight="600">{label}{!simulated||paused||link==='Simulated signal loss'?' · '+link:''}</Txt></View>;
}
