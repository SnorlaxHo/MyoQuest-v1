import React,{useEffect,useRef,useState} from 'react';
import {View,ScrollView,Pressable,useWindowDimensions,StatusBar,ActivityIndicator,KeyboardAvoidingView,Platform} from 'react-native';
import {SafeAreaProvider,useSafeAreaInsets,initialWindowMetrics} from 'react-native-safe-area-context';
import {C,Brand,Txt,Heading,Btn,Icon,row,Source} from './mq11_ui_Kit';
import {Lobby,LogRow} from './mq11_screens_Lobby';
import Progress from './mq11_screens_Progress';
import Session from './mq11_screens_Session';
import ControlCenter from './mq11_screens_ControlCenter';
import Connect from './mq11_screens_Connect';
import Results from './mq11_screens_Results';
import {MODES} from './mq11_core_catalog';
import {connect} from './mq11_data_bridge';
import {readSessions,saveSession} from './mq11_data_sessions';
import {pageSnapshot,publishSession} from './mq11_data_sessionTelemetry';

const tabs=[['home','arcade','Arcade'],['progress','compass','Progress'],['history','history','History'],['connect','link','Connections']];
export default function App(){

  const local=Platform.OS==='web'&&
    ['localhost','127.0.0.1','[::1]']
      .includes(globalThis.location?.hostname);

  const control=local&&
    new URLSearchParams(globalThis.location.search)
      .get('view')==='control';

  return <SafeAreaProvider initialMetrics={initialWindowMetrics}>
    {control?<ControlCenter/>:<Arcade/>}
  </SafeAreaProvider>;
}
function Arcade(){
 const insets=useSafeAreaInsets(), scroll=useRef(null);
 const [filter,setFilter]=useState('all');
 const sessionSnapshot=useRef(null);
 const latestSnapshot=useRef(null);
 const [page,setPage]=useState('home'),[game,setGame]=useState('robo'),[mode,setMode]=useState('sim');
 const [url,setUrl]=useState(''),[link,setLink]=useState('Offline');
 const [history,setHistory]=useState([]),[item,setItem]=useState(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const [pending,setPending]=useState([]),[archived,setArchived]=useState(false);
 const [viewportHeight,setViewportHeight]=useState(0);
 const {width}=useWindowDimensions(),compact=width<760,session=page==='session';
 async function load(){setLoading(true);try{setHistory(await readSessions());setError('');}catch{setError('History could not be read.');}finally{setLoading(false);}}
 useEffect(()=>{load();},[]);

 useEffect(()=>{
   latestSnapshot.current=()=>{
     if(page==='session'){
       const snapshot=sessionSnapshot.current;

       return snapshot&&snapshot.game===game&&snapshot.mode===mode
         ?snapshot:null;
     }

     return pageSnapshot(
       page,
       mode,
       page==='result'&&!archived?item:null
     );
   };
 },[page,game,mode,item,archived]);

 useEffect(()=>{
   return publishSession(url,()=>{
     return latestSnapshot.current?.()??null;
   });
 },[url]);
 useEffect(()=>{if(page==='session')return; if(mode!=='sim')return connect(url,setLink);setLink('On device');},[page,mode,url]);
 function start(key){setGame(key);setPage('session');}
 function open(row){setItem(row);setArchived(true);setPage('result');}
 async function persist(row){try{setHistory(await saveSession(row));setPending(rows=>rows.filter(r=>r.id!==row.id));}catch{setPending(rows=>rows.some(r=>r.id===row.id)?rows:[...rows,row]);}}
 function finish(row){setItem(row);setArchived(false);setPage('result');persist(row);}
 const filtered=history.filter(h=>filter==='all'||filter===h.game);
 const tab=page==='result'&&archived?'history':page;
 return <KeyboardAvoidingView enabled={page==='connect'} behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,backgroundColor:C.paper,paddingTop:Math.max(insets.top,Platform.isPad?24:0),paddingBottom:insets.bottom,paddingLeft:insets.left,paddingRight:insets.right}}>
 <StatusBar hidden/>
 <View style={{backgroundColor:C.surface,borderBottomWidth:1,borderColor:C.line,alignItems:'center'}}>
 <View style={{width:'100%',maxWidth:1360,minHeight:session?58:72,paddingHorizontal:compact?16:34,...row,justifyContent:'space-between',flexWrap:'wrap',paddingVertical:9}}>
 <Brand/>
 {!session&&<View accessibilityRole="tablist" style={{...row,gap:2}}>{tabs.map(([id,icon,label])=><Pressable key={id} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{selected:tab===id}} aria-selected={tab===id} onPress={()=>setPage(id)} style={({pressed})=>({...row,gap:6,minHeight:44,paddingHorizontal:compact?11:14,borderRadius:11,backgroundColor:tab===id?'#E4EADB':pressed?'#EBEDE4':'transparent'})}><Icon name={icon} size={17} color={tab===id?C.ink:C.muted}/>{!compact&&<Txt weight={tab===id?'700':'500'} size={14} color={tab===id?C.ink:C.muted}>{label}</Txt>}</Pressable>)}</View>}
 {(width>550||session)&&<Source mode={mode} link={link}/>}</View></View>
 <ScrollView ref={scroll} key={page}
 onLayout={e=>setViewportHeight(e.nativeEvent.layout.height)}
 keyboardShouldPersistTaps="handled" style={{flex:1,minHeight:0}} contentContainerStyle={{alignItems:'center',paddingHorizontal:compact?17:34,paddingVertical:session?10:compact?20:26}}>
 <View style={{width:'100%',maxWidth:1288,gap:12}}>
 {!!error&&<View style={{...row,flexWrap:'wrap'}}><Txt color="#963F27">{error}</Txt><Btn variant="light" onPress={load}>Retry</Btn></View>}
 {pending.length>0&&<View style={{...row,flexWrap:'wrap'}}><Txt color="#963F27">{pending.length} unsaved session(s). Retry before closing the app.</Txt><Btn variant="light" onPress={()=>persist(pending[0])}>Retry save</Btn></View>}
 {loading?<ActivityIndicator accessibilityLabel="Loading session history" color={C.ink}/>:page==='home'?<Lobby select={start} history={history} open={open} goHistory={()=>setPage('history')}/>:page==='progress'?<Progress history={history} initialMode={mode} open={open} start={(key,m)=>{setMode(m);start(key);}}/>:page==='session'?<Session key={game+mode} {...{game,mode,url}} sessionSnapshot={sessionSnapshot} availableHeight={Math.max(0,viewportHeight-20)} onLink={setLink} onBack={()=>setPage('home')} onFinish={finish}/>:page==='connect'?<Connect reveal={()=>scroll.current?.scrollToEnd({animated:true})} {...{mode,url,setUrl,link}} choose={setMode}/>:page==='result'&&item?<Results item={item} archived={archived} back={()=>setPage(archived?'history':'home')} replay={()=>{setMode(item.mode);start(item.game);}}/>:<View style={{gap:14}}><Heading>Exercise history</Heading><Txt color={C.muted}>{history.length?history.length+' saved session'+(history.length===1?'':'s'):'Complete a game to record your first session.'}</Txt><View style={{...row,flexWrap:'wrap'}}>{[['all','All'],['robo','Robo Lift'],['frog','Frog Leap']].map(([k,label])=><Btn key={k} variant={filter===k?'mint':'light'} onPress={()=>setFilter(k)}>{label}</Btn>)}</View>{history.length>0&&!filtered.length&&<Txt color={C.muted}>No sessions for this game yet.</Txt>}{filtered.map(h=><LogRow item={h} key={h.id} onPress={()=>open(h)}/>)}{!history.length&&<Btn style={{alignSelf:'flex-start'}} onPress={()=>setPage('home')} icon="arcade">Choose a world</Btn>}</View>}
 </View></ScrollView></KeyboardAvoidingView>;
}
