# MyoQuest 1.1

QA inputs were the complete 12-page report, its English implementation notes, 43 iPad Air captures and two gameplay storyboards. The reference was MyoQuest 1.0 and its existing SDK 54 Snack storage adapter.

## Changes visible during play

- Robo Lift picks up a crate at the bottom, releases it onto the transfer line once the peak dwell completes and returns the gripper empty. The crate stays pending until the return and EMG evidence qualify the rep. Only then does it join the ship's load. A target ring marks the calibrated movement threshold.
- Frog Leap articulates the torso and hind and forelimbs around changing joint positions. Planted feet support the crouch. On a valid rep legs extend into a 550 ms flight, the next pad scrolls beneath the frog, and landing compresses the body and produces a ripple. The final destination is a flag on the shore.
- Landscape play uses a full-width world, large rep and phase cues, six progress marks, +100 feedback and a foldout signal panel. The phone layout places expanded telemetry below the scene.
- The live monitor uses aspect-correct incoming coordinates, angle arcs at the measured joints, the calibrated angular band, equal knee/hip values, a taller EMG trace with time context and threshold shading, and a text label for every signal state. The pose guide in preparation is separately labeled.
- Optional Cues enables short locally supplied native audio and supported haptics. Web uses synthesized notes. The final rep triggers a completion motif. Scoring remains independent of all feedback.
- Preparation has a three-step indicator, saved-position feedback, an end-to-end angle and threshold recap and collapsible sensitivity options. Results preserve the actor in frame, animate the finish, distinguish early endings and show measured session statistics. Archived rows include local date/time and score and support game filters.
- Idle valid data contributes only to session time. Pausing freezes telemetry and suspends sampling. End opens a confirmation sheet and cancel preserves the session. Invalid movement notices persist across the engine's rapid reset. Sim-only controls reproduce weak EMG and total signal loss.
- Safe-area-aware navigation reserves space for the iPad controls. The bridge address supports keyboard avoidance, scroll-to-field behavior, return-to-apply and distinct validation feedback. Header color follows connection state, and mixed modes label both channels.

## Files relative to the project root

- `App.js`
- `Play-MyoQuest.html`
- `README.md`
- `Snack/App.js`
- `Snack/MyoQuest11.js`
- `Snack/mq11_art_Fern.js`
- `Snack/mq11_art_Port.js`
- `Snack/mq11_art_World.js`
- `Snack/mq11_art_primitives.js`
- `Snack/mq11_core_catalog.js`
- `Snack/mq11_core_engine.js`
- `Snack/mq11_core_pose.js`
- `Snack/mq11_core_useSession.js`
- `Snack/mq11_data_bridge.js`
- `Snack/mq11_data_history.js`
- `Snack/mq11_data_protocol.js`
- `Snack/mq11_data_sessions.js`
- `Snack/mq11_data_useSignals.js`
- `Snack/mq11_finish.wav`
- `Snack/mq11_miss.wav`
- `Snack/mq11_rep.wav`
- `Snack/mq11_screens_Connect.js`
- `Snack/mq11_screens_Lobby.js`
- `Snack/mq11_screens_Preparation.js`
- `Snack/mq11_screens_Results.js`
- `Snack/mq11_screens_Session.js`
- `Snack/mq11_ui_Kit.js`
- `Snack/mq11_ui_Signals.js`
- `Snack/mq11_ui_feedback.js`
- `Snack/package.json`
- `app.json`
- `assets/finish.wav`
- `assets/miss.wav`
- `assets/rep.wav`
- `docs/DEPENDENCY-NOTICES.txt`
- `docs/RELEASE-1.1.md`
- `docs/SNACK-KO.md`
- `docs/VERIFICATION.md`
- `package-lock.json`
- `package.json`
- `scripts/snack.py`
- `src/art/Fern.js`
- `src/art/Port.js`
- `src/art/World.js`
- `src/art/primitives.js`
- `src/core/useSession.js`
- `src/data/useSignals.js`
- `src/screens/Connect.js`
- `src/screens/Lobby.js`
- `src/screens/Preparation.js`
- `src/screens/Results.js`
- `src/screens/Session.js`
- `src/ui/Kit.js`
- `src/ui/Signals.js`
- `src/ui/feedback.js`
- `tests/session.test.mjs`
