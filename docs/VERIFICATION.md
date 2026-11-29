> 이 문서는 이전 버전의 검증 기록입니다. 이번 소프트웨어 통합 검증은 [HANDOFF_UI_HEALTHCARE.md](../HANDOFF_UI_HEALTHCARE.md)에 있습니다.

# MyoQuest 1.1 verification · 23 November 2026

## Executed

| Environment | Observed outcome |
| --- | --- |
| Expo Snack SDK 54, Web | Used the visible buttons to calibrate and play both worlds. Robo Lift finished at 6/6, 600 points. Frog Leap finished at 6/6, 600 points after a weak-EMG attempt was rejected at 1/6, 100 points. The final result contained one missed attempt. |
| Snack Web interactions | Expanded the signal panel, paused, opened the End session sheet, cancelled, resumed and continued scoring. The paused trace retained its last reading and displayed Paused. Observed changing simulated elbow, knee and hip angles and EMG status. Used History's Frog Leap filter, reopened the dated result, and selected mixed MediaPipe mode without an address. The header showed Pose Live · EMG Sim · Set bridge address. |
| Expo Snack SDK 54, native iOS in Appetize | Ran the final release in Expo Go on a cloud iPad Air 4th generation. Frog Leap in portrait completed six squat cycles for 6/6 and 600 points. Robo Lift in landscape completed six curl cycles for 6/6 and 600 points with Cues enabled. Observed the empty gripper and a pending fifth crate at 4/6, 400 points. Final Robo result showed six crates, 114° mean elbow travel, 58 s session time and 30 s movement time. |
| Native iPad usability | Tapped History below the visible multitasking handle and saw the correct tab, timestamp, six reps and 600 points. Switched to Live MediaPipe with no address and saw a non-green mixed-source indicator. Focused the WebSocket field and visually verified that both the field and Apply address stayed above the iPad software keyboard in landscape. |
| Responsive layout | Visually inspected the narrow embedded Web preview and a separate 1180 × 820 Web viewport. Observed the full-width game world, large score, action cue, controls, uncropped results illustration and locally formatted dates. In an 844 × 390 landscape Web viewport, confirmed an early exit and saw Session ended, 0/6 and 0 points. |
| Clean Snack import | Imported 25 modules/assets in a fresh SDK 54 editor. Replaced its existing manifest and App.js and restarted Web preview. Observed the two-world lobby. The editor reported zero errors and six warnings. Existing Snack ownership and guest publication were checked. Expo required login to save. |
| Local automated suites | All 17 JavaScript tests and all 4 Python tests passed. The original 15 JS tests remain. Two added tests run each real React session hook and simulator through partial movement, weak EMG, simulated loss, recovery, pause, six successful reps and one final result. |
| Failure feedback | Both hook scenarios remained at zero after an incomplete repetition and after fully bending/returning with weak EMG. The failure notice still existed at the last tick before 1500 ms, after the engine rearmed. A later tick cleared it. Production retention is 1650 ms. |
| Time and summaries | Motion-phase time was positive and lower than session time with idle periods. Each new regression scenario counted exactly three invalid attempts and reported a mean primary-joint excursion. |
| Sensor integration | Mixed and integrated modes received explicit synthetic protocol fixtures through an in-memory WebSocket. Tests covered stale streams, lost frames, recovery, malformed/replayed packets, EMG clipping, BLE decoding and side projection. The acquisition subprocess emitted disconnected frames with physical devices absent. |
| Compatibility | The 1.0 engine, calibration math, angle math, v1 wire decoder, WebSocket reconnect logic and standalone history adapters were byte-compared to the original ZIP. Snack retains the original AsyncStorage key. Older results omit the newly added metrics. |
| Build | Clean npm ci from the published lockfile installed 498 packages from cache. Standalone SDK 58 Metro exported web JS, iOS Hermes bytecode and three WAV assets. |
| Additional checks | Rendered the world art and lobby with React, rasterized the actual SVG and checked distinct extended/flexed skeleton geometry. Concurrent storage writes retained both unique IDs and suppressed the duplicate. |

Session time counts valid sampling intervals during play, including neutral waiting. Movement time counts the moving and return phases, including holds within those phases. Both omit pause and unavailable-stream intervals. Mean excursion uses the calibrated starting angle and the minimum primary-joint angle of each successful repetition. No range or speed bonus is awarded.

## Reproduce locally

```sh
npm ci
npm test
python3 -m unittest discover -s tests -p 'test_*.py' -v
npx expo export --platform ios --output-dir dist/ios
npx expo export --platform web --output-dir dist/web
python3 scripts/snack.py
```

## Pending physical verification

Physical iPad and iPhone installation, native keyboard behavior across device configurations, touch ergonomics, distance readability, animation frame rate, audio audibility, haptic availability, VoiceOver and history after process termination need device acceptance. Real camera tracking, electrode placement, Arduino flashing, BLE acquisition and LAN dropout/latency need the intended equipment. No participant or clinical validation was performed. The existing public Snack was not updated. All replacement files and exact import instructions are included.
