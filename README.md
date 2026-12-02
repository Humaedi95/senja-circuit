# Senja Circuit — Balap Danau

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![make.fun rank](https://make.fun/badge/best-racing-game-20261202-2000/Humaedi95/senja-circuit/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![make.fun reward](https://make.fun/badge/best-racing-game-20261202-2000/Humaedi95/senja-circuit/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

Game balap top-down orisinal untuk bounty make.fun **best-racing-game-20261202-2000**
("Make the best racing game"). Tiga lap mengelilingi Danau Senja saat senja, melawan
tiga rival AI, di trek berbentuk ginjal yang langsung dikenali dari satu screenshot.

## Cara main

Buka `game/index.html` lewat static server apa pun (mis. `python3 -m http.server`
dari dalam `game/`), lalu main di desktop Chrome. Tanpa network, tanpa build step.

- **Panah / WASD** — gas, rem, belok
- **R** — ulang balapan · **M** — suara · **P** — jeda · **Klik / Enter** — mulai

## Yang ada di dalam game

- Trek tertutup "Danau Senja": loop ginjal dengan danau di tengah, jembatan kayu,
  garis finis kotak-kotak, dan curb merah-putih.
- 4 mobil dengan siluet dan warna berbeda: kamu (merah) + 3 rival AI (Rani, Dimas, Sinta)
  yang masing-masing punya kecepatan dan gaya balap sendiri.
- Lap counter (LAP 1/3), speedometer km/h, posisi balapan (1st–4th), waktu lap dan
  lap terbaik, countdown 3-2-1-GO dengan lampu start, dan minimap trek.
- Drift dengan jejak ban, percikan api saat menyenggol tepi jalan, dan suara mesin
  + selip yang disintesis lewat WebAudio (tanpa file audio).
- Layar menu dan layar hasil dengan klasemen akhir; lap hanya sah kalau semua
  checkpoint seperempat trek dilewati berurutan, jadi memotong jalur tidak bisa
  mencuri lap.

## Struktur kode

| File | Tugas |
| --- | --- |
| `game/src/track.js` | Geometri trek: spline Catmull-Rom, progress lap, danau, scenery |
| `game/src/car.js` | Fisika mobil + pengemudi AI |
| `game/src/race.js` | State machine balapan: countdown, lap, waktu, klasemen |
| `game/src/render.js` | Semua gambar: trek, mobil, HUD, minimap, menu, hasil |
| `game/src/input.js` | Keyboard + mouse |
| `game/src/audio.js` | Suara mesin dan selip via WebAudio |
| `game/src/main.js` | Game loop dan pengikat semuanya |
| `main.ts` | Program hand-in: menyalin `game/` + `screenshots/` ke `/output` dan menulis `dossier.json` |

## Lisensi

MIT © 2026 A HUMAEDI — lihat `LICENSE`.
