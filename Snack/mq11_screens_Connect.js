import React,{useState} from 'react';
import {View,TextInput,Pressable,Keyboard} from 'react-native';
import {MODES,sourceLabel} from './mq11_core_catalog';
import {C,Txt,Heading,Kicker,Btn,panel,row,Icon} from './mq11_ui_Kit';
export default function Connect({mode,choose,url,setUrl,link,reveal}){
 const [draft,setDraft]=useState(url),[error,setError]=useState('');
 React.useEffect(()=>{const sub=Keyboard.addListener('keyboardDidShow',()=>reveal?.());return ()=>sub.remove();},[reveal]);
 function apply(){
  try{const u=new URL(draft.trim());if(!['ws:','wss:'].includes(u.protocol)||!u.hostname||u.username||u.password)throw Error();setUrl(draft.trim());setError('Address applied.');Keyboard.dismiss();}catch{setError('Enter a WebSocket address such as ws://192.168.1.20:8765');}
 }
 return <View style={{gap:18}}><Heading>Connections</Heading>
 <Txt color={C.muted}>Choose where each signal comes from.</Txt>
 <View style={{...row,flexWrap:'wrap',alignItems:'stretch'}}>{Object.entries(MODES).map(([k,m])=><Pressable key={k} accessibilityRole="radio" accessibilityState={{selected:k===mode}} onPress={()=>choose(k)} style={{...panel,width:'48%',flexGrow:1,gap:6,backgroundColor:k===mode?'#E1EAD4':C.surface,borderColor:k===mode?C.ink:C.line}}>
 <View style={{...row,justifyContent:'space-between'}}><Txt weight="700" size={18}>{m.name}</Txt>{k===mode&&<Icon name="check"/>}</View><Txt size={14} color={C.muted}>Pose · {sourceLabel(m.pose)}    EMG · {sourceLabel(m.emg)}</Txt></Pressable>)}</View>
 {mode!=='sim'?<View style={panel}><Kicker>MacBook bridge</Kicker><Txt weight="700">{link}</Txt><TextInput accessibilityLabel="WebSocket address" value={draft} onChangeText={v=>{setDraft(v);setError('')}} onFocus={reveal} returnKeyType="done" onSubmitEditing={apply} autoCapitalize="none" autoCorrect={false} placeholder="ws://192.168.1.20:8765" style={{minHeight:48,paddingHorizontal:14,borderWidth:1,borderColor:C.line,borderRadius:9,color:C.ink,backgroundColor:'white',fontSize:16}}/><Btn onPress={apply} style={{alignSelf:'flex-start'}}>Apply address</Btn>{!!error&&<Txt accessibilityLiveRegion="polite" size={14} color={error==='Address applied.'?'#376447':'#943C23'}>{error}</Txt>}</View>:<View style={{...row,paddingVertical:8}}><Icon name="link"/><Txt size={15}>Simulation runs locally. Both input channels are generated.</Txt></View>}</View>;
}
