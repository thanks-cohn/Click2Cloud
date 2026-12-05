# Synthetic playback assets

The picture is FFmpeg's built-in test pattern and the audio is a generated sine wave. All samples are about 2.4 seconds long. The M4V case serves the exact H.264 MP4 fixture with an M4V filename and the provider MIME type `video/x-m4v`. The browser must actually decode and play it.

```sh
ffmpeg -f lavfi -i testsrc2=size=320x240:rate=24 -t 2.4 -an -c:v libx264 -threads 1 -preset veryfast -crf 17 -pix_fmt yuv420p -movflags +faststart pattern.mp4
ffmpeg -f lavfi -i testsrc2=size=320x240:rate=24 -t 2.4 -an -c:v libvpx-vp9 -threads 1 -b:v 0 -crf 25 pattern.webm
ffmpeg -f lavfi -i sine=frequency=580:sample_rate=44100 -t 2.4 -c:a libmp3lame -b:a 96k tone.mp3
```

The pinned manifest records the exact committed bytes. Encoder versions can produce different SHA-256 values when regenerating samples.

The 0.3.32.6 candidate also uses generated 580 Hz audio to exercise WAV
PCM S16LE and M4A AAC LC. Generate from a clean output directory with FFmpeg.

```sh
ffmpeg -f lavfi -i 'sine=frequency=580:sample_rate=32000:duration=2.4' -c:a pcm_s16le tone.wav
ffmpeg -f lavfi -i 'sine=frequency=580:sample_rate=32000:duration=2.4' -c:a aac -b:a 96k -movflags +faststart tone.m4a
```
