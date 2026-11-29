# MacBook bridge and sensor contract

The iPad owns calibration, game state and history. A Python process acquires camera landmarks and BLE envelopes. A small Node relay serves its newline-delimited frames over WebSocket using the project's existing Node runtime. The same landmark and EMG validation runs in every mode. The bridge emits no artificial observations.

## Bring up one channel at a time

1. Install the app dependencies with `npm ci`. From the project root, run the bridge without hardware. Both channels report unavailable. A connected socket alone never enables scoring.

   ```sh
   MYO_HOST=0.0.0.0 npm run bridge
   ```

2. Find your Mac's Wi-Fi IP in System Settings → Wi-Fi → Details → TCP/IP. In the app select **Connections → Live MediaPipe**, enter `ws://MAC_WIFI_IP:8765`, then **Apply address**. The relay defaults to loopback when MYO_HOST is omitted. Use an isolated or trusted local network for a LAN demo. Local frames are unencrypted and the relay has no accounts or pairing gate. Keep the port off the public Internet. If the app cannot reach the bridge, check the bind address, Mac firewall, iPad Local Network permission and Wi-Fi client isolation. An HTTPS-hosted web preview can block plain ws connections. Use the native app for LAN testing.

3. Prepare a Python environment on the Mac. Python 3.11 or 3.12 is a practical starting point. Download **Pose Landmarker Lite** from Google's model list and save the .task file as `bridge/pose_landmarker_lite.task`.

   ```sh
   python3 -m venv .venv
   source .venv/bin/activate
   python -m pip install -r bridge/requirements.txt
   MYO_PYTHON="$VIRTUAL_ENV/bin/python" MYO_HOST=0.0.0.0 npm run bridge -- --model bridge/pose_landmarker_lite.task --side left
   ```

   Stop the previous bridge before restarting. Allow camera access for the process on macOS. Place the MacBook side-on with the exercise joints visible. Choose the anatomical side closest to the camera using `--side left` or `--side right`. Change `--camera 0` if the device index differs. The app displays the selected side and joint angles through the rendered landmarks. The camera image stays on the Mac. The iPad simulates only EMG in this mode.

   [Google Pose Landmarker guide and model downloads](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) · [Python guide](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/python)

4. For live EMG, the reference firmware targets **Arduino Nano 33 BLE**, ArduinoBLE, A0, a 12-bit ADC and a compatible conditioned analog **envelope** input. In Arduino IDE, select the board and install the board support plus ArduinoBLE. Flash the sketch in hardware/MyoQuestEnvelope with all electrodes detached. Confirm the sensor supply, common reference, output voltage limits and pinout from the actual board and sensor manuals before wiring. Nano 33 BLE inputs use 3.3 V logic. A different board, proprietary sensor, raw differential electrodes or digital EMG module needs its own adapter. Never connect bare electrodes to an Arduino analog pin.

   **Power and placement.** Use the sensor manufacturer's approved wearable configuration and electrode placement guide for the target muscle. For this battery-only BLE demonstration, disconnect USB, chargers and other wired instruments before attaching electrodes. Remove the electrodes and detach the sensor before charging or programming. First validate bench readings off-body. For Robo Lift select the biceps site; reposition to the quadriceps site before Frog Leap, then recalibrate. Neither the firmware nor the app can certify isolation, electrode contact or anatomical placement. A plausible floating analog input may evade amplitude checks.

   [Arduino Nano 33 BLE specifications](https://docs.arduino.cc/hardware/nano-33-ble/) · [MyoWare sensor guides](https://myoware.com/support/) · [SparkFun wearable power and charging precautions](https://mm.digikey.com/Volume0/opasdata/d220001/medias/docus/2996/MyoWare_2.0_Getting_Started_Web.pdf)

5. Allow Bluetooth access on macOS. Start the BLE-only bridge and choose **Live EMG**. The iPad supplies synthetic pose coordinates. Use the screen controls for the simulated movement while supplying the corresponding muscle signal. Supply the participant's relaxed and comfortably activated signal during the two captures.

   ```sh
   MYO_PYTHON="$VIRTUAL_ENV/bin/python" MYO_HOST=0.0.0.0 npm run bridge -- --ble
   ```

6. Enable both channels and choose **Fully integrated**. With multiple peripherals, add `--ble-id MACOS_PERIPHERAL_UUID` to select one. Without it the bridge uses the first matching advertised service. Recalibrate after any position or sensor change.

   ```sh
   MYO_PYTHON="$VIRTUAL_ENV/bin/python" MYO_HOST=0.0.0.0 npm run bridge -- --ble --model bridge/pose_landmarker_lite.task --side left
   ```

## Transport v1

One UTF-8 JSON object per WebSocket text message, nominally 20 Hz. No subscription or upstream command is necessary. MYO_PORT overrides 8765. The following **illustrative fixture** documents the wire shape. Live producers set origin to acquisition. Simulation inputs are created locally; annotated recordings or generated fixtures must not be connected as physical sources.

```json
{"v":1,"origin":"acquisition","seq":42,"t":321234,"pose":{"aspect":1.7778,"points":{"ear":{"x":0.44,"y":0.17,"v":0.97},"shoulder":{"x":0.46,"y":0.27,"v":0.98},"elbow":{"x":0.47,"y":0.44,"v":0.95},"wrist":{"x":0.55,"y":0.38,"v":0.94},"hip":{"x":0.45,"y":0.55,"v":0.97},"knee":{"x":0.48,"y":0.73,"v":0.96},"ankle":{"x":0.47,"y":0.90,"v":0.96}}},"emg":{"status":"ok","value":0.37}}
```

- **seq / t** increase strictly within one connection. seq is a nonnegative integer. t is the Mac's monotonic time in milliseconds. The iPad uses its own monotonic clock for dwell and a relative-clock comparison for backlog. Keep buffering bounded and deliver fresh observations.
- **pose** is null if unavailable. aspect is source image width / height. x and y are normalized image coordinates; x increases right, y increases down. v is visibility in [0,1]. Named landmarks are selected from one anatomical side. Angles are computed after x is scaled by aspect. A required joint with visibility below 0.55, a joint outside the frame, or degenerate segment geometry prevents scoring.
- **emg** carries status ok plus a finite envelope value in [0,1], or status invalid or disconnected with no value. A sampled zero or full-scale ADC rail is invalid in the supplied adapter. A device with different clipping or contact diagnostics should map its flags here. Activity above or below the individually calibrated threshold is classified active or inactive in the app. The trace uses an exponential filter with a nominal 100 ms time constant. Select the envelope output on the module. A raw EMG stream requires appropriate front-end conditioning, sampling, rectification and envelope extraction before this boundary.
- **BLE** service 176f1000-e4e7-4c9a-b04d-eded841fa145, notify characteristic 176f1001-e4e7-4c9a-b04d-eded841fa145. Notifications carry two bytes, unsigned little-endian ADC units 0–4095, nominally 50 Hz.
- **Freshness** is independent per live channel. The Python producer expires observations after 300 ms. The client discards an unfinished repetition after a 350 ms scoring gap, marks a silent stream stale after about 500 ms, and retries closed sockets after 1.6 s. A reconnect requires a new starting posture before scoring. Camera setup errors go to the bridge terminal; correct the reported issue and restart the process.
- **Calibration** captures two windows of about 2.1 seconds each. The initial second allows settling. At least 12 fresh observations in each sampling window are required. Median angles and envelope estimate each reference. Overlapping EMG, unstable captures and insufficient angular separation trigger a retry. The 18° primary and 12° hip separation checks distinguish the two calibration poses. They are engineering defaults and have no clinical validation.
- **Scoring** requires 220 ms at the start (≤16% travel), movement past 22%, and 140 ms at ≥72% of the calibrated range. It accumulates ≥140 ms of above-threshold EMG during movement and requires 160 ms back at start. A full cycle must take at least 650 ms. For squats both knee and hip must meet the bend and return criteria. An accepted cycle scores once and re-arms at the start. There is no maximum time or incentive for extra depth.

To integrate another acquisition system, emit this contract over a LAN WebSocket and select its address. Game rendering, calibration and scoring require no changes.
