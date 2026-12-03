import React,{useEffect,useState} from 'react';
import {
  View,ScrollView,useWindowDimensions
} from 'react-native';
import {Svg,Line,Path,Text as Label} from 'react-native-svg';

import {Txt,Btn,Brand,row} from '../ui/Kit';
import LivePreview from '../ui/LivePreview';
import {connect} from '../data/bridge';
import {GAMES,MODES,GOAL} from '../core/catalog';
import {angles} from '../core/pose.js';

const URL='ws://127.0.0.1:8765';

const C={
  bg:'#111F1A',
  panel:'#20362D',
  border:'#40584C',
  text:'#E2E8DF',
  muted:'#A3BAAB',
  mint:'#C8DCAB',
  lime:'#DDE994',
  amber:'#F3AB70'
};

const now=()=>performance.now();

const finite=(v,min,max)=>
  Number.isFinite(v)&&v>=min&&v<=max;

const display=(v,digits=0,suffix='')=>
  Number.isFinite(v)?v.toFixed(digits)+suffix:'—';

function clock(seconds){
  if(!Number.isFinite(seconds))return '—';
  return String(Math.floor(seconds/60)).padStart(2,'0')
    +':'+String(Math.floor(seconds%60)).padStart(2,'0');
}


/* ==================================================
   Session monitor: read-only, local WebSocket
   ================================================== */

function useMonitor(){

  const [state,setState]=useState({
    link:'Connecting',
    connected:false,
    session:null,
    history:[]
  });

  useEffect(()=>{

    let closed=false;
    let socket;
    let retry;
    let deadline;
    let active=false;
    let received=0;
    let identity='';
    let history=[];

    function clear(link){

      active=false;
      identity='';
      history=[];

      setState({
        link,
        connected:false,
        session:null,
        history:[]
      });
    }

    function start(){

      if(closed)return;

      clear('Connecting');

      try{
        socket=new WebSocket(URL+'/monitor');
      }catch{
        retry=setTimeout(start,1600);
        return;
      }

      const ws=socket;

      deadline=setTimeout(()=>{
        if(ws.readyState!==1)ws.close();
      },4500);

      ws.onopen=()=>{
        clearTimeout(deadline);

        if(!closed&&ws===socket){
          clear('Online');
        }
      };

      ws.onmessage=e=>{

        if(closed||ws!==socket||
           typeof e.data!=='string'||
           e.data.length>4096)return;

        try{

          const d=JSON.parse(e.data);

          if(d.v!==1||d.kind!=='session-monitor')return;

          received=now();

          const session=d.clientConnected?d.session:null;

          active=!!session;

          if(session?.page==='session'){

            const key=session.game+'/'
              +session.mode+'/'
              +(session.stage==='play'?'play':'calibration')+'/' +(session.emgSource??'legacy');

            if(identity!==key){
              identity=key;
              history=[];
            }

            history=history.filter(
              item=>received-item.at<=10000
            );

            history.push({
              at:received,
              main:session.valid&&finite(session.main,0,180)
                ?session.main:null,
              hip:session.valid&&finite(session.hip,0,180)
                ?session.hip:null,
              emg:session.valid&&finite(session.emg,0,1)
                ?session.emg:null
            });

            history=history.slice(-60);

          }else{
            identity='';
            history=[];
          }

          setState({
            link:'Online',
            connected:active,
            session,
            history:[...history]
          });

        }catch{}
      };

      ws.onerror=()=>{
        try{ws.close();}catch{}
      };

      ws.onclose=()=>{

        clearTimeout(deadline);

        if(closed||ws!==socket)return;

        clear('Reconnecting');

        retry=setTimeout(start,1600);
      };
    }

    start();

    const timer=setInterval(()=>{
      if(active&&now()-received>3000){
        clear('Session data stale');
      }
    },250);

    return ()=>{
      closed=true;
      clearInterval(timer);
      clearTimeout(retry);
      clearTimeout(deadline);
      try{socket?.close();}catch{}
    };

  },[]);

  return state;
}


/* ==================================================
   Independent acquisition status
   Rates count distinct received channel observations.
   They are not hardware sampling-frequency estimates.
   ================================================== */

function useAcquisition(){

  const [state,setState]=useState({
    link:'Connecting',
    packet:null,
    poseRate:null,
    emgRate:null,
    benchFresh:false,
    poseFresh:false,
    poseHistory:[],
    rmsHistory:[]
  });

  useEffect(()=>{

    let latest=null;
    let link='Connecting';
    let received=0;
    let poseHistory=[];
    let rmsHistory=[];
    let lastPoseSeq=null;
    let lastRmsSeq=null;

    function append(rows,value,at){
      return [...rows,value]
        .filter(item=>at-item.at<=10000)
        .slice(-240);
    }

    const channels={
      pose:{seq:null,rows:[]},
      emg:{seq:null,rows:[]}
    };

    function reset(){
      for(const c of Object.values(channels)){
        c.seq=null;
        c.rows=[];
      }
    }

    function track(key,timing,at){

      if(!timing||!Number.isSafeInteger(timing.seq))return;

      const c=channels[key];

      if(c.seq===timing.seq)return;

      if(c.seq!==null&&timing.seq<c.seq){
        c.rows=[];
      }

      c.seq=timing.seq;
      c.rows.push(at);
      c.rows=c.rows.filter(v=>at-v<=4000);
    }

    function rate(key,at){

      const c=channels[key];

      c.rows=c.rows.filter(v=>at-v<=4000);

      const r=c.rows;

      if(r.length<2||at-r[r.length-1]>800)return null;

      const span=r[r.length-1]-r[0];

      return span>=1000
        ?(r.length-1)*1000/span
        :null;
    }

    const dispose=connect(URL,(status,packet)=>{

      link=status;

      if(!packet){
        latest=null;
        poseHistory=[];
        rmsHistory=[];
        lastPoseSeq=null;
        lastRmsSeq=null;
        reset();
        return;
      }

      received=now();
      latest=packet;

      const pt=packet.timing?.pose;
      const et=packet.timing?.emg;

      if(!pt||pt.seq!==lastPoseSeq){
        const robo=pt&&pt.age_ms<=300
          ?angles(packet.pose,'robo'):null;
        const frog=pt&&pt.age_ms<=300
          ?angles(packet.pose,'frog'):null;

        poseHistory=append(poseHistory,{
          at:received,
          robo:robo?.main??null,
          knee:frog?.main??null,
          hip:frog?.hip??null
        },received);

        lastPoseSeq=pt?.seq??null;
      }

      if(!et||et.seq!==lastRmsSeq){
        const e=packet.emg;

        const good=et&&et.age_ms<=300
          &&e?.protocol==='rms_v1'
          &&(e?.bench_valid===true ||
             e?.rms_eval_valid===true)
          &&Number.isFinite(e.rms_adc_counts);

        rmsHistory=append(rmsHistory,{
          at:received,
          rms:good?e.rms_adc_counts:null
        },received);

        lastRmsSeq=et?.seq??null;
      }

      track('pose',packet.timing?.pose,received);

      if(packet.emg?.status!=='disconnected'){
        track('emg',packet.timing?.emg,received);
      }
    });

    const timer=setInterval(()=>{

      const at=now();
      const packet=latest&&at-received<=500?latest:null;

      setState({
        link:packet?'Connected':link==='Connected'?'Stream stale':link,
        packet,
        poseHistory:poseHistory.filter(
          x=>at-x.at<=10000
        ),
        rmsHistory:rmsHistory.filter(
          x=>at-x.at<=10000
        ),
        poseFresh:!!(
          packet?.timing?.pose &&
          packet.timing.pose.age_ms+at-received<=300
        ),
        benchFresh:!!(
          packet?.timing?.emg &&
          packet.timing.emg.age_ms + at-received <= 300
        ),
        poseRate:packet&&packet.timing?.pose
          ?rate('pose',at):null,
        emgRate:packet&&packet.timing?.emg
          ?rate('emg',at):null
      });

    },100);

    return ()=>{
      clearInterval(timer);
      dispose();
    };

  },[]);

  return state;
}


/* ==================================================
   Shared dashboard components
   ================================================== */

function Card({children,style}){
  return <View style={[{
    backgroundColor:C.panel,
    borderWidth:1,
    borderColor:C.border,
    borderRadius:14,
    padding:14,
    gap:8
  },style]}>
    {children}
  </View>;
}

function Caption({children}){
  return <Txt size={13} weight="700" color={C.muted}
    style={{letterSpacing:1.1}}>
    {children}
  </Txt>;
}

function Metric({label,value,color=C.mint,size=30}){
  return <View style={{flex:1,minWidth:0,gap:4}}>
    <Caption>{label}</Caption>
    <Txt size={size} weight="800" color={color}
      style={{fontVariant:['tabular-nums']}}>
      {value}
    </Txt>
  </View>;
}

function StatusCard({label,value,healthy=false}){
  return <Card style={{flex:1,minWidth:0,padding:11}}>
    <Caption>{label}</Caption>

    <View style={{...row,gap:7}}>
      <View style={{
        width:7,height:7,borderRadius:4,
        backgroundColor:healthy?C.lime:C.amber
      }}/>

      <Txt size={16} color={C.text} weight="700"
        style={{flex:1}}>
        {value}
      </Txt>
    </View>
  </Card>;
}

function sessionLabel(s){

  if(!s)return 'Waiting for client';

  if(s.page==='result'){
    if(s.stage!=='complete')return 'Reviewing history';
    return s.reps===GOAL?'World complete':'Session ended';
  }

  if(s.page!=='session'){
    return ({
      home:'Arcade · Standby',
      connect:'Connections',
      history:'Exercise history',
      progress:'Health progress'
    })[s.page]||'Standby';
  }

  if(s.paused)return 'Paused';

  if(s.countdown!=null)return 'Get into position';

  if(s.progress>0)return 'Capturing calibration';

  if(s.stage==='play'){
    return s.valid?'Exercise in progress':'Awaiting valid signals';
  }

  return ({
    rest:'Starting position',
    work:'Movement calibration',
    ready:'Ready to enter world'
  })[s.stage]||'Preparation';
}


/* ==================================================
   Time-based charts: missing values produce gaps.
   ================================================== */

function chartPath(rows,key,max,end,gapMs=750){

  let path='';
  let previous=null;

  for(const item of rows){

    const age=end-item.at;

    if(age<0||age>10000||!finite(item[key],0,max)){
      previous=null;
      continue;
    }

    const x=40+560*(1-age/10000);
    const y=82-72*item[key]/max;

    const next=previous!==null&&item.at-previous<=gapMs;

    path+=(next?' L':' M')+x.toFixed(2)+' '+y.toFixed(2);

    previous=item.at;
  }

  return path.trim();
}

function SignalChart({
  label,value,detail,history,series,max,threshold,height,gapMs=750
}){

  const end=now();

  const hasData=history.some(
    item=>series.some(s=>finite(item[s.key],0,max))
  );

  return <Card style={{
      gap:6,
      ...(height==='100%'?{
        flex:1,minHeight:0,padding:10
      }:{})
    }}>

    <View style={{...row,justifyContent:'space-between'}}>
      <Caption>{label}</Caption>

      <Txt color={series[0].color} size={21} weight="800">
        {value}
      </Txt>
    </View>

    <View style={{
      position:'relative',
      ...(height==='100%'?{
        flex:1,minHeight:0
      }:{})
    }}>

      <Svg width="100%" height={height}
        style={height==='100%'?{
          position:'absolute',top:0,left:0
        }:undefined}
        viewBox="0 0 610 100"
        preserveAspectRatio="none">

        {[10,46,82].map((y,i)=>
          <React.Fragment key={y}>
            <Line x1={40} x2={600} y1={y} y2={y}
              stroke={C.border} strokeWidth={.8}/>
            <Label x={33} y={y+3} fill={C.muted}
              textAnchor="end" fontSize={11}>
              {max===1?(1-i*.5).toFixed(1):max-i*max/2}
            </Label>
          </React.Fragment>
        )}

        {[40,152,264,376,488,600].map(x=>
          <Line key={x} x1={x} x2={x}
            y1={10} y2={82}
            stroke={C.border} strokeWidth={.7}/>
        )}

        {finite(threshold,0,max)&&
          <Line x1={40} x2={600}
            y1={82-72*threshold/max}
            y2={82-72*threshold/max}
            stroke={C.amber}
            strokeDasharray="5 4"/>
        }

        {series.map(s=>
          <Path key={s.key}
            d={chartPath(history,s.key,max,end,gapMs)}
            fill="none"
            stroke={s.color}
            strokeWidth={2}
            strokeDasharray={s.dash}/>
        )}

        <Label x={40} y={98} fill={C.muted} fontSize={10}>
          −10 s
        </Label>

        <Label x={600} y={98} fill={C.muted}
          textAnchor="end" fontSize={10}>
          Now
        </Label>

      </Svg>

      {!hasData&&
        <View pointerEvents="none" style={{
          position:'absolute',
          top:0,bottom:0,left:40,right:0,
          alignItems:'center',
          justifyContent:'center'
        }}>
          <Txt size={13} color={C.muted}>
            Awaiting session measurements
          </Txt>
        </View>
      }

    </View>

    <Txt size={12} color={C.muted}>{detail}</Txt>

  </Card>;
}


/* ==================================================
   MacBook Control Center
   ================================================== */

export default function ControlCenter(){

  const {width,height}=useWindowDimensions();

  const wide=width>=950 && height>=720;
  const Layout=wide?View:ScrollView;
  const [bodyHeight,setBodyHeight]=useState(0);

  const monitor=useMonitor();
  const acquisition=useAcquisition();

  const [camera,setCamera]=useState('Awaiting preview');
  const [fullscreenNote,setFullscreenNote]=useState('');

  const s=monitor.session;
  const game=s?.game;
  const spec=GAMES[game];
  const mode=MODES[s?.mode];

  const packet=acquisition.packet;

  const emg=packet?.emg;

  const bleBench=emg?.transport==='ble';

  const benchAdc=bleBench&&acquisition.benchFresh
    &&Number.isInteger(emg?.adc)
    &&emg.adc>0&&emg.adc<4095
    ?emg.adc:null;

  const diagnostic=emg?.transport==='serial'
    ||emg?.source==='sim'
    ||emg?.source==='bench';

  const rmsBench=emg?.protocol==='rms_v1';

  const rmsModeLabel=emg?.source==='rms-eval'
    ? 'RMS Evaluation'
    : 'RMS Bench';

   const emgStatus=rmsBench
     ? acquisition.benchFresh&&
        (emg?.bench_valid===true ||
         emg?.rms_eval_valid===true)
       ? rmsModeLabel+' / '+display(emg.rms_adc_counts,2)
       : rmsModeLabel+' / Awaiting signal'
     :bleBench
    ?benchAdc!==null
      ?'BLE Bench / '+benchAdc
      :'BLE Bench / No valid ADC'
    :diagnostic
      ?'Serial / diagnostic'
      :emg?.status==='ok'
        ?'Signal · not verified'
        :emg?.status==='invalid'
          ?'Invalid input'
          :'Not connected';

  const poseStatus=packet?.pose
    ?'Landmarks received'
    :packet?.timing?.pose
      ?'No valid landmarks'
      :'Awaiting pose input';

  const poseTime=packet?.timing?.pose;
  const emgTime=packet?.timing?.emg;

  const offset=poseTime&&emgTime
    ?Math.abs(poseTime.t_ms-emgTime.t_ms)
    :null;

  const current=s?.page==='session';

  const livePose=mode?.pose==='live';
  const simulatedEmg=mode?.emg==='sim';

  const liveAngles=current&&livePose
    &&acquisition.poseFresh
    ?angles(packet?.pose,game):null;

  const jointValue=current
    ?livePose
      ?display(liveAngles?.main,0,'°')
      :s.valid?display(s.main,0,'°'):'—'
    :'—';

  const jointHistory=livePose
    ?(acquisition.poseHistory??[]).map(x=>({
      at:x.at,
      main:game==='frog'?x.knee:x.robo,
      hip:game==='frog'?x.hip:null
    }))
    :monitor.history;

  const rmsValue=acquisition.benchFresh
    &&emg?.protocol==='rms_v1'
    &&(emg?.bench_valid===true ||
        emg?.rms_eval_valid===true)
    ?emg.rms_adc_counts:null;

  const rmsMax=Math.max(10,Math.ceil(
    Math.max(
      0,
      ...(acquisition.rmsHistory??[])
        .map(x=>x.rms)
        .filter(Number.isFinite)
    )/10
  )*10);

  const experimentalEmg=
    s?.page==='session' &&
    s?.mode==='full' &&
    s?.emgSource==='rms-normalized-experimental';

  const showActivation=simulatedEmg||experimentalEmg;

  const emgValue=current&&s.valid
    ?display(s.emg,3,' a.u.'):'—';

  const jointSeries=[
    {key:'main',color:C.amber}
  ];

  if(game==='frog'){
    jointSeries.push({
      key:'hip',color:C.mint,dash:'5 4'
    });
  }

  const chartHeight=wide?'100%':110;

  const previewSize=wide
    ?Math.max(80,Math.min(
        Math.floor(width*.37)-60,
        Math.floor(
          ((bodyHeight||height-310)-140)*.75
        )
      ))
    :240;

  async function fullscreen(){

    try{

      const doc=globalThis.document;

      if(doc?.fullscreenElement){
        await doc.exitFullscreen();
      }else if(doc?.documentElement?.requestFullscreen){
        await doc.documentElement.requestFullscreen();
      }else{
        setFullscreenNote(
          'Use the browser fullscreen shortcut.'
        );
        return;
      }

      setFullscreenNote('');

    }catch{
      setFullscreenNote(
        'Use Control + Command + F for browser fullscreen.'
      );
    }
  }

  return <Layout
    style={{
      flex:1,
      minHeight:0,
      backgroundColor:C.bg,
      ...(wide?{padding:12,gap:10}:{})
    }}
    {...(wide?{}:{
      contentContainerStyle:{
        flexGrow:1,padding:12,gap:12
      }
    })}
  >

    <View style={{
      ...row,
      justifyContent:'space-between',
      flexWrap:'wrap'
    }}>

      <View style={{
        ...row,
        flex:1,
        minWidth:0,
        gap:15
      }}>
        <View style={{
          backgroundColor:'#E7ECDE',
          borderRadius:10,
          padding:8
        }}>
          <Brand/>
        </View>

        <View style={{flex:1}}>
          <Txt size={wide?25:20} weight="800" color={C.text}>
            Control Center
          </Txt>
          <Caption>MULTIMODAL MOVEMENT INTELLIGENCE</Caption>
        </View>
      </View>

      <Btn variant="mint" onPress={fullscreen}>
        Fullscreen
      </Btn>

    </View>

    {!!fullscreenNote&&
      <Txt color={C.amber} size={13}>{fullscreenNote}</Txt>
    }

    <View style={{
      flexDirection:wide?'row':'column',
      gap:10
    }}>
      <StatusCard
        label="01 / CAMERA"
        value={camera}
        healthy={camera!=='Awaiting preview'}
      />
      <StatusCard
        label="02 / POSE ENGINE"
        value={poseStatus}
        healthy={!!packet?.pose}
      />
      <StatusCard
        label="03 / SESSION CLIENT"
        value={monitor.connected?'Connected':'Awaiting client'}
        healthy={monitor.connected}
      />
      <StatusCard
        label="04 / EMG INPUT"
        value={emgStatus}
      />
    </View>

    <View
      onLayout={e=>{
        const h=e.nativeEvent.layout.height;
        if(wide){
          setBodyHeight(old=>Math.abs(old-h)>1?h:old);
        }
      }}
      style={{
        flexDirection:wide?'row':'column',
        alignItems:'stretch',
        ...(wide?{flex:1,minHeight:0}:{flexGrow:1}),
        gap:10
      }}>

      <Card style={{
        flex:wide?1:undefined,
        minWidth:0,
        gap:10
      }}>

        <Caption>LIVE VISION / MEDIAPIPE</Caption>

        <LivePreview
          url={URL}
          game={game||'all'}
          size={previewSize}
          onStatus={setCamera}
          style={{
            flex:wide?1:undefined,
            backgroundColor:'#182B25',
            justifyContent:'space-between'
          }}
        />

        <View style={{
          ...row,
          justifyContent:'space-between'
        }}>
          <Txt color={C.muted} size={12}>Camera preview</Txt>
          <Txt color={C.mint} size={12}>Side-view tracking</Txt>
        </View>

      </Card>

      <View style={{
        flex:wide?1.65:undefined,
        minWidth:0,
        minHeight:0,
        gap:10
      }}>

        <Card style={{gap:6,padding:12}}>

          <View style={{
            ...row,
            justifyContent:'space-between'
          }}>
            <Caption>ACTIVE SESSION</Caption>
            <Txt size={13} color={C.mint}>
              {sessionLabel(s)}
            </Txt>
          </View>

          <View style={{...row,justifyContent:'space-between'}}>

            <View style={{flex:1}}>
              <Txt color={C.text} weight="800" size={30}>
                {spec?.name||'Standby'}
              </Txt>

              <Txt size={13} color={C.muted}>
                {spec?.exercise||'Choose a world on the iPad'}
                {mode?' · '+mode.name:''}
              </Txt>
            </View>

            {s?.countdown!=null&&
              <View style={{
                backgroundColor:C.mint,
                borderRadius:12,
                paddingHorizontal:18,
                paddingVertical:8
              }}>
                <Txt size={35} weight="800" color={C.bg}>
                  {s.countdown}
                </Txt>
              </View>
            }

          </View>

          <View style={{...row,gap:16}}>
            <Metric label="REPETITIONS"
              value={s?.reps!=null?s.reps+' / '+GOAL:'—'}/>
            <Metric label="POINTS"
              value={display(s?.points)}/>
            <Metric label="ELAPSED"
              value={clock(s?.seconds)}/>
          </View>

          <View style={{
            height:7,
            borderRadius:4,
            overflow:'hidden',
            backgroundColor:C.border
          }}>
            <View style={{
              height:7,
              width:((s?.reps??0)/GOAL*100)+'%',
              backgroundColor:C.mint
            }}/>
          </View>

          <Txt size={12} color={C.muted}>
            {s?.progress>0
              ?'Calibration '+Math.round(s.progress*100)+'%'
              :s?.phase
                ?'Engine phase · '+s.phase
                :'Session status is reported by the client'
            }
          </Txt>

        </Card>

        <SignalChart
          label={livePose
            ?'LIVE JOINT KINEMATICS'
            :'JOINT KINEMATICS'}
          value={jointValue}
          detail={
            (spec?.joint||'Joint angle')+' · 2D angle (°)'
            +(game==='frog'
              ?' · Hip '+display(livePose?liveAngles?.hip:s?.hip,0,'°')+' · dashed'
              :'')
          }
          history={current?jointHistory:[]}
          gapMs={livePose?300:750}
          series={jointSeries}
          max={180}
          height={chartHeight}
        />

        <SignalChart
          label={simulatedEmg
            ?'SIMULATED MUSCLE ACTIVATION'
            :experimentalEmg
              ?'MUSCLE ACTIVATION / EXPERIMENTAL'
              :'MUSCLE ACTIVATION / UNVERIFIED'}
          value={showActivation?emgValue:'—'}
          detail={
            (spec?.muscle||'EMG')+' · '
            +(mode?.emg==='sim'
              ?'Simulated EMG'
              :mode?.emg==='live'
                ?experimentalEmg
                ?'Experimental normalized RMS · Not clinically validated'
                :'Bridge input · physical verification pending'
                :'No active input mode')
            +(s?.threshold!=null
              ?' · Threshold '+display(s.threshold,3)
              :'')
          }
          history={showActivation?monitor.history:[]}
          series={[{key:'emg',color:C.mint}]}
          threshold={showActivation?s?.threshold:null}
          max={1}
          height={chartHeight}
        />

        <SignalChart
          label={emg?.source==='rms-eval' ? 'WIRELESS RMS / EVALUATION' : 'WIRELESS RMS / BENCH'}
          value={display(rmsValue,2,' counts')}
          detail={emg?.source==='rms-eval' ? 'Experimental RMS / Calibration required for scoring' : 'Physical input / Diagnostic only / Not scored'}
          history={acquisition.rmsHistory??[]}
          series={[{key:'rms',color:C.lime}]}
          max={rmsMax}
          gapMs={300}
          height={chartHeight}
        />

      </View>

    </View>

    <Card style={{padding:11}}>

      <View style={{
        flexDirection:wide?'row':'column',
        gap:12
      }}>
        <Metric size={20} label="POSE OBSERVATIONS"
          value={display(acquisition.poseRate,1,' Hz')}/>
        <Metric size={20} label="EMG OBSERVATIONS"
          value={display(acquisition.emgRate,1,' Hz')}/>
        <Metric size={20} label="HOST SAMPLE OFFSET"
          value={display(offset,0,' ms')}/>
        <Metric size={20} label="SENSOR BRIDGE"
          value={acquisition.link}/>
      </View>

      <Txt size={11} color={C.muted}>
        Observed update rates, not hardware sampling rates.
        Sample offset is not network latency.
        {bleBench
          ?(emg?.source==='rms-eval'
            ?' | BLE RMS Evaluation: '
            :' | BLE Bench: ')+(
            benchAdc===null
              ?'No valid ADC'
              :benchAdc+'/4095 · '+(benchAdc/4095).toFixed(3)
          )+(emg?.source==='rms-eval'
            ?' · Scoring requires valid calibration'
            :' · Scoring disabled')
          :''}
      </Txt>

    </Card>

    <View style={{
      ...row,
      justifyContent:'space-between',
      flexWrap:'wrap'
    }}>
      <Txt size={12} color={C.muted}>
        MyoQuest v1 · Research monitoring prototype
      </Txt>
      <Txt size={12} color={C.muted}>
        Session monitor · {monitor.link}
        {'  |  '}Local network
      </Txt>
    </View>

  </Layout>;
}
