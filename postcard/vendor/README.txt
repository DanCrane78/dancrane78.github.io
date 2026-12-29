vision_bundle.mjs            @mediapipe/tasks-vision 1.4.0 (apache 2.0, see LICENSE-mediapipe.txt and NOTICE-mediapipe.txt).
                             one change, on 29 december 2026: the library posted a usage report to google every minute while it ran
                             (its version, the task and timings). flush() now throws the report away, and its address is taken out.
                             if the library is updated, make this change again: children/tests/kids.e2e.js reports checks for it.
vision_wasm_internal.js      from the same package (wasm/). unchanged.
vision_wasm_internal.wasm    from the same package (wasm/). unchanged.
face_landmarker.task         mediapipe face landmarker model, float16, version 1 (apache 2.0), from
                             https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
                             unchanged.
hand_landmarker.task         mediapipe hand landmarker model, float16, version 1 (apache 2.0), from
                             https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
                             unchanged. the hand theremin uses it.
postcard loads these only when someone turns faces on. everything runs in the browser; no face, frame or result leaves the device.
source: https://github.com/google-ai-edge/mediapipe
