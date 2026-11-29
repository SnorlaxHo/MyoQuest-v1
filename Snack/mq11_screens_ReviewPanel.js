import React,{useMemo,useState} from 'react';
import {View} from 'react-native';
import {C,Txt,Btn,Kicker,panel,row} from './mq11_ui_Kit';
import {GAMES} from './mq11_core_catalog';
import {review,fmt,percent,sec} from './mq11_core_review';
import {sessionCsv,sessionPdf} from './mq11_data_report';
import {deliver,exportAvailable} from './mq11_data_export';
export function Stat({label,value}) {
  return <View style={{minWidth:100,flexGrow:1,gap:2}}><Txt size={23} weight="800">{value}</Txt><Txt size={13} color={C.muted}>{label}</Txt></View>;
}
export function Meter({value,max=1,color=C.mint}) {
  return <View style={{height:6,backgroundColor:'#DFE3D6',borderRadius:3,overflow:'hidden'}}>
    {Number.isFinite(value)&&<View style={{height:6,width:Math.min(100,100*value/max)+'%',backgroundColor:color}}/>}</View>;
}
export default function ReviewPanel({item}) {
  const a=useMemo(()=>review(item),[item]),g=GAMES[item.game];
  const [selected,select]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const r=a.reps[selected-1];
  const phases=r?Object.entries(r.phases).map(([name,p])=>({name,...p})):a.phases;
  async function exportFile(type) {
    setBusy(true);setError('');
    try {
      const name='MyoQuest-'+item.game+'-'+String(item.id).replace(/[^\w-]/g,'_').slice(0,60)+'.'+type;
      await deliver(name,type==='pdf'?sessionPdf(item):sessionCsv(item),type==='pdf'?'application/pdf':'text/csv;charset=utf-8');
    } catch {setError('Export could not be completed. Try again.');}
    finally {setBusy(false);}
  }
  return <View style={{...panel,gap:16}}>
    <Kicker color={g.dark}>Movement review</Kicker>
    <Txt size={25} weight="800">Inside your repetitions</Txt>
    <View style={{...row,flexWrap:'wrap',gap:16}}>
      <Stat label={'Mean '+g.joint.toLowerCase()+' ROM · '+a.rom.n+' reps'} value={fmt(a.rom.mean)+'°'}/>
      {item.game==='frog'&&<Stat label={'Mean hip ROM · '+a.hip.n+' reps'} value={fmt(a.hip.mean)+'°'}/>}
      <Stat label={'Mean rep time · '+a.time.n+' reps'} value={sec(a.time.mean)+' s'}/>
      <Stat label={'Observed time · '+a.coverageCount+' reps'} value={percent(a.coverage)}/>
    </View>
    <Txt size={14} color={C.muted}>{a.rom.n>1?'Across these repetitions, '+g.joint.toLowerCase()+' ROM varied by '+fmt(a.rom.spread)+'° (max − min). ':''}{a.time.n>1?'Repetition times varied by '+sec(a.time.spread)+' s. ':''}{a.coverage===null?'No paired time is available for this record.':'Coverage uses paired observed time divided by the corresponding repetition time.'}</Txt>
    <View style={{...row,flexWrap:'wrap',gap:5}}><Btn variant={!selected?'mint':'light'} onPress={()=>select(0)}>Session</Btn>
      {a.reps.map(rep=><Btn key={rep.id} label={'Inspect repetition '+rep.id} variant={selected===rep.id?'mint':'light'} onPress={()=>select(rep.id)}>{rep.id}</Btn>)}</View>
    {r?<View style={{gap:6}}><Txt weight="700">Repetition {r.id} · {g.joint} {fmt(r.rom)}°{item.game==='frog'?' · Hip '+fmt(r.hip)+'°':''}</Txt>
      <Meter value={r.rom} max={180} color={g.dark}/><Txt size={14}>{sec(r.ms)} s duration · {sec(r.observed)} s observed · {percent(r.coverage)} coverage</Txt>
      <Txt size={13} color={C.muted}>Accepted samples {fmt(r.accepted,0)} · Excluded intervals {fmt(r.excluded,0)} · Estimated intervals {fmt(r.estimated,0)}</Txt></View>:
      <View style={{gap:6}}>{a.reps.map(v=><View key={v.id} style={{...row,flexWrap:'wrap'}}><Txt size={13} weight="700">Rep {v.id}</Txt><View style={{flex:1,minWidth:90,gap:3}}><Meter value={v.rom} max={180} color={g.dark}/><Meter value={v.ms} max={Math.max(1,...a.reps.map(x=>x.ms??0))} color="#708369"/></View><Txt size={13}>{fmt(v.rom)}°  /  {sec(v.ms)} s</Txt></View>)}</View>}
    {!a.reps.length&&<Txt color={C.muted}>No scored repetitions were recorded.</Txt>}
    <Txt size={17} weight="700">{r?'Repetition '+r.id:'Session'} phase breakdown</Txt>
    {phases.map(p=><View key={p.name} style={{...row,flexWrap:'wrap',borderTopWidth:1,borderColor:C.line,paddingTop:7}}>
      <Txt weight="700" size={14} style={{minWidth:85,textTransform:'capitalize'}}>{p.name}</Txt>
      <Txt size={13}>{sec(p.ms)} s observed   ·   {fmt(p.emg,3)} a.u.   ·   {sec(p.active)} s active</Txt></View>)}
    <Txt size={13} color={C.muted}>2D ROM covers the scored movement. Phase means use observed time as weight. Active time counts paired intervals with both endpoints above or at threshold. N/A indicates unavailable data.</Txt>
    {exportAvailable?<View style={{...row,flexWrap:'wrap'}}><Btn disabled={busy} onPress={()=>exportFile('pdf')}>Export PDF</Btn><Btn disabled={busy} variant="light" onPress={()=>exportFile('csv')}>Export CSV</Btn></View>:<Txt>Open this result on iOS or web to export a file.</Txt>}
    {!!error&&<Txt accessibilityLiveRegion="polite" color="#923D27">{error}</Txt>}
  </View>;
}
