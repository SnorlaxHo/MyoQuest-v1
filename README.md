<div align="center">

# MyoQuest v1

### Move. Measure. Improve.

**AI-Based Pose Estimation × Wireless Surface Electromyography**

AI 자세 추정 및 무선 표면 근전도 기반 스마트 운동 트래킹 플랫폼

<img src="docs/showcase/product-cover.jpg" width="100%" alt="MyoQuest v1 product cover">

![React Native](https://img.shields.io/badge/React_Native-20232A?style=flat-square&logo=react)
![Expo](https://img.shields.io/badge/Expo-000020?style=flat-square&logo=expo)
![MediaPipe](https://img.shields.io/badge/MediaPipe-00897B?style=flat-square)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![ESP32](https://img.shields.io/badge/ESP32--C3-E7352C?style=flat-square)
![BLE](https://img.shields.io/badge/Bluetooth_LE-0082FC?style=flat-square)
![Tests](https://img.shields.io/badge/Development_Tests-166%2F166_PASS-527B68?style=flat-square)

[Project Overview](#01--project-overview) ·
[Experimental Results](#06--experimental-results) ·
[Getting Started](#07--getting-started) ·
[Technical Guide](docs/TECHNICAL_GUIDE.md)

</div>

---

## 01 · Project Overview

**MyoQuest v1** is an educational research prototype that
combines AI-based markerless pose estimation with wireless
surface EMG-derived RMS measurements for real-time exercise
tracking and experimental multimodal evaluation.

Rather than using muscle activation alone to control a game,
MyoQuest integrates joint kinematics, personalized range of
motion, relative muscle activation and exercise-phase analysis.

Exercise games provide interactive feedback and motivation,
while the platform records quantitative exercise observations.

MyoQuest v1은 자세 추정과 무선 표면 근전도 신호를 융합하여
관절 움직임과 상대적 근활성도를 분석하고, 게임형 피드백과
운동 결과 리포트를 제공하는 연구용 프로토타입입니다.

| Development tests | Exercise applications | Operating modes |
| :---: | :---: | :---: |
| **166 / 166 PASS** | **2** | **4** |

## 02 · Product Film

The official MyoQuest v1 product film introduces the platform,
exercise applications, wireless sensing and user experience.

| Specification | Details |
| --- | --- |
| Duration | 82 seconds |
| Resolution | 1920 × 1080 |
| Video | H.264 |
| Audio | AAC |

**[Download Official Product Film](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_v1_Product_Film.mp4)** · [Download Product Cover](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_v1_Product_Cover.jpg)

*Download links become available after release publication,
subject to repository access permissions.*

## 03 · Exercise Applications

| | Robo Lift | Frog Leap |
| --- | --- | --- |
| Exercise | Biceps curl | Bodyweight squat |
| Target muscle | Biceps brachii | Quadriceps |
| Motion tracking | Elbow kinematics | Knee and hip kinematics |
| Feedback | Robotic arm game | Frog jumping game |
| Session target | 6 repetitions | 6 repetitions |
| Maximum score | 600 points | 600 points |

Both applications combine personalized movement calibration
with exercise feedback and session-level analysis.

| Robo Lift | Frog Leap |
| :---: | :---: |
| ![Robo Lift](docs/showcase/robo-lift-game.jpg) | ![Frog Leap](docs/showcase/frog-leap-game.jpg) |

*Actual application screenshots from an earlier development build.*

## 04 · System Architecture

```mermaid
flowchart TD
    A[MacBook Camera] --> B[MediaPipe Pose Landmarker]
    C[Surface EMG Sensor] --> D[ESP32-C3]
    D --> E[Filtered Moving RMS]
    E -->|BLE| F[Python Acquisition]
    B --> F
    F --> G[Node.js WebSocket Relay]
    G --> H[MacBook Control Center]
    G --> I[iPad MyoQuest Application]
    I --> J[Multimodal Evaluation]
    J --> K[Exercise Feedback]
    J --> L[Session History]
    L --> M[PDF and CSV Reports]
```

The platform separates pose-based motion tracking from
experimental RMS-based activation evidence.

## 05 · Core Technologies

| Component | Implementation |
| --- | --- |
| Frontend | React Native and Expo |
| Pose estimation | MediaPipe Pose Landmarker Lite |
| Image processing | OpenCV |
| Acquisition | Python and ESP32-C3 |
| Surface EMG | Cheez sEMG-D V2.0.3 |
| Wireless communication | Bluetooth Low Energy |
| Application communication | WebSocket |
| Signal processing | Digital filtering and moving RMS |
| Calibration | Personalized ROM and distribution-v1 RMS normalization |
| Reporting | Session history, PDF and CSV exports |
| Testing | Node.js Test Runner and Python unittest |

### Operating Modes

| Mode | Pose input | Activation input |
| --- | --- | --- |
| Simulation | Simulated | Simulated |
| Live MediaPipe | Camera | Simulated |
| Live EMG | Simulated | Bridge input |
| Fully integrated | Camera | Experimental RMS evaluation |

### Signal Acquisition

- ADC sampling target: 1,000 Hz
- Moving RMS window: 100 samples / 100 ms
- BLE notification target: 50 Hz
- Independent pose and RMS observation timestamps
- Duplicate and stale observation rejection
- Personalized measured-reference normalization

Normalized RMS represents relative activation in arbitrary units.
It is not muscle force, absolute physiological activation or percentage MVC.

### Hardware Implementation

| Front view | Back view |
| :---: | :---: |
| ![Hardware front](docs/showcase/hardware-front.jpg) | ![Hardware back](docs/showcase/hardware-back.jpg) |

Battery-powered wireless sEMG acquisition prototype.

### Real-Time Multimodal Monitoring

| Robo Lift | Frog Leap |
| :---: | :---: |
| ![Robo Control Center](docs/showcase/robo-lift-control-center.jpg) | ![Frog Control Center](docs/showcase/frog-leap-control-center.jpg) |

*Actual Control Center screenshots from the final development demonstrations.*

## 06 · Experimental Results

Development verification: December 3, 2026.

### Integrated Gameplay Demonstration

Experimental configuration: one participant (N=1),
one completed session per exercise, fully integrated mode.

| Metric | Robo Lift | Frog Leap |
| --- | ---: | ---: |
| Completed repetitions | 6 / 6 | 6 / 6 |
| Game score | 600 / 600 | 600 / 600 |
| Missed repetitions | 0 | 0 |
| Session duration | 27 s | 25 s |
| Exercise duration (app display) | 19 s | 16 s |
| Mean repetition duration | 3.23 s | 2.75 s |
| Mean elbow ROM | 96.9° | — |
| Mean knee ROM | — | 111.3° |
| Mean hip ROM | — | 96.2° |
| Paired observation coverage | 62.54% | 65.45% |
| Relative RMS threshold | 0.350 a.u. | 0.350 a.u. |
| Physical EMG verification | Unverified | Unverified |

Paired observation coverage is the ratio of valid paired
observation time to total repetition time.

The completed repetitions and scores describe observed
development demonstrations, not independently validated
recognition accuracy or clinical effectiveness.

### Phase-Specific Relative RMS Analysis

Time-weighted mean normalized RMS, expressed in arbitrary
units (a.u.), derived from recorded phase-level observations.

| Robo Lift phase | Mean relative RMS |
| --- | ---: |
| Flexion | 0.847 |
| Hold | 0.856 |
| Extension | 0.573 |
| Transition | 0.654 |
| Rest | 0.455 |

| Frog Leap phase | Mean relative RMS |
| --- | ---: |
| Descent | 0.555 |
| Hold | 0.898 |
| Ascent | 0.717 |
| Transition | 0.259 |
| Rest | 0.531 |

Relative RMS values are independently calibrated and should
not be interpreted as muscle force, percentage MVC or
directly comparable activation across different muscles.

Above-threshold observations during rest may reflect
residual contraction, motion artifacts or other signal
effects that were not independently distinguished.

### Experimental Data Provenance

- Source: final exported session reports and PDF tables.
- Repetition-level CSV datasets were reconstructed from PDF tables.
- Phase summaries were derived from recorded aggregate observations.
- Continuous raw EMG waveforms are not available in these exports.
- Earlier application recordings are distinguished from final
  experimental session evidence.
- External camera and Control Center recordings have not
  undergone frame-level synchronization.
- Personally identifiable measurement records are not included
  in the public repository.

### Software Verification

| Test suite | Result |
| --- | ---: |
| JavaScript | 148 / 148 PASS |
| Python | 18 / 18 PASS |
| **Total** | **166 / 166 PASS** |

The automated test suites were rerun on December 4, 2026,
with all 166 tests passing during final release verification.

### Experimental Evidence

The academic release package includes:

- Official product film and product cover
- Academic presentation
- Actual exercise recordings
- Control Center recordings
- iPad gameplay demonstrations
- Hardware photographs
- Aggregate session and exercise-phase summaries

Detailed session reports and reconstructed repetition-level
datasets are retained separately from the public release.

Reconstructed datasets are not original raw EMG recordings.

## 07 · Getting Started

### Simulation Mode

A physical EMG sensor is not required for Simulation Mode.

Install the JavaScript dependencies and start the web application:

```bash
git clone https://github.com/SnorlaxHo/MyoQuest-v1.git
cd MyoQuest-v1
npm ci
npm run web -- --host lan
```

Open the local URL displayed in the terminal and select Simulation Mode.

### Integrated Research Platform

For camera acquisition, BLE communication, model installation,
calibration, firmware and bridge configuration, see:

**[Complete Technical Guide](docs/TECHNICAL_GUIDE.md)**

Development demonstrations were performed with a MacBook and iPad.
Native Windows execution has not yet been independently verified.

Use the experimental hardware only within appropriately assessed
and authorized configurations.

## 08 · Academic Resources

| Resource | Availability |
| --- | --- |
| Source code | This repository |
| Technical guide | [Read documentation](docs/TECHNICAL_GUIDE.md) |
| ESP32-C3 firmware | [Hardware directory](hardware/) |
| Python / WebSocket bridge | [Bridge directory](bridge/) |
| Automated tests | [Tests directory](tests/) |
| Dependency notices | [Dependency notices](docs/DEPENDENCY-NOTICES.txt) |
| Official product film | [Download](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_v1_Product_Film.mp4) |
| Academic presentation | [Download](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_Final_Presentation.pptx) |
| Aggregate experimental summary | [Download](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_Experimental_Summary.zip) |
| Robo Lift experiment | [Download](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_robo_Experiment.mp4) |
| Frog Leap experiment | [Download](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_frog_Experiment.mp4) |
| Robo Lift Control Center | [Download](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_robo_Control_Center.mp4) |
| Frog Leap Control Center | [Download](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_frog_Control_Center.mp4) |
| Robo Lift iPad demonstration | [Download](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_robo_iPad_Demo.mp4) |
| Frog Leap iPad demonstration | [Download](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_frog_iPad_Demo.mp4) |
| Hardware front view | [Download](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_Hardware_Front.jpg) |
| Hardware back view | [Download](https://github.com/SnorlaxHo/MyoQuest-v1/releases/download/v1.0.0/MyoQuest_Hardware_Back.jpg) |
| Research report, academic poster and AI development record | Not included in this release |

*Release downloads require publication and appropriate repository access permissions.*

### Repository Structure

```text
MyoQuest-v1/
├── App.js
├── assets/
├── bridge/
├── docs/
├── e2e/
├── hardware/
├── scripts/
├── src/
└── tests/
```

The functional development snapshot is preserved at
[b36bc53](https://github.com/SnorlaxHo/MyoQuest-v1/tree/b36bc53).

## 09 · Research Limitations

- Educational research prototype, not a certified medical device.
- Clinical effectiveness has not been established.
- Human-connected electrical safety has not been established.
- Physiological EMG accuracy requires independent reference validation.
- Camera-based joint angles are two-dimensional estimates.
- Relative RMS is not percentage MVC or muscle force.
- Motion artifacts and electrode contact may affect observations.
- Limited development trials do not establish generalizability.
- Windows compatibility requires independent execution testing.

For detailed methodology, installation instructions and additional
limitations, refer to the
[Technical Guide](docs/TECHNICAL_GUIDE.md).

---

<div align="center">

**MyoQuest v1**

Move. Measure. Improve.

Educational Research Project · 2026

</div>
