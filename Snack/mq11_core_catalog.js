export const GAMES = {
  robo: {
    name: 'Robo Lift',
    place: 'Port Sol',
    exercise: 'Biceps curl',
    muscle: 'Biceps',
    joint: 'Elbow',
    item: 'cargo',
    verb: 'Lift cargo',
    color: '#F3AB70',
    dark: '#934321',
    brief: 'Bend your elbow to lift the freight. Extend to send it down the line.',
    rest: 'Relax your arm at your side.',
    work: 'Hold a comfortable curl.',
    prompt: 'Curl your arm',
    done: 'Cargo delivered'
  },
  frog: {
    name: 'Frog Leap',
    place: 'Fernwater',
    exercise: 'Bodyweight squat',
    muscle: 'Quadriceps',
    joint: 'Knee',
    item: 'pads',
    verb: 'Crouch',
    color: '#ABCC9D',
    dark: '#305E48',
    brief: 'Bend your knees and hips to crouch. Stand to leap to the next lily pad. Keep your feet on the floor.',
    rest: 'Stand comfortably upright.',
    work: 'Hold a comfortable partial squat.',
    prompt: 'Crouch comfortably',
    done: 'Lily pad reached'
  }
};
export const MODES = {
  sim: {
    name: 'Simulation',
    pose: 'sim',
    emg: 'sim'
  },
  pose: {
    name: 'Live MediaPipe',
    pose: 'live',
    emg: 'sim'
  },
  emg: {
    name: 'Live EMG',
    pose: 'sim',
    emg: 'live'
  },
  full: {
    name: 'Fully integrated',
    pose: 'live',
    emg: 'live'
  }
};
export const GOAL = 6;
export const clamp = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
export const sourceLabel = s => s === 'live' ? 'Bridge input' : 'Simulated';
