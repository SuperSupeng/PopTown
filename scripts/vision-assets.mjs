// Optional upstream camera dependencies. Keep third-party executables and
// models out of both the Git tree and the distributable runtime archive.
const vision = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32/'
const models = 'https://storage.googleapis.com/mediapipe-models/'
export const cameraAssets = [
  [
    'vision_bundle.mjs',
    vision + 'vision_bundle.mjs',
    'de83c48ff329717a27aeb528d5ef5f47f077c628a5302dc483aca5b513e7464b',
  ],
  [
    'vision_wasm_internal.js',
    vision + 'wasm/vision_wasm_internal.js',
    '6f6b86509cf9e163ea1cfec7edc8cf53732699c04781e4c21c557c1ba402310e',
  ],
  [
    'vision_wasm_internal.wasm',
    vision + 'wasm/vision_wasm_internal.wasm',
    'cb3ec20026a9aecc2a81a93c25630ceb5389297ddb7a5f0bd61dd09cde606b9b',
  ],
  [
    'hand_landmarker.task',
    models + 'hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
    'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1',
  ],
  [
    'pose_landmarker_lite.task',
    models + 'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a',
  ],
]
export function cameraAsset(file) {
  return cameraAssets.some(([name]) => file === 'cup/hands/vendor/' + name)
}
