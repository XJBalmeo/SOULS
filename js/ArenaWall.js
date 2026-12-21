// The stone wall that shoves up behind the hero and shuts the west way of a miniboss arena.
// MinibossSystem owns one per boss whose preset has a riseWall room. Art: tools/art/room2.py.
const ArenaWall = (() => {
  const W = 40; // collision box, the same size as TRAP_WALL.png
  const H = 160; // a double jump reaches about 112 px
  const X = 12; // left edge, room px
  const DEPTH = 8; // over the bridge, behind the actors
  // [ms, fraction of H]. Uneven on purpose: jolts, stalls, small slips back, a hard stop.
  const RISE = [[0, 0], [70, 0.14], [230, 0.16], [300, 0.34], [390, 0.31], [610, 0.33], [680, 0.55], [880, 0.57],
    [950, 0.74], [1040, 0.71], [1190, 0.86], [1330, 0.87], [1400, 1], [1450, 0.965], [1530, 1]];
  const SINK = [[0, 1], [90, 0.93], [260, 0.92], [330, 0.74], [520, 0.73], [600, 0.5], [700, 0.52], [900, 0.27],
    [1000, 0.26], [1200, 0.06], [1300, 0]];
  const JOLT = 0.1; // a key that climbs or drops this much is a jolt: shake and a burst

  const at = (keys, ms) => {
    for (let i = 1; i < keys.length; i++) {
      const [t0, f0] = keys[i - 1];
      const [t1, f1] = keys[i];
      if (ms < t1) return f0 + (f1 - f0) * ((ms - t0) / (t1 - t0));
    }
    return keys[keys.length - 1][1];
  };
  const key = (template, name) => "famine_redesign_" + template + "_" + name;

  function create(scene, template, roomX, roomW, floorY) {
    if (!scene.textures.exists(key(template, "trap_wall"))) return null;
    return { template, roomX, roomW, floorY, x: roomX + X, state: "hidden", ms: 0, last: 0, next: 0, height: 0 };
  }

  function show(scene, wall) {
    const make = (name, x, y, depth) => scene.add.image(x, y, key(wall.template, name)).setOrigin(0, 0).setDepth(depth).setVisible(false);
    wall.sprite = make("trap_wall", wall.x, wall.floorY, DEPTH);
    wall.rubble = make("trap_rubble", wall.x - 12, wall.floorY - 8, DEPTH + 0.5);
    const block = scene.add.rectangle(wall.x + W / 2, wall.floorY - H / 2, W, H, 0x000000, 0);
    scene.physics.add.existing(block, true);
    block.isPlatform = false;
    block.isGateBlocker = true;
    block.body.enable = false;
    scene.ground.add(block);
    wall.block = block;
    wall.particles = new Set();
  }

  function setHeight(wall, fraction, jitter) {
    const h = Math.round(H * fraction);
    wall.height = h;
    wall.sprite.setVisible(h > 0).setPosition(wall.x + jitter, wall.floorY - h).setCrop(0, 0, W, h);
    wall.rubble.setVisible(h > 2);
    const block = wall.block;
    block.body.enable = h > 0;
    if (h > 0) {
      block.scaleY = h / H;
      block.y = wall.floorY - h / 2;
      block.body.updateFromGameObject();
    }
  }

  // One dust puff: drifts out and up while its four frames thin away.
  function puff(scene, wall, x, y, vx, vy, ms) {
    const texture = key(wall.template, "trap_dust");
    if (!scene.textures.exists(texture)) return;
    const img = scene.add.image(x, y, texture, 0).setDepth(wall.depth || 9.8);
    wall.particles.add(img);
    scene.tweens.add({
      targets: img,
      x: x + vx,
      y: y + vy,
      duration: ms,
      ease: "Quad.Out",
      onUpdate: (tween) => img.setFrame(Math.min(3, Math.floor(tween.progress * 4))),
      onComplete: () => { wall.particles.delete(img); img.destroy(); },
    });
  }

  // One chip of stone: thrown a little sideways, then falls to the deck.
  function grit(scene, wall, x, y, vx) {
    const texture = key(wall.template, "trap_grit");
    if (!scene.textures.exists(texture)) return;
    const img = scene.add.image(x, y, texture, Phaser.Math.Between(0, 3)).setDepth(wall.depth || 9.8);
    wall.particles.add(img);
    const fall = Math.max(4, wall.floorY - 2 - y);
    const ms = Math.sqrt((2 * fall) / 800) * 1000;
    scene.tweens.add({ targets: img, x: x + vx, duration: ms });
    scene.tweens.add({
      targets: img,
      y: y + fall,
      duration: ms,
      ease: "Quad.In",
      onComplete: () => { wall.particles.delete(img); img.destroy(); },
    });
  }

  function burst(scene, wall, big) {
    for (let i = 0; i < (big ? 16 : 9); i++) {
      const side = i % 2 ? 1 : -1;
      const x = wall.x + W / 2 + side * Phaser.Math.Between(8, 20);
      puff(scene, wall, x, wall.floorY - Phaser.Math.Between(2, 9), side * Phaser.Math.Between(6, 30),
        -Phaser.Math.Between(2, 18), Phaser.Math.Between(380, 800));
    }
    for (let i = 0; i < (big ? 9 : 5); i++) {
      const side = i % 2 ? 1 : -1;
      grit(scene, wall, wall.x + (side > 0 ? W : 0), wall.floorY - Phaser.Math.Between(4, Math.max(6, wall.height)),
        side * Phaser.Math.Between(4, 18));
    }
    if (scene.shakeCamera && !wall.still) scene.shakeCamera(big ? 130 : 70, big ? 0.0011 : 0.0006);
  }

  function begin(scene, wall, state) {
    wall.state = state;
    wall.ms = 0;
    wall.next = 1;
    Sfx.play(scene, state === "rising" ? "arena_lock" : "gate_release", 0.82);
    Sfx.loop(scene, "trap_wall_grind", 0.74);
    burst(scene, wall, false);
  }

  // The boss is dead: the wall shakes back down.
  function lower(scene, wall) {
    if (!wall || (wall.state !== "up" && wall.state !== "rising")) return;
    begin(scene, wall, "sinking");
  }

  function remove(scene, wall) {
    Sfx.stop(scene, "trap_wall_grind");
    if (wall.block) scene.ground.remove(wall.block, true, true);
    for (const obj of [wall.sprite, wall.rubble, ...(wall.particles || [])]) if (obj) obj.destroy();
    wall.block = wall.sprite = wall.rubble = null;
    wall.particles = new Set();
    wall.state = "hidden";
    wall.height = 0;
  }

  // trap = true while the boss lives.
  function update(scene, wall, time, trap) {
    const delta = Math.min(50, wall.last ? time - wall.last : 16);
    wall.last = time;
    const p = scene.player && scene.player.body;
    if (!p || scene.isDead || scene.isSpawning || wall.state === "gone") return;
    if (wall.state === "hidden") {
      // Only once his whole body is past the wall line, so it never comes up around him or shuts him out.
      const inside = p.left >= wall.x + W + 1 && p.right <= wall.roomX + wall.roomW && Math.abs(p.bottom - wall.floorY) < 200;
      if (!trap || !inside) return;
      show(scene, wall);
      begin(scene, wall, "rising");
    }
    if (wall.state === "up") {
      // Somehow west of it (moved there by a respawn or a warp): take it down, it rises again on entry.
      if (p.center.x < wall.x + W / 2) remove(scene, wall);
      return;
    }
    const keys = wall.state === "rising" ? RISE : SINK;
    wall.ms += delta;
    while (wall.next < keys.length && wall.ms >= keys[wall.next][0]) {
      if (Math.abs(keys[wall.next][1] - keys[wall.next - 1][1]) >= JOLT) {
        burst(scene, wall, false);
        Sfx.play(scene, "trap_wall_jolt", 0.86);
      }
      wall.next++;
    }
    const done = wall.ms >= keys[keys.length - 1][0];
    setHeight(wall, at(keys, wall.ms), done ? 0 : Phaser.Math.Between(-2, 2));
    if (Math.random() < 0.5) {
      const side = Math.random() < 0.5 ? 0 : 1;
      grit(scene, wall, wall.x + side * W, wall.floorY - Phaser.Math.Between(2, Math.max(3, wall.height)), (side ? 1 : -1) * Phaser.Math.Between(2, 9));
      puff(scene, wall, wall.x + Phaser.Math.Between(-4, W + 4), wall.floorY - 3, Phaser.Math.Between(-9, 9), -Phaser.Math.Between(3, 12), 420);
    }
    // While it is still coming up he cannot slip back over it.
    if (wall.state === "rising" && p.left < wall.x + W) {
      scene.player.x += wall.x + W - p.left;
      if (p.velocity.x < 0) p.velocity.x = 0;
    }
    if (!done) return;
    Sfx.stop(scene, "trap_wall_grind");
    Sfx.play(scene, "trap_wall_settle", 0.92);
    if (wall.state === "sinking") {
      burst(scene, wall, false);
      scene.ground.remove(wall.block, true, true);
      wall.block = null;
      wall.sprite.destroy();
      wall.rubble.destroy();
      wall.sprite = wall.rubble = null;
      wall.state = "gone";
    } else {
      wall.state = "up";
      burst(scene, wall, true);
    }
  }

  // The same jolting rise for something else that opens (the castle portcullis): onMove(fraction, jitter)
  // gets every frame, with the wall's dust, grit and small shakes around centre x. Returns the tween.
  function lift(scene, template, x, floorY, delay, duration, onMove, onDone) {
    const fx = { template, x: x - W / 2, floorY, height: 0, particles: new Set() };
    const clock = { ms: 0 };
    let next = 1;
    return scene.tweens.add({
      targets: clock,
      ms: RISE[RISE.length - 1][0],
      delay,
      duration,
      onUpdate: () => {
        while (next < RISE.length && clock.ms >= RISE[next][0]) {
          if (Math.abs(RISE[next][1] - RISE[next - 1][1]) >= JOLT) burst(scene, fx, false);
          next++;
        }
        const f = at(RISE, clock.ms);
        fx.height = Math.round(H * f);
        onMove(f, Phaser.Math.Between(-2, 2));
        if (Math.random() < 0.5) {
          const side = Math.random() < 0.5 ? 0 : 1;
          grit(scene, fx, fx.x + side * W, floorY - Phaser.Math.Between(2, Math.max(3, fx.height)), (side ? 1 : -1) * Phaser.Math.Between(2, 9));
          puff(scene, fx, fx.x + Phaser.Math.Between(-4, W + 4), floorY - 3, Phaser.Math.Between(-9, 9), -Phaser.Math.Between(3, 12), 420);
        }
      },
      onComplete: () => {
        burst(scene, fx, true);
        onDone();
      },
    });
  }

  // Old grit and dust shaken loose while a heavy door lifts: chips dropping from the arch head, puffs at the
  // sill and along the door's rising foot. Lasts ms, then settles by itself.
  function dustFall(scene, template, x, floorY, ms, travel, depth) {
    const fx = { template, floorY, depth, particles: new Set() };
    let n = 0;
    const tick = () => {
      const dx = Phaser.Math.Between(-18, 26);
      const head = Math.round(136 - Math.pow((dx - 4) / 26, 2) * 44); // the arch's underside above the floor
      grit(scene, fx, x + dx, floorY - head + Phaser.Math.Between(0, 6), Phaser.Math.Between(-3, 3));
      if (n % 2 === 0) puff(scene, fx, x + dx, floorY - head + 6, Phaser.Math.Between(-5, 5), Phaser.Math.Between(6, 18), 620);
      const side = n % 2 ? 1 : -1;
      puff(scene, fx, x + 4 + side * Phaser.Math.Between(4, 20), floorY - 3, side * Phaser.Math.Between(4, 16), -Phaser.Math.Between(2, 12), 560);
      const foot = Math.round(travel * Math.min(1, (n * 55) / ms));
      grit(scene, fx, x + Phaser.Math.Between(-12, 22), floorY - Math.max(3, foot), Phaser.Math.Between(-4, 4));
      n++;
    };
    tick();
    scene.time.addEvent({ delay: 55, repeat: Math.floor(ms / 55), callback: tick });
  }

  // A door slammed down onto the floor at centre x: one big burst of dust and grit at its foot, with the big shake.
  function slam(scene, template, x, floorY, depth) {
    burst(scene, { template, depth, still: true, x: x - W / 2, floorY, height: 48, particles: new Set() }, true);
  }

  return { create, update, lower, lift, dustFall, slam, X, W, H };
})();
