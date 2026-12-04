# MyoQuest v1

**Move. Measure. Improve.**

AI 기반 마커리스 자세 추정과 표면 근전도(sEMG)
신호 융합을 활용한 게임형 디지털 헬스케어 플랫폼

## 1. Project Overview

MyoQuest v1 is an educational research prototype
that combines markerless pose estimation and
experimental surface EMG-derived RMS measurements
for real-time exercise assessment.

Exercise games serve as feedback and motivation
while the platform analyzes joint motion, personalized
range of motion, relative muscle activation,
repetition validity and exercise phases.

### Exercise applications

| Game | Exercise | Target muscle |
| --- | --- | --- |
| Robo Lift | Biceps curl | Biceps brachii |
| Frog Leap | Bodyweight squat | Quadriceps |

### Core features

- Real-time markerless pose estimation
- Personalized joint range calibration
- Wireless RMS signal acquisition
- Experimental measured-reference normalization
- Multimodal repetition evaluation
- Real-time exercise feedback
- Phase-specific movement and activation analysis
- Session history and progress tracking
- CSV and PDF report generation
- MacBook Control Center
- iPad landscape user interface

## 2. System Architecture

    MacBook Camera
          |
    MediaPipe Pose Landmarker
          |
    Python Acquisition <--- BLE <--- ESP32-C3 <--- sEMG
          |
    Node.js WebSocket Relay
          |
          +--- MacBook Control Center
          |
          +--- iPad MyoQuest Application
                     |
              Multimodal Evaluation
                     |
              Exercise Feedback
                     |
              Session History / PDF / CSV

## 3. Technology Stack

| Component | Technology |
| --- | --- |
| Frontend | React Native, Expo |
| Pose estimation | MediaPipe Pose Landmarker Lite |
| Image processing | OpenCV |
| Signal acquisition | Python, ESP32-C3 |
| Wireless transport | BLE |
| Application transport | WebSocket |
| Signal processing | Digital filtering, Moving RMS |
| Evaluation | Personalized ROM and relative RMS |
| Testing | Node.js Test Runner, Python unittest |

## 4. Hardware

Development configuration:

- MacBook Air M4
- iPad Air
- ESP32-C3
- Cheez sEMG-D V2.0.3 sensor
- Battery-powered wireless acquisition prototype

Current filtered RMS firmware:

    hardware/MyoQuestRMSFiltered/MyoQuestRMSFiltered.ino

Earlier firmware versions are available in Git history.

The acquisition hardware is experimental and has
not undergone medical electrical safety certification.

Use approved off-body test inputs unless the entire
human-connected configuration has been independently
assessed and authorized by qualified personnel.

## 5. Signal Processing

- ADC sampling target: 1,000 Hz
- Moving RMS window: 100 samples / 100 ms
- BLE notification target: 50 Hz
- Digital noise filtering
- Independent pose and RMS observation timestamps
- Duplicate and stale observation rejection
- Sensor-session identity validation
- Measured-reference RMS normalization

RMS amplitude is expressed in ADC counts.
Normalized activation is expressed in relative
arbitrary units between 0 and 1.

Normalized RMS is not muscle force, absolute
physiological activation or percentage MVC.

The transmitted RMS stream is not a continuous
raw 1,000 Hz EMG waveform.

## 6. Personalized Calibration

The experimental distribution-v1 algorithm evaluates:

- Rest and work RMS medians
- Rest P90-P10 spread
- Rest-based noise floor
- Work RMS 20th percentile
- Separation between calibration distributions
- Minimum valid observation count
- Joint-angle stability and movement range

RMS evaluation calibration timing per position:

- Preparation: 5 seconds
- Settling: 2 seconds
- Data collection: 3 seconds

Invalid or insufficient calibration is rejected.
The application does not substitute simulated
activation for missing experimental RMS input.

## 7. Exercise Evaluation

The multimodal engine evaluates joint movement,
personalized range of motion, exercise duration,
return to the starting position and available
relative activation evidence.

- 100 points per valid repetition
- 6 repetitions per complete session
- Maximum score: 600 points
- Incomplete and interrupted movement rejection
- Exercise phase classification
- Repetition-level and session-level analysis
- Experimental RMS gameplay limit: 60 seconds

Scores are exercise-game feedback and do not
constitute a clinical assessment.

The gameplay time limit is not an electrical
safety control.

## 8. Installation

### Requirements

- Node.js 24.x
- Python virtual environment
- MediaPipe Pose Landmarker Lite model
- Camera-enabled computer
- iPad and host computer on the same local network

### Clone the repository

    git clone https://github.com/SnorlaxHo/MyoQuest-v1.git
    cd MyoQuest-v1

Repository access permissions apply before public release.

### Install dependencies

    npm ci

    python3 -m venv .venv
    source .venv/bin/activate

    pip install -r bridge/requirements.txt

Obtain the official MediaPipe Pose Landmarker Lite
model and place it at:

    bridge/pose_landmarker_lite.task

The model and installed dependencies are not
included in this repository.

## 9. Quick Start

### Terminal 1: Experimental RMS evaluation bridge

    source .venv/bin/activate

    MYO_HOST=0.0.0.0 \
    MYO_PYTHON="$PWD/.venv/bin/python" \
    node bridge/relay.mjs \
      --ble-rms-eval \
      --model bridge/pose_landmarker_lite.task \
      --camera 0 \
      --side left \
      --preview

Camera index may vary between computers.

The --ble-rms option is a separate diagnostic mode.
Diagnostic bench observations cannot drive scoring.

### Terminal 2: Expo Web

    npm run web -- --host lan

### Access

- MacBook app: http://localhost:8081
- Control Center: http://localhost:8081/?view=control
- iPad app: http://MACBOOK_IP:8081
- WebSocket: ws://MACBOOK_IP:8765

Find the host IP on macOS:

    ipconfig getifaddr en0

Replace MACBOOK_IP with the actual local IP address.

Use a trusted local network.
Do not expose the development services publicly.

## 10. Operating Modes

| Mode | Pose | Activation input |
| --- | --- | --- |
| Simulation | Simulated | Simulated |
| Live MediaPipe | Camera | Simulated |
| Live EMG | Simulated | Bridge input |
| Fully integrated | Camera | Experimental RMS evaluation |

Simulation and diagnostic bench inputs are
distinguished from experimental measured-reference RMS.

## 11. Control Center

The local Control Center displays:

- Live camera preview
- Joint kinematics
- Experimental normalized muscle activation
- Individual activation threshold
- Wireless RMS in ADC counts
- Independent sensor observation rates
- Host sample offset
- Active session state
- Repetition count and game score

Normalized experimental activation requires
valid calibration and signal observations.

The host sample offset does not represent
measured end-to-end network latency.

## 12. Verification

Development verification date: 2026-12-03.

| Test | Result |
| --- | --- |
| JavaScript automated tests | 148/148 PASS |
| Python automated tests | 18/18 PASS |
| Total automated tests | 166/166 PASS |
| Live MediaPipe gameplay | Demonstrated |
| Wireless RMS acquisition | Demonstrated |
| Synthetic multimodal evaluation | Demonstrated |
| Experimental RMS calibration | Demonstrated |
| Robo Lift integrated gameplay | 6/6, 600 points |
| Frog Leap integrated gameplay | 6/6, 600 points |
| Control Center multimodal display | Demonstrated |
| PDF report generation | Demonstrated |

The gameplay results above describe observed
development demonstrations, not clinical validation.

Selected demonstration recordings and aggregate experimental
summaries are distributed through the GitHub Release.

Detailed session reports, reconstructed repetition-level
datasets and other submission materials are retained separately.

### Run automated tests

    npm test

    .venv/bin/python -m unittest discover \
      -s tests -p 'test_*.py' -v

### RMS diagnostic recorder

    node scripts/rms-record.mjs --self-test

With the local bridge running:

    node scripts/rms-record.mjs

Controls:

- A: Mark interval A
- B: Mark interval B
- Q: Finish and analyze

Output directory:

    ~/Desktop/MyoQuest-RMS-Logs/

The recorder provides timestamped RMS observations
and ADC metadata for diagnostic analysis.

Its manual labels and diagnostic calibration
criterion are separate from in-app calibration.

## 13. Repository Structure

    MyoQuestv1/
    ├── App.js
    ├── src/
    │   ├── core/
    │   ├── data/
    │   ├── screens/
    │   ├── ui/
    │   └── art/
    ├── bridge/
    ├── hardware/
    │   └── MyoQuestRMSFiltered/
    ├── assets/
    ├── tests/
    ├── scripts/
    ├── e2e/
    └── docs/

The current implementation uses App.js, src/,
bridge/ and the filtered RMS firmware.

The main branch contains the final implementation,
required dependencies, firmware and verification code.

Historical prototypes and development documentation
are preserved in the repository history before cleanup:

[Development snapshot (b36bc53)](https://github.com/SnorlaxHo/MyoQuest-v1/tree/b36bc53)

## 14. Limitations

- Educational research prototype.
- Not a certified medical device.
- No established clinical effectiveness.
- Human-connected electrical safety is not established.
- Physiological EMG accuracy requires reference validation.
- Motion artifacts and electrode contact may affect RMS.
- Camera-based angles are two-dimensional estimates.
- Relative activation is not percentage MVC.
- Missing or asynchronous observations may reduce coverage.
- Limited development trials do not establish generalizability.
- Camera preview reconnection may require reopening the app.

## 15. References

- MediaPipe: https://ai.google.dev/edge/mediapipe
- Expo: https://docs.expo.dev/
- React Native: https://reactnative.dev/
- OpenCV: https://docs.opencv.org/
- ESP-IDF: https://docs.espressif.com/
- Bleak: https://bleak.readthedocs.io/

Dependency notices are retained in
docs/DEPENDENCY-NOTICES.txt.
