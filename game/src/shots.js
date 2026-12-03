// Screenshot presets — deterministic race states for ?shot= URLs, so the
// screenshots in screenshots/ are real renders of the game's own code in
// a chosen moment: title, mid-race, mid-drift and the finish. Real players
// never see these URLs; they only ever start from the title screen.

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Place the field around the player at a chosen lap point, then hand the
// race to the normal loop so everything on screen is genuinely simulated.
export function applyShotPreset(game, shot, seed) {
  const rand = mulberry32(seed || 1);
  const track = game.track;
  if (shot === 'start') {
    game.toTitle();
    return;
  }
  if (shot === 'finish') {
    // A finished race: player 2nd, one rival ahead on time, the rest behind.
    // Times match the game's real pace (laps run about 16-17 seconds).
    game.startRace();
    game.mode = 'results';
    game.raceStartMs = performance.now() - 52000;
    const order = [game.cars[1], game.player, game.cars[2], game.cars[3], game.cars[4], game.cars[5]];
    game.player.lap = 3;
    game.player.finished = true;
    game.player.finishMs = game.raceStartMs + 52000;
    game.player.bestLapMs = 16300;
    game.player.lastLapMs = 16800;
    game.cars[1].finished = true;
    game.cars[1].finishMs = game.raceStartMs + 50500;
    game.cars[1].bestLapMs = 15800;
    game.playerPosition = 2;
    game.standings = order.map((car, i) => ({
      car,
      timeText: car.finished ? game.renderer.formatTime(car.finishMs - game.raceStartMs) : `+${(2.8 + i * 1.6).toFixed(1)}s`,
    }));
    return;
  }
  // Mid-race shots: lap 2, race clock already running, field close.
  // The race is held exactly as placed (photo mode) so the screenshot
  // shows this designed moment, rendered live by the game's own loop.
  game.startRace();
  game.mode = 'racing';
  game.freezeRace = true;
  game.raceStartMs = performance.now() - 21400;
  game.player.lapStartTime = game.raceStartMs + 16800;
  game.player.lap = 2;
  game.player.checkpoint = 1;
  game.player.bestLapMs = 16300;
  // The cover sits just past the checkered start line; the drift shot sits
  // in the east hairpin. Checkpoints match the lap point shown.
  const base = shot === 'drift' ? 0.30 : 0.03;
  game.player.checkpoint = base >= 0.25 ? 1 : 0;
  game.cars.forEach((car, i) => {
    // Two rivals ahead of the player, three behind: the player runs 3rd.
    // Placement is in race distance, so a rival just behind the start line
    // is still on lap 1 (progress wraps to the end of the lap) and counts
    // behind the player instead of a lap ahead.
    const ahead = i === 1 || i === 3;
    const rawProgress = base + (i === 0 ? 0 : (ahead ? 1 : -1) * 0.011 * i) + rand() * 0.004;
    const lateral = i === 0 ? 0 : (i % 2 === 0 ? 1 : -1) * (28 + rand() * 22);
    let lap = 2;
    let p = rawProgress;
    if (p < 0) {
      p += 1;
      lap = 1;
    } else if (p >= 1) {
      p -= 1;
      lap = 3;
    }
    car.placeAtProgress(p, 430 + rand() * 130, lateral);
    car.lap = lap;
    car.checkpoint = lap === 1 ? 3 : lap === 3 ? 0 : base >= 0.25 ? 1 : 0;
    car.lapStartTime = game.raceStartMs + 16800;
  });
  game.player.speed = 540;
  if (shot === 'drift') {
    // Freeze the drift mid-corner: handbrake on, skid marks already laid.
    game.player.drifting = true;
    game.player.skidAmount = 1;
    game.player.speed = 470;
    for (let k = 0; k < 26; k++) {
      const p = track.pointAt(base - 0.004 - k * 0.0006);
      game.renderer.addSkid(p.x, p.y, p.angle + 0.3);
    }
    game.banner = 'DRIFT!';
    game.bannerColor = '#39c6ff';
    game.bannerLife = 1;
  } else {
    game.banner = 'LAP 2/3';
    game.bannerColor = '#ffcf3f';
    game.bannerLife = 1;
  }
  game.updatePositions();
}
