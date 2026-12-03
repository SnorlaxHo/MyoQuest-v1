const number = (value,min,max) =>
  Number.isFinite(value)&&value>=min&&value<=max
    ?value:null;

export function pageSnapshot(page,mode,item=null){

  const result=page==='result'&&!!item;

  return {
    v:1,
    kind:'session',
    page,
    mode:result?item.mode:mode,
    game:result?item.game:null,
    stage:result?'complete':null,
    phase:null,
    reps:result?number(item.reps,0,6):null,
    seconds:result?number(item.seconds,0,86400):null,
    countdown:null,
    progress:null,
    paused:false,
    valid:false,
    main:null,
    hip:null,
    emg:null,
    threshold:null
  };
}

export function exerciseSnapshot(s,game,mode){

  const valid=!!s.frame.valid&&!s.paused;

  return {
    ...pageSnapshot('session',mode),
    game,
    stage:s.stage,
    phase:s.state.phase,
    reps:number(s.state.reps,0,6),
    seconds:number(s.seconds,0,86400),
    countdown:number(s.countdown,1,5),
    progress:number(s.progress,0,1),
    paused:!!s.paused,
    valid,
    main:valid?number(s.frame.ang?.main,0,180):null,
    hip:valid?number(s.frame.ang?.hip,0,180):null,
    emg:valid?number(s.frame.value,0,1):null,
    threshold:number(s.cal?.threshold,0,1),
    ...(mode==='full' &&
        s.frame.rmsEvaluation===true &&
        s.cal?.rms?.method==='distribution-v1'
      ? {emgSource:'rms-normalized-experimental'}
      : {})
  };
}

export function publishSession(
  url,
  getSnapshot,
  {Socket=globalThis.WebSocket,interval=250}={}
){

  if(!url||
     !new RegExp('^wss?://[^/?#]+/?$').test(url)||
     !Socket){
    return ()=>{};
  }

  const endpoint=url.replace(/\/$/,'')+'/session';

  let closed=false;
  let socket=null;
  let retry=null;
  let deadline=null;

  function send(){

    if(closed||
       !socket||
       socket.readyState!==1||
       socket.bufferedAmount>4096){
      return;
    }

    try{
      const snapshot=getSnapshot();

      if(snapshot){
        socket.send(JSON.stringify(snapshot));
      }
    }catch{}
  }

  function start(){

    if(closed)return;

    try{
      socket=new Socket(endpoint);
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
        send();
      }
    };

    ws.onerror=()=>{
      try{ws.close();}catch{}
    };

    ws.onclose=()=>{
      clearTimeout(deadline);

      if(closed||ws!==socket)return;

      socket=null;
      retry=setTimeout(start,1600);
    };
  }

  const timer=setInterval(send,interval);

  start();

  return ()=>{
    closed=true;
    clearInterval(timer);
    clearTimeout(retry);
    clearTimeout(deadline);

    try{socket?.close();}catch{}

    socket=null;
  };
}
