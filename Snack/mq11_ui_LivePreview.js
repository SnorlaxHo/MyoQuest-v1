import React, {useEffect, useState} from 'react';
import {View, Image} from 'react-native';
import {Svg, Line, Circle} from 'react-native-svg';
import {Txt, Kicker, row} from './mq11_ui_Kit';

export default function LivePreview({url, game, size=240, style, onStatus}) {
  const [frame, setFrame] = useState(null);

  useEffect(() => {
    setFrame(null);

    if (!url ||
        !new RegExp('^wss?://[^/?#]+/?$').test(url)) {
      return;
    }

    let closed = false;
    let socket;
    let retry;
    let received = 0;

    function connect() {
      if (closed) return;

      try {
        const base = url.endsWith('/')
          ? url.slice(0, -1)
          : url;

        socket = new WebSocket(base + '/preview');
      } catch {
        return;
      }

      const ws = socket;

      ws.onmessage = event => {
        if (closed || ws !== socket ||
            typeof event.data !== 'string' ||
            event.data.length > 66000) {
          return;
        }

        try {
          const data = JSON.parse(event.data);

          if (data.kind !== 'preview' ||
              typeof data.jpeg !== 'string' ||
              !data.jpeg.length ||
              data.jpeg.length > 64000 ||
              !/^[A-Za-z0-9+/=]+$/.test(data.jpeg) ||
              !Number.isInteger(data.width) ||
              !Number.isInteger(data.height) ||
              data.width < 1 || data.width > 360 ||
              data.height < 1 || data.height > 480 ||
              data.width * 4 !== data.height * 3) {
            return;
          }

          received = Date.now();

          setFrame({
            uri: 'data:image/jpeg;base64,' + data.jpeg,
            width: data.width,
            height: data.height,
            points: data.points || {}
          });
        } catch {}
      };

      ws.onerror = () => ws.close();

      ws.onclose = () => {
        if (closed || ws !== socket) return;
        received = 0;
        setFrame(null);
        retry = setTimeout(connect, 1600);
      };
    }

    connect();

    const timer = setInterval(() => {
      if (Date.now() - received > 1000) {
        setFrame(null);
      }
    }, 250);

    return () => {
      closed = true;
      clearInterval(timer);
      clearTimeout(retry);
      socket?.close();
    };
  }, [url]);

  const required = game === 'robo'
    ? ['shoulder', 'elbow', 'wrist']
    : game === 'frog'
      ? ['shoulder', 'hip', 'knee', 'ankle']
      : ['shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle'];

  const points = frame?.points || {};

  const visible = required.filter(k => {
    const p = points[k];
    return p &&
      Number.isFinite(p.x) &&
      Number.isFinite(p.y) &&
      Number.isFinite(p.v) &&
      p.x >= 0 && p.x <= 1 &&
      p.y >= 0 && p.y <= 1 &&
      p.v >= .55;
  });

  const tracking = visible.length === required.length;

  const color = game === 'robo'
    ? '#F3AB70'
    : '#DDE994';

  const status = !frame
    ? 'Awaiting preview'
    : tracking
      ? 'Landmarks visible'
      : 'Adjust your position';

  const cameraStatus = !frame
    ? 'Awaiting preview'
    : tracking
      ? 'Tracking'
      : 'Video live';

  useEffect(()=>{
    onStatus?.(cameraStatus);
  },[cameraStatus,onStatus]);

  const edges = game === 'all'
    ? [
        ['shoulder','elbow'],
        ['elbow','wrist'],
        ['shoulder','hip'],
        ['hip','knee'],
        ['knee','ankle']
      ]
    : required.slice(1).map((b,i)=>[required[i],b]);

  return <View testID="live-camera-panel" style={[{
    backgroundColor: '#233D35',
    borderRadius: 12,
    padding: 10,
    gap: 8
  },style]}>

    <View style={{
      ...row,
      justifyContent: 'space-between',
      flexWrap: 'wrap'
    }}>
      <Kicker color="#DBE9C8">Live camera</Kicker>
      <Txt size={13}
        color={tracking ? '#DDE994' : '#DBE9C8'}>
        {status}
      </Txt>
    </View>

    <View style={{
      width: '100%',
      maxWidth: size,
      aspectRatio: 3 / 4,
      transform: onStatus ? [{scaleX: -1}] : [],
      alignSelf: 'center',
      backgroundColor: '#182B25',
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: 8,
      overflow: 'hidden'
    }}>

      {frame ? <>
        <Image
          source={{uri: frame.uri}}
          resizeMode="contain"
          accessibilityLabel="Live camera preview"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%'
          }}
        />

        <Svg
          pointerEvents="none"
          width="100%"
          height="100%"
          viewBox={`0 0 ${frame.width} ${frame.height}`}
          preserveAspectRatio="xMidYMid meet"
          style={{
            position: 'absolute',
            top: 0,
            left: 0
          }}
        >

          {edges.map(([a,b]) => {

            if (!visible.includes(a) ||
                !visible.includes(b)) return null;

            return <Line
              key={a + b}
              x1={points[a].x * frame.width}
              y1={points[a].y * frame.height}
              x2={points[b].x * frame.width}
              y2={points[b].y * frame.height}
              stroke={color}
              strokeWidth={3.5}
              strokeLinecap="round"
            />;
          })}

          {visible.map(k => <Circle
            key={k}
            cx={points[k].x * frame.width}
            cy={points[k].y * frame.height}
            r={5}
            fill={color}
            stroke="#233D35"
            strokeWidth={1.5}
          />)}

        </Svg>
      </> : <Txt color="#DBE9C8">
        Waiting for camera preview
      </Txt>}

    </View>

    <Txt size={13} color="#DBE9C8">
      {game === 'robo'
        ? 'Keep your shoulder, elbow and wrist visible.'
        : game === 'frog'
            ? 'Keep your shoulder, hip, knee and ankle visible.'
            : 'Keep the side-view landmarks visible.'}
    </Txt>

  </View>;
}
