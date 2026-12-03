import React,{useState,useEffect,useRef} from 'react';
import {View} from 'react-native';
import {GAMES,MODES} from '../core/catalog';
import {simPose} from '../core/pose';
import Signals,{Skeleton} from '../ui/Signals';
import {C,Btn,Txt,Kicker,row,panel} from '../ui/Kit';
import World from '../art/World';
import LivePreview from '../ui/LivePreview';
import {enableFeedback,cue} from '../ui/feedback';

const steps=['Start pose','Movement','Ready'];

export function sensitivityName(f){
  return f===.25?'Low':f===.5?'High':'Standard';
}

export default function Preparation({
  s,game,mode,wide,onStart,url,
  width=1024,availableHeight=650
}){
  const g=GAMES[game];
  const src=MODES[mode];
  const step=['rest','work','ready'].indexOf(s.stage);

  const [advanced,showAdvanced]=useState(false);

  const live=src.pose==='live';
  const waiting=s.countdown!=null;
  const capturing=s.progress>0;
  const busy=capturing||waiting;
  const previous=useRef(s.stage);

  useEffect(()=>{
    const old=previous.current;
    previous.current=s.stage;

    if(live&&(
      (old==='rest'&&s.stage==='work')||
      (old==='work'&&s.stage==='ready')
    )){
      try{cue('rep');}catch{}
    }
  },[s.stage,live]);

  function action(){
    if(waiting){
      s.cancelCountdown();
      return;
    }

    if(live){
      try{enableFeedback();}catch{}
    }

    if(step===2)onStart();
    else s.capture();
  }

  const threeColumns=wide&&width>=900;
  const compactPrep=wide&&availableHeight<620;

  const signalWidth=Math.min(
    255,Math.max(210,Math.floor(width*.23))
  );

  const cameraWidth=Math.min(
    threeColumns?280:340,
    Math.floor((width-80)*(threeColumns?.27:.36)),
    Math.max(140,Math.floor((availableHeight-90)*.75))
  );

  const cameraSize=wide
    ?Math.max(100,Math.min(
      cameraWidth-20,
      Math.floor((availableHeight-95)*.75)
    ))
    :280;
  const range=(a,b)=>Math.round(a)+'° → '+Math.round(b)+'°';

  const inputsReady=step<2
    ? s.frame.captureValid || s.frame.valid
    : s.frame.valid;

  const message=s.note||
    (!inputsReady
      ? (mode==='pose'
          ? 'Waiting for valid side-view pose'
          : 'Waiting for valid pose and EMG')+' · '+s.frame.link
      : step===1
        ? '✓ Starting position saved'
        : step===2
          ? '✓ Calibration complete'
          : 'Inputs ready');

  const primary=waiting
    ? 'Cancel countdown'
    : capturing
      ? 'Capturing…'
      : step===2
        ? 'Enter world'
        : step===0
          ? 'Capture starting position'
          : 'Capture movement';

  const timer=waiting
    ? String(s.countdown)
    : capturing
      ? Math.round(s.progress*100)+'%'
      : live?'5s':'—';

  const signalPanel=<Signals
    frame={s.frame}
    {...{game,mode}}
    cal={s.cal}
    compact={wide}
    horizontal={wide&&!threeColumns}
    balanced={threeColumns}
    plotHeight={threeColumns&&!compactPrep?44:undefined}
    showSkeleton={false}
    style={threeColumns?{flex:1}:undefined}
  />;

  return <View
    testID="preparation-dashboard"
    style={{
      flexDirection:wide?'row':'column',
      gap:12,
      alignItems:'stretch'
    }}
  >

    <View style={{
      width:wide?cameraWidth:'100%',
      flexShrink:0
    }}>

      {live?
        <LivePreview
          {...{url,game}}
          size={cameraSize}
          style={{flex:1,justifyContent:'space-between'}}
        />
        :
        <View style={{
          backgroundColor:'#233D35',
          borderRadius:15,
          padding:10,
          gap:10,
          flex:1
        }}>
          <Kicker color="#DBE9C8">Exercise guide</Kicker>

          <View style={{
            height:wide?(compactPrep?130:170):132,
            borderRadius:9,
            overflow:'hidden',
            backgroundColor:game==='robo'?'#ECC394':'#C2D7B9'
          }}>
            <World game={game} q={step===1?.96:0}/>
          </View>

          <Kicker color="#DBE9C8">Pose guide</Kicker>

          <View style={{height:100}}>
            <Skeleton pose={simPose(game,step===1?1:0)}
              game={game}/>
          </View>

          <Txt size={13} color="#DBE9C8">
            {g.exercise} · {g.muscle}
          </Txt>
        </View>
      }

    </View>

    <View style={{
      flex:wide?1:undefined,
      minWidth:0,
      gap:10
    }}>

      <View style={{
        ...panel,
        padding:compactPrep?10:14,
        gap:compactPrep?5:8,
        flex:threeColumns?1:undefined,
        justifyContent:threeColumns?'space-between':undefined
      }}>

        <View style={{...row,gap:8}}>
          {steps.map((name,i)=>
            <View key={name} style={{flex:1,gap:4}}>
              <View style={{
                height:4,
                borderRadius:3,
                backgroundColor:i<=step?g.dark:C.line
              }}/>
              <Txt weight="700" size={13}
                color={i<=step?C.ink:C.muted}>
                {i<step?'✓ ':i+1+'  '}{name}
              </Txt>
            </View>
          )}
        </View>

        <Txt weight="800" size={compactPrep?20:23}>
          {[
            'Capture your starting position',
            'Capture comfortable movement',
            'Ready to play'
          ][step]}
        </Txt>

        <Txt size={15} color={C.muted}>
          {step===2
            ?g.brief
            :g[s.stage]+' '+(
              live
                ?'Keep your side facing the camera.'
                :'The simulator sets this pose.'
            )}
        </Txt>

        {step===2&&s.cal&&
          <View style={{
            backgroundColor:'#E7ECDE',
            borderRadius:8,
            padding:9,
            gap:3
          }}>
            <Txt weight="700" size={15}>
              {g.joint} {range(s.cal.rest.main,s.cal.work.main)}
              {game==='frog'
                ?' · Hip '+range(s.cal.rest.hip,s.cal.work.hip)
                :''
              }
            </Txt>
            <Txt size={13}>
              EMG threshold · {sensitivityName(s.fraction)}
              {' · '}{s.cal.threshold.toFixed(3)} relative units
            </Txt>
          </View>
        }

        <View style={{
          ...row,
          minHeight:compactPrep?52:62,
          padding:7,
          gap:11,
          borderRadius:10,
          backgroundColor:'#E4EADB'
        }}>
          <View style={{
            width:64,
            minHeight:50,
            justifyContent:'center',
            alignItems:'center'
          }}>
            <Txt
              accessibilityLiveRegion="polite"
              weight="800"
              size={capturing?24:36}
            >
              {timer}
            </Txt>
          </View>

          <View style={{flex:1,gap:3}}>
            <Txt weight="700" size={16}>
              {waiting
                ?'Get into position'
                :capturing
                  ?'Hold your position'
                  :step===2
                    ?'Ready to start'
                    :live
                      ?'Hands-free calibration'
                      :'Simulated calibration'
              }
            </Txt>

            <Txt size={13} color={C.muted}>
              {waiting
                ?step===2
                  ?'The game will start automatically.'
                  :'Hold still when the countdown ends.'
                :capturing
                  ?'Collecting fresh samples.'
                  :live
                    ?'Five seconds to prepare.'
                    :'Capture the simulated pose.'
              }
            </Txt>

            <View style={{
              height:4,
              backgroundColor:C.line,
              borderRadius:3,
              overflow:'hidden'
            }}>
              <View style={{
                height:4,
                width:((waiting
                  ?1-s.countdown/5
                  :s.progress)*100)+'%',
                backgroundColor:g.dark
              }}/>
            </View>
          </View>
        </View>

        <Txt size={13} color={C.muted}>
          {src.emg==='sim'
            ?'EMG input is simulated.'
            :g.muscle+' bridge input. Physical EMG verification is pending. Use approved, off-body test input for integration.'
          }
        </Txt>

        <View style={{
          minHeight:compactPrep?20:30,
          justifyContent:'center'
        }}>
          <Txt
            accessibilityLiveRegion="polite"
            size={13}
            weight="600"
            color={s.note||(!inputsReady&&mode!=='pose')
              ?'#913D24'
              :inputsReady?g.dark:C.muted
            }
          >
            {message}
          </Txt>
        </View>

        {step===0&&advanced&&
          <View style={{...row,flexWrap:'wrap'}}>
            <Txt size={13}>Activation threshold</Txt>

            {[.25,.35,.5].map(v=>
              <Btn key={v}
                disabled={busy}
                variant={s.fraction===v?'mint':'light'}
                onPress={()=>s.setFraction(v)}>
                {sensitivityName(v)}
              </Btn>
            )}
          </View>
        }

        <View style={{...row,flexWrap:'wrap',gap:8}}>
          <Btn
            style={{flexGrow:1}}
            onPress={action}
            disabled={capturing||(!waiting&&!live&&!inputsReady)}
            icon={waiting?'close':step===2?'play':'compass'}
          >
            {primary}
          </Btn>

          {step===0&&
            <Btn
              variant="light"
              disabled={busy}
              onPress={()=>showAdvanced(!advanced)}
            >
              {advanced?'Hide advanced settings':'Advanced settings'}
            </Btn>
          }
        </View>

      </View>

      {!threeColumns&&signalPanel}

    </View>

    {threeColumns&&
      <View style={{width:signalWidth,flexShrink:0}}>
        {signalPanel}
      </View>
    }

  </View>;
}
