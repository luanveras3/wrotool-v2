# AstroRoute promo video

Records the Instagram Reels demo of AstroRoute straight from the app in this repository. Run it again after you update the app, and the video shows the new version.

## Output

- `out/astroroute-reels.mp4`: 1080 × 1920 (9:16), 30 fps, H.264, no audio, about 85 seconds.
- `out/astroroute-reels-cover.jpg`: cover image, taken from the intro.
- `out/narration.md`: English narration for ElevenLabs, one line per scene, with the start and end time of each scene in this recording.
- `out/contact-sheet.jpg`: one frame every 3 seconds, for a quick check.

## Run it

You need Node.js and Microsoft Edge or Google Chrome. The first run also downloads the official WRO Junior 2026 mat PDF from the WRO Association website into `out/mat`.

```
cd tools/promo-video
npm install
npm run video
```

## What the video shows

1. Intro card.
2. Opening the official Junior 2026 mat.
3. Drawing a route on the mat.
4. Typing exact values in the route plan.
5. Notes for attachments (Open grabber, Close grabber, Lower the arm) and how they show on the mat.
6. Copy Python: the notes come out as comments in the Pybricks code.
7. Pybricks blocks: the downloaded file and the app's confirmation.
8. Outro card with the address and Instagram.

## Change the video

Everything is in `record.js`:

- `ROUTE`: the route points, as fractions of the mat's width and height.
- `EXACT`: the values typed in the route plan.
- `NOTES`: the notes and the point they belong to.
- `VOICE`: the narration line for each scene.
- The `wait(...)` calls set how long each scene lasts.

Captions, cursor, cards and the code panel are in `overlay.js`. The monitor and the camera zoom are in `stage.html`.

## How it works

`record.js` opens `stage.html` in a headless browser at 540 × 960 CSS pixels and 3× scale. The stage loads the app in a 1280 × 720 frame inside a drawn monitor. A camera transform zooms into each part of the app, and the cursor clicks and types in the real app. The browser's screencast captures every frame at 1620 × 2880. `assemble.js` turns those frames into a 30 fps video scaled down to 1080 × 1920, which keeps the text sharp.

For the video only, the map area takes the mat's exact shape, so the whole mat fills the screen with no grid around it. The app itself does not change.
