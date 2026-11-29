import {Platform} from 'react-native';
import * as Haptics from 'expo-haptics';
import {createAudioPlayer} from 'expo-audio';
let audio, players;
export function disableFeedback(){
 if(players){for(const player of Object.values(players))player.remove();players=null;}
 if(audio){audio.close().catch(()=>{});audio=null;}
}
export function enableFeedback(){
 if(Platform.OS!=='web'){
   try{
     players??={};
     const sounds={rep:require('../../assets/rep.wav'),miss:require('../../assets/miss.wav'),finish:require('../../assets/finish.wav')};
     for(const [name,sound] of Object.entries(sounds))if(!players[name])players[name]=createAudioPlayer(sound);
   }catch{}
   return;
 }
 const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
 if(Context)try{audio??=new Context();audio.resume().catch(()=>{});}catch{}
}
export function cue(event){
 if(Platform.OS!=='web') {
   const kind=Haptics.NotificationFeedbackType;
   const player=players?.[event];
   if(player)player.seekTo(0).then(()=>{if(players?.[event]===player)player.play();}).catch(()=>{});
   const vibration=event==='rep'?Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light):Haptics.notificationAsync(event==='miss'?kind.Warning:kind.Success);
   vibration.catch(()=>{});
 }else if(audio?.state==='running'){
   const notes=event==='finish'?[392,494,587,784]:event==='miss'?[294,247]:[440,587];
   notes.forEach((hz,i)=>{
     const osc=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+i*.095;
     osc.type='sine';osc.frequency.value=hz;gain.gain.setValueAtTime(.0001,at);
     gain.gain.exponentialRampToValueAtTime(.08,at+.012);gain.gain.exponentialRampToValueAtTime(.0001,at+.18);
     osc.connect(gain);gain.connect(audio.destination);osc.start(at);osc.stop(at+.19);
     osc.onended=()=>{osc.disconnect();gain.disconnect();};
   });
 }
}
