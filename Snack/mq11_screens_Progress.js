import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import {Btn,C,Heading,Kicker,Txt,panel,row} from './mq11_ui_Kit';
import {LogRow} from './mq11_screens_Lobby';
import {Meter,Stat} from './mq11_screens_ReviewPanel';
import {GAMES,MODES} from './mq11_core_catalog';
import {progress,weekStart,review,fmt,sec,goalValue} from './mq11_core_review';
import {readText,writeText} from './mq11_data_history';
import {duration} from './mq11_data_sessions';
function Goal({count,storageKey}) {
  const [goal,setGoal]=useState(null),[busy,setBusy]=useState(true),[message,setMessage]=useState('');
  useEffect(()=>{let alive=true;
    readText(storageKey).then(v=>{if(alive)setGoal(goalValue(v));}).catch(()=>{if(alive)setMessage('Your goal could not be read.');}).finally(()=>{if(alive)setBusy(false);});
    return ()=>{alive=false;};
  },[storageKey]);
  async function save(delta) {
    const next=goalValue((goal??0)+delta);
    if(!next || busy)return;
    setBusy(true);
    try {await writeText(String(next),storageKey);setGoal(next);setMessage('');}
    catch {setMessage('Could not save your goal. Try again.');}
    finally {setBusy(false);}
  }
  return <View style={{gap:8}}><View style={{...row,flexWrap:'wrap',justifyContent:'space-between'}}>
    <View><Txt weight="700">Weekly session goal</Txt><Txt size={14} color={C.muted}>{goal?count+' of '+goal+' sessions':'Choose a personal target for this game and input mode.'}</Txt></View>
    <View style={row}>{goal!==null&&<Btn label="Decrease weekly goal" variant="light" disabled={busy||goal===1} onPress={()=>save(-1)}>−</Btn>}
    <Btn label="Increase weekly goal" variant="mint" disabled={busy||goal===14} onPress={()=>save(1)}>{goal===null?'Set goal · 1 session':'＋'}</Btn></View></View>
    {goal!==null&&<Meter value={count} max={goal} color={C.ink}/>}
    {!!message&&<Txt color="#923D27">{message}</Txt>}</View>;
}
export default function Progress({history,start,open,initialMode='sim'}){
  const [game,setGame]=useState(history[0]?.game??'robo'),[mode,setMode]=useState(history[0]?.mode??initialMode);
  const now=Date.now(),{all,weekly,weekReps,seconds,totalReps}=progress(history,mode,game,now),g=GAMES[game];
  const trends=all.slice(0,6).map(s=>({s,a:review(s)}));
  return <View style={{gap:15}}>
    <Kicker>Move. Measure. Improve.</Kicker><Heading>Your progress.</Heading>
    <View style={{...row,flexWrap:'wrap'}}>{Object.entries(GAMES).map(([k,v])=><Btn key={k} variant={k===game?'dark':'light'} onPress={()=>setGame(k)}>{v.name}</Btn>)}</View>
    <View style={{...row,flexWrap:'wrap',gap:5}}>{Object.entries(MODES).map(([k,v])=><Btn key={k} variant={k===mode?'mint':'light'} onPress={()=>setMode(k)}>{v.name}</Btn>)}</View>
    <Txt size={14} color={C.muted}>Pose {MODES[mode].pose==='sim'?'simulated':'bridge input'} · EMG {MODES[mode].emg==='sim'?'simulated':'bridge input, physical source unverified'}</Txt>
    <View style={{...panel,borderTopWidth:4,borderTopColor:g.dark}}>
      <Kicker color={g.dark}>Week of {new Date(weekStart(now)).toLocaleDateString()} · Local Monday start</Kicker>
      <View style={{...row,flexWrap:'wrap',gap:18}}><Stat label="Sessions this week" value={weekly.length}/><Stat label="Valid reps this week" value={weekReps}/><Stat label="Session time this week" value={duration(seconds)}/><Stat label="Valid reps in saved history" value={totalReps}/></View>
      <Goal key={game+mode} count={weekly.length} storageKey={'myoquest-goal-v1-'+game+'-'+mode}/>
    </View>
    <View style={panel}><Txt size={21} weight="800">Recent movement trend</Txt>
      {trends.length?<><Txt size={13} color={C.muted}>Up to six sessions, newest first. Bars show mean {g.joint.toLowerCase()} ROM on a 0–180° scale.</Txt>
        {trends.map(({s,a})=><View key={s.id} style={{gap:5}}><LogRow item={s} onPress={()=>open(s)}/><Meter value={a.rom.mean} max={180} color={g.dark}/>
          <Txt size={13}>{g.joint} {fmt(a.rom.mean)}°{game==='frog'?' · Hip '+fmt(a.hip.mean)+'°':''} · Mean rep {sec(a.time.mean)} s</Txt></View>)}</>:
        <><Txt color={C.muted}>No saved {g.name} sessions with this input mode yet.</Txt><Btn style={{alignSelf:'flex-start'}} onPress={()=>start(game,mode)}>Prepare {g.name}</Btn></>}
    </View>
  </View>;
}
