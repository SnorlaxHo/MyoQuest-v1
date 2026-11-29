# MyoQuest v1을 Expo Snack SDK 54에 적용하기

압축을 풀면 `MyoQuestv1/Snack/`에 파일 38개가 있습니다. JS 모듈 34개, WAV 효과음 3개, 의존성 목록 1개입니다. 기존 프로젝트와 이름이 겹치는 두 파일은 편집기에 직접 붙여 넣습니다. Snack의 Import는 같은 이름의 파일에 숫자를 붙이므로 이 순서를 따르세요.

1. [기존 MyoQuestdraft](https://snack.expo.dev/@patino2015/myoquestdraft)를 소유 계정으로 열거나 [새 SDK 54 Snack](https://snack.expo.dev/?sdkVersion=54.0.0&platform=web)을 엽니다. 하단 Expo 선택 값이 **v54.0.0**인지 확인합니다.
2. 편집기에서 기존 **package.json**을 열어 내용 전체를 `Snack/package.json` 내용으로 교체합니다. 의존성이 준비될 때까지 기다립니다.
3. 새 Snack에서는 왼쪽 **Project → ⋮ → Import files → browse**에서 `Snack/` 폴더의 **MyoQuest11.js**와 **mq11_ 로 시작하는 모든 파일**을 함께 선택합니다. WAV 세 개도 포함합니다. **Import 36 items**를 누릅니다. 폴더 자체, 루트 프로젝트의 App.js, root package.json, node_modules는 가져오지 않습니다.
   기존 Snack을 업데이트할 때는 같은 이름의 JS 파일을 열어 내용을 교체하고, 새 이름만 Import합니다. WAV는 동일한 이름이 이미 있으면 그대로 둡니다.

4. 편집기의 기존 **App.js**를 열고 내용 전체를 아래 한 줄로 교체합니다. 새 App.js를 Import하면 기존 파일이 계속 실행됩니다.

   ```js
   export { default } from './MyoQuest11';
   ```

5. **Web**에서 게임을 골라 **Pose guide → Start pose / Movement / Ready**가 보이는지 확인합니다. 이전에 의존성 오류가 떠 있었다면 **My Device → Web**으로 미리보기를 다시 시작합니다.
6. **iOS → Select device → iPad Air → Launch Snack**을 누르고 기기가 준비되면 **Rotate device clockwise**로 가로 화면을 확인합니다. 실기기에서는 해당 SDK와 호환되는 Expo Go가 필요합니다. 마지막으로 소유 계정에서 **Save**를 누릅니다.

1.0에서 보관한 모듈은 새 진입점에서 참조하지 않습니다. 같은 1.1 파일을 다시 업데이트할 때에는 변경한 파일의 편집기 내용을 교체하세요. 같은 이름으로 재가져오면 숫자가 붙습니다. Snack의 기존 저장 키를 유지하므로 같은 저장 영역에 있는 1.0 기록을 다시 열 수 있습니다. 새 Snack, 독립 앱, 웹 미리보기, 클라우드 기기는 서로 다른 저장 영역을 사용할 수 있습니다.

## 시연 순서

두 자세를 차례로 캡처한 뒤 **Enter world**를 누릅니다. Robo Lift는 **Bend arm**을 누르고 월드 하단 안내가 **Extend arm**으로 바뀌면 같은 위치의 버튼을 다시 누릅니다. Frog Leap은 **Crouch frog**를 누르고 **Stand tall**을 확인한 뒤 **Stand up**을 누릅니다. 각 월드의 여섯 번째 왕복 후 600점이 표시됩니다. 운동 중 화면 오른쪽 위의 각도 버튼을 누르면 골격과 EMG가 펼쳐집니다.

**Simulator → Weak EMG**에서 완전한 왕복을 하면 근활성 조건을 충족하지 못해 점수가 오르지 않습니다. **Drop signal**은 자세와 EMG를 모두 중단합니다. **Normal**로 복원하고 중립 자세에서 새로 시작합니다. **Cues on**은 지원하는 환경의 소리와 햅틱을 켭니다.

MacBook 브리지는 개별 프로세스로 실행합니다. 실제 카메라와 BLE 연결 방법은 같은 압축 파일의 `docs/INTEGRATION.md`를 참고하세요. 웹 미리보기에서 브라우저가 HTTPS 페이지의 로컬 ws:// 연결을 차단할 수 있습니다. 실제 LAN 장비 점검은 동일 Wi-Fi의 iPad 앱을 사용하세요.

## 소스 변경 후 재생성

독립 프로젝트 루트에서 `python3 scripts/snack.py`를 실행합니다. 소스 모듈과 원화를 SDK 54 편집기에 맞게 복사하고 경로를 바꾸며 WAV와 의존성을 함께 준비합니다. 두 버전은 같은 운동 판정, 애니메이션, UI 코드를 사용합니다. 저장 어댑터는 Snack의 기존 AsyncStorage 키를 사용하도록 교체됩니다.
