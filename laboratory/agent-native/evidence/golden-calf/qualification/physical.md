# Physical timing observations

Milliseconds. Each row is a single Local image save. The stage timestamps come from the extension, and the last two columns come from the Python driver. Dash means unavailable.

| Run | Wall | Attempt | Queue | Acquisition | Source ready to dispatch | Dispatch to terminal | Input to terminal | Gesture return to receipt | Receipt to proof |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| baseline | 9254 | 4422 | 13 | 267 | 9 | 105 | 406 | – | – |
| legacy1 | 7013 | 3010 | 3 | 294 | 5 | 57 | 363 | 351.76 | – |
| legacy2 | 6963 | 3323 | 13 | 244 | 5 | 72 | 338 | 354.52 | – |
| original-rc | 12158 | 6587 | 21 | 296 | 40 | 450 | 815 | 987.26 | 66.09 |
| research-rc | 12419 | 7296 | 22 | 148 | 18 | 329 | 522 | 711.82 | 21.33 |
| repeat1 | 14794 | 8748 | 41 | 261 | 42 | 477 | 828 | 989.3 | 42.15 |
| repeat2 | 17568 | 10077 | 82 | 143 | 77 | 440 | 762 | 1025.41 | 39.72 |
| fixed-rc | 20868 | 12962 | 261 | 393 | 137 | 1159 | 1967 | 2941.92 | 242.1 |
| delivered-rc | 15114 | 7664 | 38 | 191 | 32 | 398 | 663 | 905.25 | 37.34 |
| unloaded1 | 7579 | 3477 | 36 | 130 | 42 | 201 | 418 | 598.33 | 25.54 |
| unloaded2 | 7206 | 3606 | 33 | 99 | 30 | 112 | 275 | 276.85 | 19.68 |

All delivered the same 35,704 bytes. The sequential first candidate on Go’s Gopher article and the partially covered fixture point to the same image. Baseline used the five-hotfix checkout. Legacy1 and legacy2 used intermediate Python. Original-rc used the published legacy pair. Research-rc and repeat1/2 used the pre-quota-fix research build. Fixed-rc used the final extension under heavy benchmark and test contention. Delivered-rc used the freshly fetched final kit.

Wall includes setup, navigation and close. Source-ready to dispatch includes journal and output preparation. These intervals overlap other event durations. The input marker occurs inside Mini after the native action. The gesture-return timestamp is the driver marker after dispatch. No network-only, menu-only or baseline Python proof stopwatch was available. Do not infer a throughput improvement from these runs.
