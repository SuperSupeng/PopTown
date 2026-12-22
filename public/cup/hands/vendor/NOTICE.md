# MediaPipe Hand Landmarker and Pose Landmarker

This directory holds notices for the optional MediaPipe runtime. Run `pnpm assets:vision` before building to install the pinned Google / MediaPipe files with SHA-256 verification. The source and Node archives omit the files themselves.

- The JavaScript bundle and SIMD WASM pair come from [@mediapipe/tasks-vision 0.10.32](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.32), distributed under Apache 2.0. See the [upstream license file](https://github.com/google-ai-edge/mediapipe/blob/v0.10.32/LICENSE) and the [local copy](./LICENSE).
- The [FP16 model bundle, version 1](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) is from Google's [MediaPipe Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker). See the [maintainer's model license clarification](https://github.com/google-ai-edge/mediapipe-samples/issues/407) for the Apache 2.0 model terms.
- The [Pose Landmarker Lite FP16 bundle, version 1](https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task) is from Google's [MediaPipe Pose Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker). The same Apache 2.0 terms apply. Only the optional exercise camera loads this model.

The files load from this origin only when a player selects camera controls. Browsers without supported WASM SIMD or camera access can use pointer controls.
