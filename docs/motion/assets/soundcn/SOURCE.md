# click-soft

Installed via shadcn @soundcn/click-soft in a local tools directory outside the repository.
Only the audio asset is copied into the film project.

Author: Kenney. License: CC0 (registry asset metadata).
Source: https://soundcn.xyz/r/click-soft.json
Registry: https://github.com/kapishdima/soundcn

## V8: card slides

We installed `card-slide-1`, `card-slide-4` and `card-slide-8` with the shadcn CLI into the same external tools directory. We retain the original MP3 payloads and mono 48kHz decoded samples here for reproducibility.

All three modules identify Kenney as author and CC0 as license. Registry sources:
- https://soundcn.xyz/r/card-slide-1.json
- https://soundcn.xyz/r/card-slide-4.json
- https://soundcn.xyz/r/card-slide-8.json

Film processing: filtered low rumble and high-frequency edge, short fades, resampling to action duration, and alignment of the strongest 10ms energy window with the visual cue. Short/soft variation for cards; longer variation for camera sweeps.
