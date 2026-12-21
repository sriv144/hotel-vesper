# Hotel Vesper

[Take the tour](https://sriv144.github.io/hotel-vesper/) · [Explore the hotel](https://sriv144.github.io/hotel-vesper/#hotel) · [Go to the rooftop pool](https://sriv144.github.io/hotel-vesper/#water)

A fictional Manhattan hotel, told through a continuous scroll from a digital billboard to a private balcony. This interactive portfolio project combines 1080p footage, a live WebGL pool and aquarium sequence, and a simulated booking flow.

[![The rooftop infinity pool overlooking Midtown](public/frames/2819.jpg)](https://sriv144.github.io/hotel-vesper/)

## Explore

- Scroll, swipe or use arrow keys to move between views. Reverse direction during a shot to go back.
- Tap the scene or press Space to play the film or settle on a view. F toggles fullscreen where supported. H hides or restores the interface.
- Choose **Check rates** to compare stays. Bookings and cancellations are simulated in your browser. No payment or personal information is collected.

## How it works

The tour uses native video decoding, adaptive H.264 and AV1 clips, full-resolution stills at motion stops, and a Three.js scene for the water and koi. It supports reduced motion and a rendered fallback. Only the media needed for your path and device is requested.

## Run locally

With Python 3 installed, run these commands at the repository root.

```sh
python -c "from pathlib import Path; Path('public/media/cinema.mp4').write_bytes(b''.join(p.read_bytes() for p in sorted(Path('movie').glob('cinema.*'))))"
python -m http.server 8000 --bind 127.0.0.1 --directory public
```

Open [localhost](http://127.0.0.1:8000/). GitHub Actions assembles the film, checks the checksum and publishes the static site from `public/` to GitHub Pages. The included Three.js distribution is covered by [its MIT license](public/THREE-LICENSE.txt).

