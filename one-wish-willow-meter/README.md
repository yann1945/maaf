# One Wish Willow Meter

An interactive, animated fan experience inspired by the **"One Wish Willow"** prop from the movie **Obsession**.

> *Spark the middle and break in half. You only get ONE WISH.*

## The experience

1. **Buka kotaknya** — a retro 1950s-style "One Wish Willow" box opens with a lid-flip animation.
2. **Buat permintaan** — the willow branch awakens; type your single wish (or stay silent and let fate decide).
3. **Potek rantingnya** — press & hold the willow until it snaps with a `CRACK!`, sparks and all.
4. **Meter takdir** — an animated gauge needle reveals how lucky (or cursed) you are, with a themed omen.

## Features

- Fully **responsive** (mobile → desktop) and **touch-friendly** (pointer events, press-and-hold to snap).
- **Animations** throughout: floating box, lid flip, willow idle sway, tension bend, spark burst, needle wind-up, count-up.
- **Procedural sound** via the Web Audio API — no audio files needed. Toggle with the ♪ button.
- Retro **Obsession** aesthetic: oxblood red + aged cream, film grain, vignette, drifting dust.
- Respects `prefers-reduced-motion` and keyboard-accessible.
- **Zero dependencies, zero build step** — pure HTML/CSS/JS.

## Run locally

Just open `index.html`, or serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Files

- `index.html` — markup for the four scenes.
- `styles.css` — retro theme, layout, and all animations.
- `script.js` — scene flow, break mechanic, luck engine, Web Audio SFX.
- `assets/willow.svg` — the twisted willow branch graphic.
