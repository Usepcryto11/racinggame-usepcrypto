// RivalDriver — the AI brain for one rival car. Each rival chases a point
// on the racing line ahead of it, brakes for corners it can see coming,
// and is rubber-banded toward the player so the field stays close for a
// whole race instead of spreading out and going quiet.


export class RivalDriver {
  constructor(car, skill) {
    this.car = car;
    this.skill = skill; // 0..1: higher = faster reactions, later braking
    this.lookAheadBase = 150;
  }

  // Steer angle to aim at a point ahead, in -1..1.
  steerToward(tx, ty) {
    const dx = tx - this.car.x;
    const dy = ty - this.car.y;
    const want = Math.atan2(dy, dx);
    let diff = want - this.car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return Math.max(-1, Math.min(1, diff * 2.2));
  }

  // How tight is the corner coming up? Sample the track's direction change
  // ahead and return 0 (straight) to 1 (hairpin).
  cornerAhead(track) {
    const loc = track.locate(this.car.x, this.car.y);
    const a0 = track.samples[loc.index].angle;
    const ahead = track.samples[(loc.index + 90) % track.length].angle;
    let d = Math.abs(ahead - a0);
    while (d > Math.PI) d = Math.PI * 2 - d;
    return Math.min(1, d / 1.1);
  }

  drive(track, playerCar, dt) {
    const car = this.car;
    const loc = track.locate(car.x, car.y);
    // Aim further ahead the faster we go, and hug the inside of corners.
    const lookAhead = this.lookAheadBase + Math.abs(car.speed) * 0.55;
    const distAhead = loc.progress * track.totalLength + lookAhead;
    const target = track.pointAt(distAhead / track.totalLength);
    // Cut toward the inside: offset the target to the inner side of the bend.
    const corner = this.cornerAhead(track);
    const aheadAngle = track.samples[(loc.index + 60) % track.length].angle;
    const turnSign = Math.sign(((aheadAngle - loc.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) || 1;
    const cut = turnSign * corner * 34;
    const tx = target.x - Math.sin(target.angle) * cut;
    const ty = target.y + Math.cos(target.angle) * cut;
    const steer = this.steerToward(tx, ty);

    // Brake early for corners; the better the driver, the later they brake.
    const brakePoint = 0.45 + this.skill * 0.4;
    let throttle = 1;
    if (corner > brakePoint && Math.abs(car.speed) > 300) throttle = -0.7;
    else if (corner > 0.25 && Math.abs(car.speed) > 460) throttle = 0.25;

    // Rubber band: reel a straggler back in, hold a runaway leader back.
    // The gap is measured in race distance so it works across laps.
    const gap = playerCar ? playerCar.raceDistance() - car.raceDistance() : 0;
    let topBoost = 0;
    if (gap > 420) topBoost = Math.min(90, (gap - 420) * 0.12) * this.skill;
    else if (gap < -520) topBoost = -Math.min(70, (-gap - 520) * 0.1);
    const savedTop = car.topSpeed;
    car.topSpeed = Math.max(420, savedTop + topBoost);

    const events = car.update({ throttle, steer, drift: false }, dt);
    car.topSpeed = savedTop;
    return events;
  }
}
