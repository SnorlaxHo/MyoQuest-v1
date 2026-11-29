import React from 'react';
import {Svg,G} from 'react-native-svg';
import {PortBackdrop,PortActor} from './mq11_art_Port';
import {FernBackdrop,FernActor} from './mq11_art_Fern';
import {Paper} from './mq11_art_primitives';
export default function World({game,q=.72,reps=0,jump=1,cover=false,release=null,releaseQ=.72,result=false,departure=0}){
  return <Svg width="100%" height="100%" viewBox="0 0 600 320" preserveAspectRatio={cover?'xMidYMid slice':'xMidYMid meet'} accessible={false}>
    {game==='robo'?<G><PortBackdrop/><PortActor {...{q,reps,jump,release,releaseQ,result,departure}}/></G>:<G><FernBackdrop reps={reps}/><FernActor {...{q,reps,jump,cover}}/></G>}<Paper/>
  </Svg>;
}
