import { WebSocket } from 'ws';

const pages = [
  'home','progress','history','connect','session','result'
];

const games = ['robo','frog'];
const modes = ['sim','pose','emg','full'];

const stages = ['rest','work','ready','play','complete'];
const phases = ['reset','ready','moving','return'];

const numeric = (value,min,max) =>
  Number.isFinite(value) && value>=min && value<=max;

const optionalNumber = (value,min,max) =>
  value==null || numeric(value,min,max);

const optionalEnum = (value,values) =>
  value==null || values.includes(value);

export function validateSnapshot(d){
  if(!d || d.v!==1 || d.kind!=='session'){
    return null;
  }

  if(!pages.includes(d.page) ||
     !modes.includes(d.mode) ||
     !optionalEnum(d.game,games) ||
     !optionalEnum(d.stage,stages) ||
     !optionalEnum(d.phase,phases)){
    return null;
  }

  if(typeof d.paused!=='boolean' ||
     typeof d.valid!=='boolean'){
    return null;
  }

  if(!optionalNumber(d.reps,0,6) ||
     (d.reps!=null && !Number.isInteger(d.reps)) ||
     !optionalNumber(d.seconds,0,86400) ||
     !optionalNumber(d.countdown,1,5) ||
     !optionalNumber(d.progress,0,1) ||
     !optionalNumber(d.main,0,180) ||
     !optionalNumber(d.hip,0,180) ||
     !optionalNumber(d.emg,0,1) ||
     !optionalNumber(d.threshold,0,1)){
    return null;
  }

  if(d.page==='session' &&
     (!games.includes(d.game) || !stages.includes(d.stage))){
    return null;
  }

  const active = d.page==='session';

  if(d.emgSource!=null && (
    d.emgSource!=='rms-normalized-experimental' ||
    !active ||
    d.mode!=='full' ||
    !numeric(d.threshold,0,1)
  )){
    return null;
  }
  const result = d.page==='result' && d.stage==='complete';

  const reps = active || result ? d.reps??null : null;

  return {
    v:1,
    page:d.page,
    mode:d.mode,
    game:active||result?d.game??null:null,
    stage:active||result?d.stage??null:null,
    phase:active?d.phase??null:null,
    reps,
    points:reps==null?null:reps*100,
    seconds:active||result?d.seconds??null:null,
    countdown:active?d.countdown??null:null,
    progress:active?d.progress??null:null,
    paused:active&&d.paused,
    valid:active&&d.valid,
    main:active&&d.valid?d.main??null:null,
    hip:active&&d.valid?d.hip??null:null,
    emg:active&&d.valid?d.emg??null:null,
    threshold:active?d.threshold??null:null,
    ...(active && d.emgSource==='rms-normalized-experimental'
      ? {emgSource:d.emgSource}
      : {})
  };
}

function isLoopback(address){
  return address==='127.0.0.1' ||
    address==='::1' ||
    address==='::ffff:127.0.0.1';
}

export function createSessionMonitor({ttl=2500}={}){

  const monitors = new Set();

  let owner = null;
  let snapshot = null;
  let lastSeen = 0;

  function send(client,payload){
    if(client.readyState!==WebSocket.OPEN) return;

    if(client.bufferedAmount>32000){
      client.terminate();
      return;
    }

    try{
      client.send(JSON.stringify(payload));
    }catch{
      client.terminate();
    }
  }

  function status(){
    return {
      v:1,
      kind:'session-monitor',
      clientConnected:!!owner&&!!snapshot,
      session:snapshot,
      receivedAt:snapshot?lastSeen:null
    };
  }

  function publish(){
    const payload = status();

    for(const client of monitors){
      send(client,payload);
    }
  }

  function release(client){
    if(owner!==client) return;

    owner=null;
    snapshot=null;
    lastSeen=0;

    publish();
  }

  const timer=setInterval(()=>{
    if(owner && Date.now()-lastSeen>ttl){
      const expired=owner;
      release(expired);
      expired.terminate();
    }
  },100);

  timer.unref();

  function handle(client,request){

    const path=request.url;

    if(path!=='/session' && path!=='/monitor'){
      return false;
    }

    client.control=true;

    client.on('error',()=>client.terminate());

    if(path==='/monitor'){

      if(!isLoopback(request.socket.remoteAddress)){
        client.close(1008,'Local monitor only');
        return true;
      }

      monitors.add(client);

      client.on('close',()=>monitors.delete(client));

      client.on('message',()=>{
        client.close(1008,'Read-only monitor');
      });

      send(client,status());

      return true;
    }

    if(owner){
      client.close(1008,'Session publisher already active');
      return true;
    }

    owner=client;
    lastSeen=Date.now();

    client.on('close',()=>release(client));

    client.on('message',(raw,binary)=>{

      if(client!==owner) return;

      if(binary || raw.length>4096){
        client.close(1008,'Invalid session packet');
        return;
      }

      try{
        const data=validateSnapshot(
          JSON.parse(raw.toString())
        );

        if(!data){
          client.close(1008,'Invalid session snapshot');
          return;
        }

        snapshot=data;
        lastSeen=Date.now();

        publish();

      }catch{
        client.close(1008,'Invalid session JSON');
      }
    });

    return true;
  }

  function dispose(){
    clearInterval(timer);

    owner?.terminate();

    for(const client of monitors){
      client.terminate();
    }

    monitors.clear();

    owner=null;
    snapshot=null;
    lastSeen=0;
  }

  return {handle,dispose};
}
