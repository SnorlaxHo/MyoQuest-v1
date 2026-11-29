# MyoQuest v1 · 헬스케어 기능 인수인계

**Move. Measure. Improve.** · 2026-11-29

기준은 첨부본과 일치하는 491,196바이트 Git 아카이브 `MyoQuest_v1_628f238.zip`이다. ZIP 무결성과 커밋 주석 `628f238e7f1750f7d79042eff2b12de74945e327`을 확인하고 별도 폴더에서 작업했다. 사용자의 Desktop Git 저장소와 브리지 하드웨어에는 변경을 적용하지 않았다.

## 처음 실행하기

압축을 풀면 `MyoQuestv1/`이 실행 프로젝트이고, 같은 위치의 `MyoQuest-healthcare.patch`가 기존 Git 브랜치용 변경분이다. `Verification/`에는 테스트 출력, 모의 입력으로 생성한 CSV·PDF, React Native Web 컴포넌트의 정적 HTML 렌더가 있다.

- **Mac에서 빠르게 보기** — `MyoQuestv1/Play-MyoQuest.html`을 브라우저에서 연다. 기본값은 시뮬레이션이다. 파일 URL의 저장소나 다운로드가 제한되는 브라우저에서는 아래의 Expo 웹 실행을 사용한다.
- **iPad에서 실행하기** — 독립 프로젝트는 기존 Expo SDK 58, React 19.3, React Native 0.88.1 및 lockfile을 사용한다. SDK 58 호환 Expo Go와 Mac을 같은 LAN에 연결한다. Node 24.22.1로 검증했다.

```sh
cd MyoQuestv1
npm ci
npx expo start --go --lan --clear
```

웹은 같은 폴더에서 `npm run web`으로 시작한다. 브리지 없이 두 게임의 시뮬레이션을 진행할 수 있다. 실제 카메라 경로를 확인할 때에는 로컬의 기존 Python 가상환경을 활성화하고, ZIP에서 제외된 기존 모델을 `bridge/pose_landmarker_lite.task`에 둔다.

```sh
MYO_PYTHON="$VIRTUAL_ENV/bin/python" MYO_HOST=0.0.0.0 npm run bridge -- --model bridge/pose_landmarker_lite.task --camera 1 --side left
```

카메라 인덱스 1과 left는 사용자의 이전 설정이다. Connections에서 실행 시점의 Mac LAN 주소와 릴레이 포트를 입력한다. Uno 직렬 진단과 BLE 경로는 기준 소스에 포함돼 있다. 실측 EMG 및 인체 연결 검증은 별도 단계다. 제조사가 승인한 전체 시스템의 안전 조건이 확인되기 전까지 전극을 사람에게 연결하지 않는다. Uno의 sim/bench 패킷은 기존처럼 게임의 실측 EMG 입력에서 제외한다.

## 시연 동선

1. **Arcade → Robo Lift 또는 Frog Leap**에서 시작 자세와 편안한 동작을 차례로 보정한다. **Enter world** 후 버튼으로 굽힘과 복귀를 조작한다.
2. 월드의 **관절각 ＋**를 누르면 골격, 현재 각도, EMG 상태, 두 시간 그래프, 보정 임계값과 추정 단계가 열린다. iPad 가로에서는 월드 옆, 좁은 화면에서는 조작 버튼 아래에 배치한다.
3. 6회 완료 또는 **End session → End & save** 후 **Inside your repetitions**에서 반복 번호를 선택한다. **Session**으로 돌아가면 전체 반복을 비교할 수 있다. **Export CSV / Export PDF**는 현재 세션을 내보낸다.
4. **History**에서 같은 기록을 다시 열 수 있다. 저장에 실패하면 앱을 닫기 전에 **Retry save**를 누른다. 마지막 120개 세션이 기기에 유지된다.
5. **Progress**에서 운동과 입력 모드를 고른다. 최근 저장한 기록의 운동·모드가 처음 선택된다. 주간 참여와 목표는 선택한 조합에만 적용된다. 목표의 단위는 주당 세션 수이며 개인이 1–14 범위에서 설정한다. 처음에는 목표가 비어 있다. 주간 시작은 현지 월요일 00시다. 중도 종료해 저장한 세션도 참여 1건에 포함된다.

## 측정값 읽기

| 항목 | 집계 방식과 범위 |
| --- | --- |
| 게임 점수 | 기존 엔진이 유효 판정한 반복당 100점, 최대 6회·600점. 실패 횟수는 원래 집계값을 사용한다. |
| 실시간 그래프 | 최근 3.5초, 채널당 최대 96개 항목. 양쪽 채널은 독립적으로 새로 들어왔을 때만 추가한다. 공통 화면 시간은 앱의 단조시계에서 추정 sample age를 뺀 값이다. 소스 시각 역행·150ms 초과 간격·유효하지 않은 값은 선을 끊는다. 네트워크 전송 시간은 측정하지 않는다. |
| 단계 | 보정된 진행도의 변화를 기존 단계 분류기에 입력한다. 팔꿈치 굽힘·유지·폄, 스쿼트 하강·유지·상승의 추정값이다. |
| 반복 ROM | 엔진의 반복 구간 내부에서 수집한 2D 관절각 최대−최소. Frog는 무릎과 고관절을 분리한다. 기존 결과의 Avg. travel은 보정 시작 자세를 기준으로 한 별도 지표다. |
| 시간과 변동 | Session time은 유효 신호가 들어온 플레이 시간, movement time은 그중 동작 상태에서 누적한 시간이다. 새 rep time은 엔진이 저장한 각 반복 분석 구간 길이다. 평균에는 값이 있는 반복만 포함하고 변동은 최대−최소다. |
| 관측률 | 유효한 분모가 있는 반복에 대해 합산 관측시간 ÷ 합산 반복시간. 정확도나 건강점수를 의미하지 않는다. |
| 단계별 EMG | 상대 envelope(a.u.)의 관측시간 가중평균. 활성 추정 시간은 분석 가능한 양 끝 샘플이 모두 임계값 이상인 구간의 합이다. 게임 엔진의 보수적인 판정용 활성 시간과 별도로 계산된다. |
| 출처 | Pose와 EMG를 각각 표시한다. 새 기록은 플레이 중 유효한 입력 쌍에서 확인한 브리지 채널을 inputEvidence에 남긴다. 예전 기록은 모드 설정까지만 표시한다. 브리지 패킷 수신만으로 물리적 EMG를 검증할 수 없다. pose 모드의 EMG는 관절 움직임에서 생성된다. |
| 누락값 | 이력이 없거나 metrics 일부가 손상되었거나 버전이 다르면 계산 가능한 항목만 표시한다. 화면과 PDF는 N/A, CSV는 빈 필드다. 측정된 0은 그대로 남긴다. |

원본 프레임을 새로 저장하지 않는다. host 시간축의 구간 교집합은 공통 호스트 시간이 있는 경우에만 계산한다. Legacy와 모의·혼합 타이밍은 추정 구간으로 집계된다. 관절 ROM의 개별 샘플 수용과 단계 지표의 양 채널 구간 수용 기준은 서로 다르다. 실패 반복별 세부 분석, 근력, %MVC, 피로도, 임상적 운동 정확도는 산출하지 않는다.

## 주요 변경 파일

| 파일 | 변경 |
| --- | --- |
| App.js, screens/Session, Preparation, Lobby, Results, ui/Kit, Signals | Progress 진입, 재시도 가능한 저장 실패 표시, 원래 결과 재생과 모드 복원, 운동 조작과 모니터 배치, 입력 출처 문구 |
| data/monitor, useSignals, ui/Timeline | 시간 기반 Pose/EMG 버퍼, 독립 축과 결측 처리, 추정 단계와 호스트 시각차 |
| core/useSession, review, screens/ReviewPanel | 입력 경로 관측 여부 저장, 반복 및 세션 집계, 반복 선택과 비교 |
| screens/Progress, data/sessions, history.native, history.web | 운동·모드별 주간 및 누적 기록, 최근 추세, 로컬 주간 목표, 손상 기록 처리 |
| data/report, export.native, export.web | UTF-8 BOM CSV와 표가 페이지 안에서 끝나는 영어 PDF, iOS 파일 공유와 웹 다운로드 |
| scripts/snack.py, Snack/, Play-MyoQuest.html | 최신 소스와 에셋으로 재생성한 SDK 54 편집본과 독립 실행 웹 파일 |
| tests/healthReview.test.mjs | 그래프 시간, 출처, 세션·주간 집계, 내보내기, 이전 기록, 저장 실패 및 재시도 회귀 테스트 |

표의 소스 경로는 `src/` 기준이다. 원화, 캐릭터 애니메이션, 임계값, 운동 상태 전이, 분석 엔진, Python 브리지, Arduino 펌웨어 및 기존 96개 테스트는 기준 ZIP과 동일하다. 독립 프로젝트에 추가한 npm 의존성은 없다. Snack의 iOS 파일 작성에는 SDK 54 계열의 expo-file-system을 명시했다.

## Expo Snack 업데이트

`Snack/`은 루트 프로젝트로부터 생성되며 자체 SDK 54용 package.json과 평면 경로를 사용한다. 정확한 순서는 `docs/SNACK-KO.md`에 있다. 새 Snack에서는 App.js와 package.json 내용을 교체하고 나머지 36개 파일을 가져온다. 기존 Snack에서는 같은 이름의 JS 내용을 교체하고 새 파일만 가져와 중복 파일명이 생기지 않도록 한다. 수정 후 `python3 scripts/snack.py`로 다시 생성할 수 있다. 기존 Snack 기록의 AsyncStorage 키를 유지했다. 이번 배포는 공개 Snack 게시본을 수정하지 않았다.

## 검증 결과

| 실행 환경 | 확인한 내용 | 결과 |
| --- | --- | --- |
| 수정 전 기준 ZIP | Node 24.22.1, Python 3.14.3, lockfile 설치 후 원래 전체 테스트 | JS 86 + Python 10 통과 |
| 최종 독립 소스 | 기존 테스트 전부와 신규 회귀 테스트 11개 | JS 97 + Python 10 = 107 통과, 실패 0 |
| 실제 React 세션 훅과 모의 시계 | 양 게임 보정, 부분 반복·약한 EMG·끊김, 일시정지·재개, 6회·600점, 반복별 결과. pose/emg/full은 메모리 WebSocket fixture로 검사 | 통과 |
| 생성된 Snack 소스 | 생성된 useSession 등 모듈에 같은 세션 테스트 9개 재실행. Node 경로 해석만 Snack용으로 맞춤 | 9개 통과. 107개와 중복되며 별도 집계 |
| Expo Metro | iOS용 Hermes 및 웹 production export, 단일 HTML 내장 스크립트 구문 검사 | 성공 |
| React Native Web | 실제 모니터·결과·Progress 컴포넌트에서 1180×820, 390×844 조건의 정적 마크업 생성, 필수 문구와 잘못된 숫자 검사 | 6개 렌더. 브라우저 픽셀 캡처와 터치 검사는 미실시 |
| 내보내기 | 모의 스쿼트 6회 CSV를 독립 파서로 읽음. PDF를 독립 파서로 열고 모든 페이지를 이미지로 렌더링하여 표 배치 확인 | CSV 6행·39열, PDF 3쪽 |

```sh
node --test tests/*.test.mjs
python -m unittest discover -s tests -p 'test_*.py' -v
npx expo export --platform ios --platform web
```

이번 실행에서는 Python 테스트에 사용자의 기존 가상환경을 사용했다. 새 가상환경에는 `python -m pip install -r bridge/requirements.txt`로 설치한다. 공개 Snack 플레이어, Expo Go 네이티브 런타임, 브라우저 전체 클릭 동선, iOS 공유 시트, 실제 기기의 회전·터치·음향·햅틱, 실카메라·실측 EMG는 이번 빌드에서 실기기 검증하지 않았다. 로컬 브라우저 실행 프로세스가 종료되어 위의 정적 렌더와 PDF 렌더로 확인했다. 웹 다운로드는 브라우저의 파일 저장 정책과 Snack 내장 프레임 제한을 받을 수 있다. iOS 공유가 제한되면 독립 앱에서 동일 기능을 확인한다. Android 파일 공유는 이 버전에서 제공하지 않는다.

## 기존 브랜치에 안전하게 적용하기

패치에는 전체 소스 변경 및 재생성한 Snack·웹 파일이 포함된다. 기존 브랜치에서 새 worktree를 만들면 진행 중인 원래 작업을 그대로 둔 채 검토할 수 있다. 아래 patch_path에 압축을 푼 패치의 절대 경로를 넣는다.

```sh
cd ~/Desktop/MyoQuestv1
git status --short --branch
git rev-parse feature/uno-emg-serial
# 대상 커밋이 628f238인지 확인한다.
git worktree add -b feature/ui-healthcare ../MyoQuestv1-health 628f238
cd ../MyoQuestv1-health
patch_path="/absolute/path/to/MyoQuest-healthcare.patch"
git apply --stat "$patch_path"
git apply --check "$patch_path"
git apply --index "$patch_path"
git diff --cached --stat
npm ci
node --test tests/*.test.mjs
python -m unittest discover -s tests -p 'test_*.py' -v
git commit -m "Add source-aware movement review, progress and session exports"
```

브랜치가 이미 더 진행됐다면 위처럼 기준 커밋의 별도 worktree에서 먼저 검토한다. 강제 적용이나 원격 push는 수행하지 않았다. 기존 사용자의 미추적 모델과 가상환경은 새 worktree에 자동 복제되지 않는다.

## iPad 최종 인수 점검

- 두 게임을 각각 끝내고 6/6, 600점과 6개 반복 상세를 확인한다. Frog는 무릎·고관절과 하강·유지·상승을, Robo는 팔꿈치와 굽힘·유지·폄을 확인한다.
- 신호창을 열고 시뮬레이터에서 Weak EMG와 Drop signal을 번갈아 적용한다. 실패 시 점수, 두 축의 공백, 상태 문구, 복구 후 중복 카운트를 확인한다.
- 중도 종료와 취소, 일시정지, 재실행, History 재열기를 확인한다. 가장 작은 사용 기기에서 점수·조작 버튼·모니터 스크롤과 크게 설정한 글씨도 점검한다.
- Progress에서 두 운동과 네 모드를 전환하고 목표를 변경한다. 앱 재시작 후 목표와 기존 기록을 다시 확인한다.
- 결과에서 CSV와 PDF를 각각 ‘파일에 저장’한 뒤 iPad 파일 앱으로 열어 점수·출처·비어 있는 지표·페이지 경계를 확인한다. 취소 후 두 번째 공유도 확인한다.
- 실제 카메라 점검은 pose 모드에서 먼저 진행한다. 보정·반복·결과에 Pose 입력과 모의 EMG가 각각 표시되는지 본다. 실제 sEMG 통합과 독립 하드웨어 검증은 STEP 11, 최종 실기기 인수와 원격 게시 여부는 STEP 12에 해당한다.
