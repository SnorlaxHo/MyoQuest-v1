# MyoQuest v1

**Move. Measure. Improve.** 헬스케어 통합 내역과 최신 검증 결과는 [개발 인수인계](HANDOFF_UI_HEALTHCARE.md)에 있습니다.

iPad 가로 화면에서 측면 암컬로 항구의 로봇 팔을 움직이고, 스쿼트로 연못의 개구리를 이동시키는 운동 게임입니다. 시뮬레이션은 iPad에서 독립적으로 동작합니다. 실시간 모드에서는 MacBook이 카메라와 EMG 데이터를 처리합니다.

**Expo Snack SDK 54**에서는 [교체 파일과 적용 순서](docs/SNACK-KO.md)를 이용하세요. 독립 프로젝트는 기존 SDK 58 구성을 유지합니다.

## 바로 시연하기

압축을 푼 후 Mac에서 **Play-MyoQuest.html**을 브라우저로 엽니다. Expo 웹 빌드를 하나의 파일에 담았습니다. 로컬 파일의 저장 공간을 제한하는 브라우저에서는 아래의 웹 실행 방법을 이용하세요.

1. **Arcade**에서 **Robo Lift** 또는 **Frog Leap**을 고릅니다. 기본 모드는 **Simulation**입니다.
2. **Capture starting position**을 누르고 2초 정도 기다립니다. **Capture movement**로 두 번째 자세도 기록합니다. 모의 모드에서는 두 자세를 시뮬레이터가 만듭니다.
3. **Enter world**를 누릅니다. Robo Lift에서는 **Bend arm**을 누르고 화면에 **Extend arm**가 나타나면 **Extend arm**을 누릅니다. Frog Leap에서는 **Crouch frog**와 **Stand up**을 사용합니다.
4. 자세가 돌아오면 1회와 100점이 기록됩니다. 6회에 도달하면 결과가 열립니다. **Pause**로 쉬거나 **End session → End & save**로 부분 기록을 저장할 수 있습니다.
5. **History**에서 세션 시간과 동작 구간 시간, 게임, 반복 수, 데이터 출처를 다시 볼 수 있습니다. 세션 시간은 유효 신호가 들어온 플레이 시간을 합산합니다. 동작 시간은 그중 moving 및 return 단계에 머문 시간이며 자세를 유지한 시간도 포함됩니다.

## iPad에서 실행하기

Mac에 Node.js 24.3 이상인 24.x 버전과 npm을 설치합니다. 아래 명령은 package.json이 있는 폴더에서 실행합니다.

```sh
npm ci
npx expo start --go --lan
```

Mac과 iPad를 같은 Wi-Fi에 연결하고 Expo SDK 58을 지원하는 Expo Go에서 QR 코드를 엽니다. iPad 카메라 앱으로 QR 코드를 스캔해도 됩니다. 로컬 네트워크 접근을 허용하고 iPad를 가로로 돌립니다. 학교 게스트 Wi-Fi가 기기 간 통신을 차단하면 기기 간 통신이 허용되는 네트워크를 사용하세요. 시뮬레이션에는 MacBook의 센서 브리지가 필요하지 않습니다.

Expo Go의 SDK가 호환되지 않거나 기기에서 앱 고유의 가로 고정 및 로컬 네트워크 설정을 검증하려면 아래 명령으로 Xcode가 설치된 Mac에서 직접 빌드합니다. 기기 연결 및 서명 팀 설정이 필요합니다.

```sh
npx expo run:ios --device
```

Mac에서 같은 React Native UI를 웹으로 실행하려면 `npm run web`을 사용합니다. 네이티브 빌드 설정, Python 및 BLE 주변 장치가 포함되어 있어 전체 프로젝트의 기본 실행 경로는 로컬 Expo입니다. Expo Snack은 MacBook 측 획득 프로세스를 실행할 수 없습니다.

[Expo 실행 안내](https://docs.expo.dev/get-started/start-developing/) · [iOS 기기 환경 설정](https://docs.expo.dev/get-started/set-up-your-environment/?device=physical&platform=ios)

## 입력 모드

| 모드 | 자세 | 근활성 | 동작 제어 |
| --- | --- | --- | --- |
| Simulation | 생성 좌표 | 생성 포락선 | 화면 버튼 |
| Live MediaPipe | Mac 카메라 | 관절 움직임에 연동한 생성 포락선 | 실제 운동 |
| Live EMG | 생성 좌표 | 브리지 EMG 입력 경로 | 화면 버튼과 입력 신호 |
| Fully integrated | Mac 카메라 | 브리지 EMG 입력 경로 | 카메라 동작과 입력 신호 |

각 세션은 선택한 운동과 현재 전극 위치에서 새로 보정합니다. 모드 선택은 Connections에서, WebSocket 주소 적용은 Apply address로 진행합니다. 화면과 저장 기록에 적용된 모드가 표시됩니다. 자세 패널은 관절 좌표를 렌더링하며 양 모드 모두 실시간 카메라 영상은 전송하지 않습니다.

## 게임 판정

- 충분히 안정된 시작 자세에서 움직임을 시작합니다. 현재 관절각을 보정한 시작 및 굴곡 각도 사이의 이동 비율로 변환합니다.
- Robo Lift는 팔꿈치, Frog Leap은 무릎과 엉덩관절을 사용합니다. 스쿼트는 두 관절이 모두 굽혀지고 모두 시작 범위로 돌아와야 합니다. 실제 점프 동작은 필요하지 않습니다.
- EMG는 포락선을 평활화한 뒤 각자의 휴식값과 동작값 차이의 25%, 35%, 50% 중 선택한 비율에서 활성 여부를 판정합니다. 표시되는 진폭은 상대 센서 단위입니다. 이 값으로 근력이나 운동 품질을 평가하지 않습니다.
- 점수는 한 번의 유효한 왕복 동작마다 100점입니다. 추가 깊이, 속도, 수축 강도에 대한 보너스는 없습니다. 시뮬레이션·혼합 기록에도 출처가 남습니다.
- 근활성 증거 부족, 부분 반복, 관절 신뢰도 저하 및 연결 손실은 진행 중인 반복을 무효화합니다. 기존 점수는 보존됩니다.

## 구성

| 위치 | 담당 |
| --- | --- |
| App.js, src/screens | 내비게이션, 월드 선택, 준비, 게임, 결과, 기록, 연결 |
| src/art | 실시간 관절형 로봇 팔, 움직이는 개구리, 항구와 연못의 벡터 원화 |
| src/ui | 공통 조작 요소, 실제 입력 좌표로 그리는 골격, 각도 및 EMG 트레이스 |
| src/core | 관절 기하, 개인 보정, 상태 전이, 세션 수명 주기 |
| src/data | 모의·실제 입력 조합, 스트림 검증, 네트워크 재연결, 로컬 기록 |
| bridge, hardware | Python 카메라·BLE 획득기, WebSocket 릴레이, Arduino 예제 |
| tests | 판정, React 세션, 장애 처리, 수집기 테스트 |

최근 120개 세션의 요약을 기기에 보관합니다. 원본 영상·전체 근전도·프레임별 좌표는 기록하지 않습니다. 마지막 장치 설정을 자동 연결하지 않도록 앱을 새로 시작할 때는 Simulation으로 열립니다.

**실제 장비 연결 및 메시지 형식**은 [INTEGRATION.md](docs/INTEGRATION.md)에 있습니다. **실행한 검증과 남은 실기기 점검**은 [최신 인수인계](HANDOFF_UI_HEALTHCARE.md)에 있습니다.
