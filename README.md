# MyoQuest v1

**Move. Measure. Improve.**

AI 기반 마커리스 자세 추정과 표면 근전도(sEMG)
신호 융합을 지향하는 게임형 디지털 헬스케어 플랫폼.

## 1. Project Overview

MyoQuest v1은 운동 게임을 피드백 수단으로 활용하여
관절 움직임, 개인별 운동 범위 및 근활성도 관련
신호를 정량적으로 분석하는 연구용 프로토타입입니다.

- Robo Lift: Biceps curl / 상완이두근
- Frog Leap: Bodyweight squat / 대퇴사두근
- iPad Landscape 사용자 인터페이스
- MacBook 실시간 자세 추정 및 Control Center
- ESP32-C3 기반 무선 RMS 데이터 수집

## 2. System Architecture

    Camera -> MediaPipe -> Python Acquisition
                                  |
    sEMG -> ESP32-C3 -> BLE ------+
                                  |
                         WebSocket Relay
                           /          \
                  MacBook Monitor    iPad App

## 3. Technology Stack

| Component | Technology |
| --- | --- |
| Frontend | React Native, Expo |
| Pose estimation | MediaPipe Pose Landmarker |
| Image processing | OpenCV |
| Signal acquisition | Python, ESP32-C3 |
| Wireless communication | BLE, WebSocket |
| Signal processing | Moving RMS, Relative normalization |
| Testing | Node.js Test Runner, Python unittest |

## 4. Quick Start

### Requirements

- Node.js 24.x
- Python virtual environment
- MediaPipe Pose Landmarker Lite model
- MacBook camera
- iPad and MacBook on the same local network

### Install

    npm ci
    python3 -m venv .venv
    source .venv/bin/activate
    pip install -r bridge/requirements.txt

Place the official MediaPipe Pose Landmarker Lite model at:

    bridge/pose_landmarker_lite.task

The model is not included in this repository.

### Terminal 1: Acquisition and WebSocket Bridge

    source .venv/bin/activate

    MYO_HOST=0.0.0.0 \
    MYO_PYTHON="$PWD/.venv/bin/python" \
    node bridge/relay.mjs \
      --ble-rms \
      --model bridge/pose_landmarker_lite.task \
      --camera 0 \
      --side left \
      --preview

Camera index may differ between computers.

### Terminal 2: Expo Web

    npm run web -- --host lan

### Access

- MacBook: http://localhost:8081
- Control Center: http://localhost:8081/?view=control
- iPad: http://MACBOOK_IP:8081
- WebSocket: ws://MACBOOK_IP:8765

Replace MACBOOK_IP with the actual local IP address.

## 5. Operating Modes

| Mode | Pose | EMG |
| --- | --- | --- |
| Simulation | Simulated | Simulated |
| Live MediaPipe | Camera | Simulated |
| Live EMG | Simulated | Bridge input interface |
| Fully integrated | Camera | Bridge input interface |

Live MediaPipe is the verified camera-based demonstration mode.

Physical RMS bench measurements are displayed independently.
Bench-mode observations are excluded from scoring.
An experimental RMS evaluation pathway is implemented and tested with synthetic input.

## 6. Signal Processing

- ADC sampling target: 1,000 Hz
- Moving RMS window: 100 samples / 100 ms
- BLE notification target: 50 Hz
- Independent pose and EMG timestamps
- Duplicate and stale observation rejection
- Relative RMS normalization
- Personalized joint range calibration
- Exercise phase analysis

RMS is expressed in ADC counts.

The current diagnostic normalization uses a measured
off-body baseline and a synthetic reference of baseline
plus 100 ADC counts.

It is not a physiological contraction reference or %MVC.

## 7. Exercise Evaluation

The scoring engine evaluates calibrated movement range,
movement duration, return to the starting position and
available activation evidence.

- 100 points per valid repetition
- 6 repetitions per complete session
- 600 points per complete session
- Partial and interrupted movement rejection
- Exercise phase metrics
- Local session history and CSV/PDF reporting

Scores are game feedback, not clinical assessments.

## 8. Verification

Recorded development verification: 2026-12-03.

| Test | Result |
| --- | --- |
| JavaScript automated tests | 129/129 PASS |
| Python automated tests | 18/18 PASS |
| Total automated tests | 147/147 PASS |
| Live MediaPipe gameplay | Verified on iPad |
| Wireless RMS acquisition | Verified off-body |
| RMS normalization | Verified |
| Synthetic multimodal fusion | Verified |
| iPad wireless RMS visualization | Verified |
| Physiological EMG calibration | Not verified |
| Physical EMG-based scoring | Not verified |

Off-body RMS diagnostic results:

- Baseline observations: 40
- Normalized observations: 100
- Baseline RMS: 4.4 ADC counts
- Observed RMS range: 4.1-4.8 ADC counts
- Synthetic reference: 104.4 ADC counts

These observations do not establish electrical safety,
clinical effectiveness or physiological accuracy.

### Run JavaScript tests

    npm test

## 9. Repository Structure

    MyoQuestv1/
    ├── src/
    │   ├── core/
    │   ├── data/
    │   ├── screens/
    │   ├── ui/
    │   └── art/
    ├── bridge/
    ├── hardware/
    ├── assets/
    ├── tests/
    ├── docs/
    └── App.js

Current wireless RMS firmware:

    hardware/MyoQuestRMS/MyoQuestRMS.ino

Other firmware directories contain earlier experiments
and diagnostic implementations.

Snack and Play-MyoQuest.html are retained historical
demo artifacts and are not the primary current release.

## 10. Limitations

This is an educational research prototype, not a
validated medical device or digital therapeutic product.

Human-connected electrical safety, physiological
sEMG measurement validity and physical multimodal
scoring require further verification.

The current wireless hardware demonstration is off-body.

## 11. References

- MediaPipe: https://ai.google.dev/edge/mediapipe
- Expo: https://docs.expo.dev/
- React Native: https://reactnative.dev/
- OpenCV: https://docs.opencv.org/
- ESP-IDF: https://docs.espressif.com/
- Bleak: https://bleak.readthedocs.io/

Earlier development documentation is retained in docs/
and HANDOFF_UI_HEALTHCARE.md. Where descriptions differ,
this README represents the current verification status.

## 12. Experimental RMS Evaluation and Diagnostics

Updated: 2026-12-03.

### Implemented features

- Experimental RMS evaluation input pathway
- Measured-reference RMS calibration algorithm
- Sensor-session identity validation
- Pose and RMS multimodal scoring
- 60-second gameplay time limit
- Detailed RMS calibration rejection diagnostics
- Mirrored camera preview and landmark overlay
- Local RMS CSV recording and JSON summary

### Calibration diagnostics

The application reports:

- Rest and work RMS medians
- Rest and work P90-P10 spreads
- Observed and required RMS separation
- Calibration sample counts

The separation criterion is an experimental engineering
parameter, not a clinically validated threshold.

### RMS recording tool

Offline analysis self-test:

    node scripts/rms-record.mjs --self-test

Diagnostic recording with a running local bridge:

    node scripts/rms-record.mjs

Controls:

- A: Mark test interval A
- B: Mark test interval B
- Q: Finish recording and generate summary

Output directory:

    ~/Desktop/MyoQuest-RMS-Logs/

The recorder saves timestamped RMS observations, ADC
metadata and calibration statistics in CSV and JSON.

Recorded RMS observations are not raw 1,000 Hz EMG
waveforms. Manual interval labels are not synchronized
automatically with application calibration.

### Latest verification

- JavaScript automated tests: 129/129 PASS
- Python automated tests: 18/18 PASS
- Total automated tests: 147/147 PASS
- Additional RMS analysis checks: 6/6 PASS
- Additional RMS robustness checks: 8/8 PASS

The experimental evaluation pathway has passed
synthetic-input integration tests.

Physical RMS streaming has been demonstrated.
Physiological calibration remains unresolved because
the measured reference separation was insufficient
under the current calibration criterion.

Human-connected electrical safety, physiological
measurement validity and physical EMG-based scoring
remain unverified.

The gameplay time limit is not an electrical
safety control.
