(function (global) {
  'use strict';

  const JumpEnergy = (global.JumpEnergy = global.JumpEnergy || {});

  const CONFETTI_COLORS = [
    '#fde047',
    '#fb7185',
    '#38bdf8',
    '#4ade80',
    '#c084fc',
    '#fb923c',
    '#ffffff'
  ];

  const TOAST_LABELS = {
    25: '25% 쑥쑥 모였어요!',
    50: '50% 절반이나 모았어요!',
    75: '75% 조금만 더 힘내요!',
    90: '90% 마지막 파워 점프!!'
  };

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function lerpColor(hex1, hex2, t) {
    const c1 = parseInt(hex1.slice(1), 16);
    const c2 = parseInt(hex2.slice(1), 16);
    const r = Math.round(lerp((c1 >> 16) & 255, (c2 >> 16) & 255, t));
    const g = Math.round(lerp((c1 >> 8) & 255, (c2 >> 8) & 255, t));
    const b = Math.round(lerp(c1 & 255, c2 & 255, t));
    return `rgb(${r}, ${g}, ${b})`;
  }

  class SceneRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 1280;
      this.height = 720;
      this.dpr = 1;
      this.time = 0;

      this.stars = this._createStars(130);
      this.clouds = this._createClouds(8);
      this.buntingColors = ['#fb7185', '#fde047', '#38bdf8', '#4ade80', '#c084fc', '#fb923c'];

      this.orbs = [];
      this.smoke = [];
      this.confetti = [];
      this.fireworks = [];
      this.sparks = [];
      this.balloons = [];
      this.toasts = [];
      this.shootingStars = [];

      this.shakeTime = 0;
      this.shakeStrength = 0;
      this.celebrateElapsed = 0;
      this.rocketAltitude = 0;
      this.rocketVelocity = 0;
      this.cameraPanY = 0;
      this.gantryOpen = 0;
      this.cakeBounce = 0;
      this.cakeCandleGlow = 0;
      this.fireworkTimer = 0;
      this.sparklerTimer = 0;

      this.resize();
    }

    _createStars(count) {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random(),
          y: Math.random(),
          r: 0.9 + Math.random() * 2.2,
          phase: Math.random() * Math.PI * 2,
          speed: 1.5 + Math.random() * 2.5
        });
      }
      return list;
    }

    _createClouds(count) {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random(),
          y: 0.14 + Math.random() * 0.42,
          scale: 0.65 + Math.random() * 0.85,
          speed: 0.005 + Math.random() * 0.009,
          alpha: 0.45 + Math.random() * 0.35
        });
      }
      return list;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(320, rect.width || global.innerWidth);
      this.height = Math.max(240, rect.height || global.innerHeight);
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    resetVisuals() {
      this.orbs = [];
      this.smoke = [];
      this.confetti = [];
      this.fireworks = [];
      this.sparks = [];
      this.balloons = [];
      this.toasts = [];
      this.shootingStars = [];
      this.shakeTime = 0;
      this.shakeStrength = 0;
      this.celebrateElapsed = 0;
      this.rocketAltitude = 0;
      this.rocketVelocity = 0;
      this.cameraPanY = 0;
      this.gantryOpen = 0;
      this.cakeBounce = 0;
      this.cakeCandleGlow = 0;
      this.fireworkTimer = 0;
      this.sparklerTimer = 0;
    }

    triggerShake(strength, duration) {
      this.shakeStrength = Math.max(this.shakeStrength, strength);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    triggerBounce(amount) {
      this.cakeBounce = Math.min(1, this.cakeBounce + amount);
    }

    spawnEnergyOrb(startX, startY, theme) {
      if (this.orbs.length > 90) return;
      const toGauge = Math.random() < 0.36;
      const targetX = toGauge ? clamp(this.width * 0.065, 55, 110) : this.width * 0.51;
      const targetY = toGauge
        ? this.height * 0.52
        : theme === 'rocket'
        ? this.height * 0.54
        : this.height * 0.52;

      const cpX = (startX + targetX) * 0.5 + (Math.random() - 0.5) * 140;
      const cpY = Math.min(startY, targetY) - 60 - Math.random() * 90;

      this.orbs.push({
        x: startX,
        y: startY,
        sx: startX,
        sy: startY,
        cx: cpX,
        cy: cpY,
        tx: targetX + (Math.random() - 0.5) * 32,
        ty: targetY + (Math.random() - 0.5) * 32,
        progress: 0,
        speed: 1.15 + Math.random() * 0.65,
        radius: 5 + Math.random() * 5,
        color: CONFETTI_COLORS[Math.floor(Math.random() * 5)]
      });
    }

    spawnMilestoneToast(step) {
      const label = TOAST_LABELS[step] || `${step}% 달성!`;
      this.toasts.push({
        text: label,
        x: this.width * 0.51,
        y: this.height * 0.25,
        vy: -28,
        life: 0,
        maxLife: 1.85
      });
      this.triggerBounce(0.55);
      this._burstSparks(this.width * 0.51, this.height * 0.45, 22, 240);
    }

    triggerRocketLaunchEffects() {
      this.celebrateElapsed = 0;
      this.rocketAltitude = 0;
      this.rocketVelocity = 40;
      this.triggerShake(13, 1.3);

      const cx = this.width * 0.51;
      const groundY = this.height * 0.84;
      for (let i = 0; i < 36; i++) {
        this._spawnSmoke(
          cx + (Math.random() - 0.5) * 80,
          groundY - 12,
          (Math.random() - 0.5) * 260,
          -20 - Math.random() * 70,
          18 + Math.random() * 24
        );
      }
      this._spawnFirework(this.width * 0.28, this.height * 0.26);
      this._spawnFirework(this.width * 0.74, this.height * 0.24);
      this._spawnConfettiBurst(this.width * 0.51, this.height * 0.48, 70);
    }

    triggerCakeCelebrationEffects() {
      this.celebrateElapsed = 0;
      this.cakeCandleGlow = 1;
      this.triggerShake(7, 0.45);
      this.triggerBounce(1.0);

      const cx = this.width * 0.51;
      const cakeTopY = this.height * 0.44;
      this._spawnConfettiBurst(this.width * 0.24, this.height * 0.75, 55);
      this._spawnConfettiBurst(this.width * 0.78, this.height * 0.75, 55);
      this._burstSparks(cx, cakeTopY - 30, 50, 320);

      for (let i = 0; i < 16; i++) {
        this._spawnBalloon();
      }
    }

    _spawnSmoke(x, y, vx, vy, r) {
      if (this.smoke.length > 140) return;
      this.smoke.push({
        x,
        y,
        vx,
        vy,
        r,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.8
      });
    }

    _burstSparks(x, y, count, maxSpeed) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.25 + Math.random() * 0.75) * maxSpeed;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          r: 2.2 + Math.random() * 3.4,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          life: 0,
          maxLife: 0.55 + Math.random() * 0.65
        });
      }
    }

    _spawnConfettiBurst(x, y, count) {
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.9;
        const spd = 220 + Math.random() * 440;
        this.confetti.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 90,
          w: 7 + Math.random() * 7,
          h: 5 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 11,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          life: 0,
          maxLife: 2.6 + Math.random() * 1.6
        });
      }
    }

    _spawnFirework(x, y) {
      const palette = [
        ['#fde047', '#fb923c', '#ffffff'],
        ['#38bdf8', '#818cf8', '#f0abfc'],
        ['#fb7185', '#f472b6', '#fef08a'],
        ['#4ade80', '#2dd4bf', '#fef9c3']
      ][Math.floor(Math.random() * 4)];

      const rays = 32;
      for (let i = 0; i < rays; i++) {
        const ang = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
        const spd = 110 + Math.random() * 180;
        this.fireworks.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color: palette[i % palette.length],
          r: 2.6 + Math.random() * 2.2,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.5
        });
      }
    }

    _spawnBalloon() {
      if (this.balloons.length > 26) return;
      const colors = ['#fb7185', '#38bdf8', '#fde047', '#4ade80', '#c084fc', '#fb923c'];
      this.balloons.push({
        x: this.width * (0.14 + Math.random() * 0.72),
        y: this.height + 40 + Math.random() * 120,
        vx: (Math.random() - 0.5) * 24,
        vy: -(75 + Math.random() * 65),
        r: 20 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }

    update(dt, state) {
      this.time += dt;
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeStrength = 0;
      }

      this.cakeBounce = Math.max(0, this.cakeBounce - dt * 2.8);
      if (state.motionPower > 0.12 && state.phase === 'charging') {
        this.cakeBounce = Math.max(this.cakeBounce, Math.min(0.45, state.motionPower * 0.65));
      }

      // Clouds gently drift
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        c.x += c.speed * dt;
        if (c.x > 1.2) c.x = -0.2;
      }

      // Gantry arms open on countdown or launch
      const targetGantry = state.phase === 'charging' ? 0 : 1;
      this.gantryOpen = lerp(this.gantryOpen, targetGantry, Math.min(1, dt * 4.5));

      // Celebration timelines
      if (state.phase === 'celebrating') {
        this.celebrateElapsed += dt;

        if (state.theme === 'rocket') {
          this.rocketVelocity = Math.min(480, this.rocketVelocity + dt * 210);
          this.rocketAltitude += this.rocketVelocity * dt;
          if (this.rocketAltitude > this.height * 0.22) {
            this.cameraPanY += this.rocketVelocity * 0.85 * dt;
          }

          // Continuous thruster smoke near pad early in launch
          const cx = this.width * 0.51;
          const nozzleY = this.height * 0.84 - 22 - this.rocketAltitude + this.cameraPanY;
          if (nozzleY > -60 && nozzleY < this.height + 60) {
            for (let s = 0; s < 2; s++) {
              this._spawnSmoke(
                cx + (Math.random() - 0.5) * 28,
                nozzleY + 24,
                (Math.random() - 0.5) * 110,
                90 + Math.random() * 110,
                14 + Math.random() * 18
              );
            }
          }

          // Shooting stars in space
          if (this.cameraPanY > 180 && Math.random() < dt * 2.2) {
            this.shootingStars.push({
              x: Math.random() * this.width,
              y: Math.random() * this.height * 0.45,
              vx: 360 + Math.random() * 240,
              vy: 140 + Math.random() * 110,
              life: 0,
              maxLife: 0.75
            });
          }

          // Ongoing fireworks
          this.fireworkTimer -= dt;
          if (this.fireworkTimer <= 0) {
            this.fireworkTimer = 0.65 + Math.random() * 0.65;
            this._spawnFirework(
              this.width * (0.18 + Math.random() * 0.64),
              this.height * (0.14 + Math.random() * 0.36)
            );
          }
        } else {
          // Cake celebration: golden sparkler fountain & gentle confetti rain & balloons
          this.sparklerTimer -= dt;
          if (this.sparklerTimer <= 0) {
            this.sparklerTimer = 0.045;
            const cx = this.width * 0.51;
            const topY = this.height * 0.34;
            for (let k = 0; k < 3; k++) {
              const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 0.95;
              const spd = 160 + Math.random() * 210;
              this.sparks.push({
                x: cx + (Math.random() - 0.5) * 16,
                y: topY,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                r: 2.2 + Math.random() * 2.6,
                color: Math.random() < 0.6 ? '#fde047' : '#fb923c',
                life: 0,
                maxLife: 0.5 + Math.random() * 0.4
              });
            }
          }
          if (Math.random() < dt * 2.4) {
            this._spawnConfettiBurst(
              this.width * (0.2 + Math.random() * 0.6),
              -10,
              4
            );
          }
          if (Math.random() < dt * 1.6) {
            this._spawnBalloon();
          }
        }
      }

      // Energy orbs update
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        o.progress += o.speed * dt;
        if (o.progress >= 1) {
          this.orbs.splice(i, 1);
          continue;
        }
        const t = o.progress;
        const inv = 1 - t;
        o.x = inv * inv * o.sx + 2 * inv * t * o.cx + t * t * o.tx;
        o.y = inv * inv * o.sy + 2 * inv * t * o.cy + t * t * o.ty;
      }

      // Smoke update
      for (let i = this.smoke.length - 1; i >= 0; i--) {
        const s = this.smoke[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          this.smoke.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.96;
        s.vy *= 0.96;
        s.r += dt * 18;
      }

      // Sparks update
      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const p = this.sparks[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.sparks.splice(i, 1);
          continue;
        }
        p.vy += 280 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      // Fireworks update
      for (let i = this.fireworks.length - 1; i >= 0; i--) {
        const f = this.fireworks[i];
        f.life += dt;
        if (f.life >= f.maxLife) {
          this.fireworks.splice(i, 1);
          continue;
        }
        f.vy += 120 * dt;
        f.vx *= 0.97;
        f.vy *= 0.97;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
      }

      // Confetti update
      for (let i = this.confetti.length - 1; i >= 0; i--) {
        const c = this.confetti[i];
        c.life += dt;
        if (c.life >= c.maxLife || c.y > this.height + 40) {
          this.confetti.splice(i, 1);
          continue;
        }
        c.vy += 260 * dt;
        c.vx *= 0.99;
        c.x += c.vx * dt + Math.sin(this.time * 5 + i) * 28 * dt;
        c.y += c.vy * dt;
        c.rot += c.rotSpeed * dt;
      }

      // Balloons update
      for (let i = this.balloons.length - 1; i >= 0; i--) {
        const b = this.balloons[i];
        b.x += (b.vx + Math.sin(this.time * 2 + b.phase) * 18) * dt;
        b.y += b.vy * dt;
        if (b.y < -90) {
          this.balloons.splice(i, 1);
        }
      }

      // Shooting stars
      for (let i = this.shootingStars.length - 1; i >= 0; i--) {
        const st = this.shootingStars[i];
        st.life += dt;
        if (st.life >= st.maxLife) {
          this.shootingStars.splice(i, 1);
          continue;
        }
        st.x += st.vx * dt;
        st.y += st.vy * dt;
      }

      // Milestone toasts
      for (let i = this.toasts.length - 1; i >= 0; i--) {
        const m = this.toasts[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          this.toasts.splice(i, 1);
          continue;
        }
        m.y += m.vy * dt;
      }
    }

    render(state, motionInfo, detector) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const energyRatio = clamp(state.energy / 100, 0, 1);

      ctx.save();
      if (this.shakeTime > 0 && this.shakeStrength > 0) {
        const decay = Math.min(1, this.shakeTime / 0.4);
        const sx = (Math.random() - 0.5) * 2 * this.shakeStrength * decay;
        const sy = (Math.random() - 0.5) * 2 * this.shakeStrength * decay;
        ctx.translate(sx, sy);
      }

      const usingCamBg =
        state.cameraMode === 'background' &&
        detector &&
        detector.isRunning &&
        detector.video.readyState >= 2;

      if (usingCamBg) {
        this._drawCameraBackground(ctx, w, h, state, motionInfo, detector);
      } else if (state.theme === 'rocket') {
        this._drawRocketBackdrop(ctx, w, h, energyRatio, state);
      } else {
        this._drawCakeBackdrop(ctx, w, h, energyRatio, state);
      }

      if (state.theme === 'rocket') {
        this._drawRocketStage(ctx, w, h, energyRatio, state, usingCamBg);
      } else {
        this._drawCakeStage(ctx, w, h, energyRatio, state, usingCamBg);
      }

      this._drawSharedParticles(ctx);
      ctx.restore();
    }

    _drawCameraBackground(ctx, w, h, state, motionInfo, detector) {
      const video = detector.video;
      const vw = video.videoWidth || 640;
      const vh = video.videoHeight || 480;
      const scale = Math.max(w / vw, h / vh);
      const dw = vw * scale;
      const dh = vh * scale;
      const dx = (w - dw) * 0.5;
      const dy = (h - dh) * 0.5;

      ctx.save();
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, dx, dy, dw, dh);
      ctx.restore();

      // Atmospheric tint so classroom heroes stand out crisply
      const veil = ctx.createLinearGradient(0, 0, 0, h);
      if (state.theme === 'rocket') {
        veil.addColorStop(0, 'rgba(15, 23, 42, 0.58)');
        veil.addColorStop(1, 'rgba(30, 27, 75, 0.42)');
      } else {
        veil.addColorStop(0, 'rgba(46, 16, 101, 0.56)');
        veil.addColorStop(1, 'rgba(76, 29, 149, 0.36)');
      }
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, w, h);

      // Motion sparkle aura over moving kids
      if (state.showSparkle && motionInfo && motionInfo.hotCells.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < motionInfo.hotCells.length; i++) {
          const cell = motionInfo.hotCells[i];
          const cx = cell.nx * w;
          const cy = cell.ny * h;
          const rad = 28 + cell.strength * 44;
          const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
          g.addColorStop(0, `rgba(253, 224, 71, ${0.42 * cell.strength})`);
          g.addColorStop(0.55, `rgba(56, 189, 248, ${0.24 * cell.strength})`);
          g.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawRocketBackdrop(ctx, w, h, energyRatio, state) {
      const spaceFactor = clamp(energyRatio * 0.45 + (this.cameraPanY / (h * 0.85)) * 0.65, 0, 1);
      const topColor = lerpColor('#1d4ed8', '#090d26', spaceFactor);
      const midColor = lerpColor('#38bdf8', '#1e1b4b', spaceFactor);
      const botColor = lerpColor('#bae6fd', '#312e81', spaceFactor);

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, topColor);
      sky.addColorStop(0.55, midColor);
      sky.addColorStop(1, botColor);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Twinkling stars grow stronger as energy & altitude climb
      const starBaseAlpha = 0.25 + spaceFactor * 0.75;
      for (let i = 0; i < this.stars.length; i++) {
        const s = this.stars[i];
        const sy = ((s.y * h + this.cameraPanY * (0.18 + s.r * 0.08)) % (h + 20)) - 10;
        const twinkle = 0.45 + 0.55 * Math.sin(this.time * s.speed + s.phase);
        ctx.fillStyle = `rgba(255, 255, 240, ${starBaseAlpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(s.x * w, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shooting stars
      for (let i = 0; i < this.shootingStars.length; i++) {
        const st = this.shootingStars[i];
        const alpha = 1 - st.life / st.maxLife;
        ctx.strokeStyle = `rgba(254, 249, 195, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - st.vx * 0.08, st.y - st.vy * 0.08);
        ctx.stroke();
      }

      // Crescent moon & Saturn appearing in space
      const moonY = h * 0.19 + this.cameraPanY * 0.22;
      if (moonY < h + 90) {
        ctx.save();
        ctx.translate(w * 0.78, moonY);
        ctx.fillStyle = '#fef08a';
        ctx.shadowColor = 'rgba(254, 240, 138, 0.55)';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'destination-out';
        ctx.restore();
        // Overlay crescent shadow cleanly without punching hole in sky
        ctx.save();
        ctx.translate(w * 0.78, moonY);
        ctx.fillStyle = lerpColor('#26449e', '#111333', spaceFactor);
        ctx.beginPath();
        ctx.arc(13, -7, 29, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Ringed planet visible when panning into space
      const planetY = -120 + this.cameraPanY * 0.45;
      if (planetY > -80 && planetY < h + 80) {
        ctx.save();
        ctx.translate(w * 0.27, planetY);
        ctx.fillStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(0, 0, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(0, 4, 62, 16, -0.22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Fluffy clouds drift past downward as camera pans up
      for (let i = 0; i < this.clouds.length; i++) {
        const c = this.clouds[i];
        const cy = c.y * h + this.cameraPanY * 0.55;
        if (cy > h + 90) continue;
        this._drawCloud(ctx, c.x * w, cy, c.scale, c.alpha * (1 - spaceFactor * 0.45));
      }
    }

    _drawCloud(ctx, x, y, scale, alpha) {
      if (alpha <= 0.02) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.arc(28, -8, 34, 0, Math.PI * 2);
      ctx.arc(62, -2, 26, 0, Math.PI * 2);
      ctx.arc(32, 10, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawRocketStage(ctx, w, h, energyRatio, state, usingCamBg) {
      const cx = w * 0.51;
      const groundY = h * 0.84 + this.cameraPanY;

      // Rolling green launch hills + pad
      if (groundY < h + 160) {
        if (!usingCamBg) {
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.moveTo(0, h + 100);
          ctx.quadraticCurveTo(w * 0.25, groundY - 42, w * 0.55, groundY);
          ctx.quadraticCurveTo(w * 0.82, groundY + 18, w, groundY - 24);
          ctx.lineTo(w, h + 100);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.moveTo(0, groundY + 16);
          ctx.quadraticCurveTo(w * 0.5, groundY - 12, w, groundY + 12);
          ctx.lineTo(w, h + 120);
          ctx.lineTo(0, h + 120);
          ctx.closePath();
          ctx.fill();
        }

        // Launchpad concrete base
        const padW = Math.min(250, w * 0.24);
        ctx.fillStyle = '#475569';
        this._roundRect(ctx, cx - padW * 0.5, groundY - 14, padW, 24, 8);
        ctx.fill();

        // Warning yellow-dark stripes
        ctx.fillStyle = '#facc15';
        ctx.fillRect(cx - padW * 0.44, groundY - 10, padW * 0.88, 6);

        // Launch tower on left of rocket
        const towerX = cx - 98;
        const towerTop = groundY - 228;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 4;
        ctx.strokeRect(towerX - 16, towerTop, 32, 214);
        for (let ty = towerTop; ty < groundY - 20; ty += 32) {
          ctx.beginPath();
          ctx.moveTo(towerX - 16, ty);
          ctx.lineTo(towerX + 16, ty + 32);
          ctx.moveTo(towerX + 16, ty);
          ctx.lineTo(towerX - 16, ty + 32);
          ctx.stroke();
        }

        // Articulated gantry arms
        const armAngle = -this.gantryOpen * 1.12;
        [-172, -108].forEach((offsetY) => {
          ctx.save();
          ctx.translate(towerX + 16, groundY + offsetY);
          ctx.rotate(armAngle);
          ctx.fillStyle = '#f97316';
          this._roundRect(ctx, 0, -6, 60, 12, 5);
          ctx.fill();
          ctx.restore();
        });
      }

      // Rocket vertical position & vibration
      const baseRocketY = h * 0.84 - 26;
      const scale = clamp(Math.min(w, h) / 760, 0.72, 1.28);
      const hoverVibe =
        state.phase === 'celebrating'
          ? (Math.random() - 0.5) * 4.5
          : (energyRatio > 0.35 || state.motionPower > 0.12)
          ? (Math.random() - 0.5) * (1.2 + energyRatio * 3.5)
          : 0;
      const rocketX = cx + hoverVibe;
      const rocketY = baseRocketY - this.rocketAltitude + this.cameraPanY;

      ctx.save();
      ctx.translate(rocketX, rocketY);
      ctx.scale(scale, scale);

      // Thruster flame grows with energy and roars on launch
      const flameIntensity =
        state.phase === 'celebrating'
          ? 1.55
          : state.phase === 'countdown'
          ? 0.92
          : Math.max(0.08, energyRatio * 0.72 + state.motionPower * 0.4);
      if (flameIntensity > 0.1 || energyRatio > 0.04) {
        const flicker = 0.86 + Math.random() * 0.28;
        const fLen = (32 + flameIntensity * 110) * flicker;
        const fWid = 18 + flameIntensity * 16;

        // Outer orange flame
        const flameGrad = ctx.createLinearGradient(0, 0, 0, fLen);
        flameGrad.addColorStop(0, '#fef08a');
        flameGrad.addColorStop(0.45, '#fb923c');
        flameGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = flameGrad;
        ctx.beginPath();
        ctx.moveTo(-fWid, 0);
        ctx.quadraticCurveTo(0, fLen * 1.15, fWid, 0);
        ctx.closePath();
        ctx.fill();

        // Inner bright white-cyan core
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.moveTo(-fWid * 0.52, 0);
        ctx.quadraticCurveTo(0, fLen * 0.65, fWid * 0.52, 0);
        ctx.closePath();
        ctx.fill();
      }

      // Rocket Nozzle
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-22, -14);
      ctx.lineTo(22, -14);
      ctx.lineTo(28, 2);
      ctx.lineTo(-28, 2);
      ctx.closePath();
      ctx.fill();

      // Side Fins
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(-40, -68);
      ctx.quadraticCurveTo(-76, -34, -70, 6);
      ctx.lineTo(-34, -14);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(40, -68);
      ctx.quadraticCurveTo(76, -34, 70, 6);
      ctx.lineTo(34, -14);
      ctx.closePath();
      ctx.fill();

      // Main Fuselage
      const bodyGrad = ctx.createLinearGradient(-46, 0, 46, 0);
      bodyGrad.addColorStop(0, '#e2e8f0');
      bodyGrad.addColorStop(0.45, '#ffffff');
      bodyGrad.addColorStop(1, '#cbd5e1');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(0, -245);
      ctx.bezierCurveTo(46, -185, 50, -90, 40, -14);
      ctx.lineTo(-40, -14);
      ctx.bezierCurveTo(-50, -90, -46, -185, 0, -245);
      ctx.closePath();
      ctx.fill();

      // Nose Cone (clipped softly by redrawing top arc)
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(0, -245);
      ctx.bezierCurveTo(25, -214, 36, -184, 41, -162);
      ctx.lineTo(-41, -162);
      ctx.bezierCurveTo(-36, -184, -25, -214, 0, -245);
      ctx.closePath();
      ctx.fill();

      // Decorative accent stripe
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-42, -162, 84, 10);

      // Porthole Window
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, -110, 29, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(0, -110, 23, 0, Math.PI * 2);
      ctx.fill();

      // Cute smiling star pilot inside porthole
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -108, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(-4.5, -110, 2, 0, Math.PI * 2);
      ctx.arc(4.5, -110, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (energyRatio > 0.65 || state.phase !== 'charging') {
        ctx.arc(0, -106, 5.2, 0, Math.PI);
      } else {
        ctx.arc(0, -106, 4, 0.15, Math.PI - 0.15);
      }
      ctx.stroke();

      // Window glare
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(-9, -120, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Belly Energy Core Meter right on the rocket
      ctx.fillStyle = '#1e293b';
      this._roundRect(ctx, -14, -70, 28, 42, 12);
      ctx.fill();

      const coreFillH = 34 * energyRatio;
      if (coreFillH > 1) {
        const coreGrad = ctx.createLinearGradient(0, -32, 0, -66);
        coreGrad.addColorStop(0, '#38bdf8');
        coreGrad.addColorStop(0.5, '#fde047');
        coreGrad.addColorStop(1, '#fb7185');
        ctx.fillStyle = coreGrad;
        this._roundRect(ctx, -10, -32 - coreFillH, 20, coreFillH, 8);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawCakeBackdrop(ctx, w, h, energyRatio, state) {
      const litFactor = state.phase === 'celebrating' ? 1 : energyRatio * 0.35;
      const topC = lerpColor('#1e1b4b', '#4a1d6e', litFactor);
      const botC = lerpColor('#311042', '#701a75', litFactor);

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, topC);
      bg.addColorStop(1, botC);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Soft warm candlelight room glow when celebrating
      if (state.phase === 'celebrating') {
        const glow = ctx.createRadialGradient(w * 0.51, h * 0.42, 20, w * 0.51, h * 0.42, w * 0.52);
        glow.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
        glow.addColorStop(0.5, 'rgba(251, 146, 60, 0.16)');
        glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);
      }

      // Soft twinkling background bokeh stars
      for (let i = 0; i < 65; i++) {
        const s = this.stars[i];
        const pulse = 0.3 + 0.7 * Math.sin(this.time * s.speed + s.phase);
        ctx.fillStyle = `rgba(253, 230, 138, ${0.35 * pulse})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h * 0.85, s.r * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Party Table at bottom
      ctx.fillStyle = '#4c1d95';
      ctx.fillRect(0, h * 0.79, w, h * 0.21);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(0, h * 0.79, w, 10);
    }

    _drawCakeStage(ctx, w, h, energyRatio, state, usingCamBg) {
      const cx = w * 0.51;
      const baseY = h * 0.79;
      const scale = clamp(Math.min(w, h) / 760, 0.72, 1.24);

      // Fairy String Lights + Bunting along upper stage
      this._drawPartyGarland(ctx, w, h, energyRatio, state);

      if (usingCamBg) {
        ctx.fillStyle = 'rgba(244, 114, 182, 0.68)';
        this._roundRect(ctx, cx - 220 * scale, baseY - 6, 440 * scale, 16, 8);
        ctx.fill();
      }

      // Playful squash-and-stretch when jumping
      const bounceWave = Math.sin(this.time * 16) * this.cakeBounce * 0.055;
      const scaleX = scale * (1 + bounceWave);
      const scaleY = scale * (1 - bounceWave);

      ctx.save();
      ctx.translate(cx, baseY);
      ctx.scale(scaleX, scaleY);

      // Golden Cake Pedestal
      ctx.fillStyle = '#f59e0b';
      this._roundRect(ctx, -148, -22, 296, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      this._roundRect(ctx, -38, -10, 76, 14, 6);
      ctx.fill();
      this._roundRect(ctx, -95, 2, 190, 14, 7);
      ctx.fill();

      // Bottom Cake Tier (Strawberry Pink)
      this._drawCakeTier(ctx, -135, -104, 270, 82, '#fb7185', '#fff1f2');
      // Middle Cake Tier (Mint Sky)
      this._drawCakeTier(ctx, -102, -176, 204, 72, '#38bdf8', '#fef08a');
      // Top Cake Tier (Cream Vanilla)
      this._drawCakeTier(ctx, -70, -240, 140, 64, '#a855f7', '#ffffff');

      // Cute Strawberries along bottom tier rim
      [-110, -56, 0, 56, 110].forEach((sx) => {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(sx, -108, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.moveTo(sx - 6, -116);
        ctx.lineTo(sx, -112);
        ctx.lineTo(sx + 6, -116);
        ctx.closePath();
        ctx.fill();
      });

      // 7 Tall Candles (unlit until 100%, all burst into flame simultaneously!)
      const candleOffsets = [
        { x: -52, y: -240, h: 48, color: '#38bdf8', hero: false },
        { x: -35, y: -240, h: 56, color: '#4ade80', hero: false },
        { x: -18, y: -240, h: 50, color: '#fb7185', hero: false },
        { x: 0,   y: -240, h: 68, color: '#fde047', hero: true },
        { x: 18,  y: -240, h: 50, color: '#fb7185', hero: false },
        { x: 35,  y: -240, h: 56, color: '#c084fc', hero: false },
        { x: 52,  y: -240, h: 48, color: '#38bdf8', hero: false }
      ];

      const isLit = state.phase === 'celebrating';
      const isCountdown = state.phase === 'countdown';

      candleOffsets.forEach((c, idx) => {
        // Candle stick
        ctx.fillStyle = c.color;
        this._roundRect(ctx, c.x - 5.5, c.y - c.h, 11, c.h, 4);
        ctx.fill();

        // Diagonal stripe
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.fillRect(c.x - 5.5, c.y - c.h * 0.65, 11, 6);
        ctx.fillRect(c.x - 5.5, c.y - c.h * 0.32, 11, 6);

        // Wick
        const wickTopY = c.y - c.h - 9;
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(c.x, c.y - c.h);
        ctx.lineTo(c.x, wickTopY);
        ctx.stroke();

        if (isLit) {
          this._drawCandleFlame(ctx, c.x, wickTopY - 2, c.hero ? 1.35 : 1.0, idx);
        } else {
          // Anticipatory magic fairy sparkles floating around unlit wicks
          const sparkAmt = isCountdown ? 1 : energyRatio;
          if (sparkAmt > 0.1) {
            const orbitX = c.x + Math.sin(this.time * 4.5 + idx * 1.4) * (6 + sparkAmt * 6);
            const orbitY = wickTopY - 6 - Math.abs(Math.cos(this.time * 3.5 + idx)) * (10 + sparkAmt * 12);
            ctx.fillStyle = isCountdown ? '#fef08a' : `rgba(253, 224, 71, ${0.35 + sparkAmt * 0.65})`;
            ctx.beginPath();
            ctx.arc(orbitX, orbitY, isCountdown ? 4.2 : 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
          if (isCountdown) {
            ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
            ctx.beginPath();
            ctx.arc(c.x, wickTopY, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      });

      ctx.restore();
    }

    _drawCakeTier(ctx, x, y, w, h, bodyColor, icingColor) {
      ctx.fillStyle = bodyColor;
      this._roundRect(ctx, x, y, w, h, 14);
      ctx.fill();

      // Glossy frosting cap with rounded drips
      ctx.fillStyle = icingColor;
      this._roundRect(ctx, x - 2, y, w + 4, 18, 9);
      ctx.fill();

      const dripCount = Math.floor(w / 28);
      const step = w / dripCount;
      for (let i = 0; i < dripCount; i++) {
        const dx = x + step * (i + 0.5);
        const dropH = 11 + ((i * 7) % 10);
        ctx.beginPath();
        ctx.arc(dx, y + 16 + dropH * 0.35, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Colorful sprinkles
      const sprinkles = ['#fde047', '#38bdf8', '#fb7185', '#4ade80'];
      for (let i = 1; i < dripCount; i++) {
        ctx.fillStyle = sprinkles[i % sprinkles.length];
        ctx.fillRect(x + i * step - 4, y + 7, 7, 3);
      }
    }

    _drawCandleFlame(ctx, x, y, scale, idx) {
      const sway = Math.sin(this.time * 11 + idx * 1.7) * 2.5;
      const pulse = 0.92 + 0.14 * Math.sin(this.time * 15 + idx);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale * pulse, scale * pulse);

      // Warm radial halo
      const halo = ctx.createRadialGradient(0, -12, 2, 0, -12, 34);
      halo.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      halo.addColorStop(0.5, 'rgba(251, 146, 60, 0.25)');
      halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, -12, 34, 0, Math.PI * 2);
      ctx.fill();

      // Outer flame teardrop
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(10, -8, sway, -28);
      ctx.quadraticCurveTo(-10, -8, 0, 2);
      ctx.fill();

      // Inner yellow-white flame
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(5.5, -7, sway * 0.6, -18);
      ctx.quadraticCurveTo(-5.5, -7, 0, 0);
      ctx.fill();

      ctx.restore();
    }

    _drawPartyGarland(ctx, w, h, energyRatio, state) {
      const sagY = h * 0.14;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.08);
      ctx.quadraticCurveTo(w * 0.5, sagY + 34, w, h * 0.08);
      ctx.stroke();

      const count = 14;
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const inv = 1 - t;
        const bx = inv * inv * 0 + 2 * inv * t * (w * 0.5) + t * t * w;
        const by = inv * inv * (h * 0.08) + 2 * inv * t * (sagY + 34) + t * t * (h * 0.08);

        // Triangular bunting flag
        ctx.fillStyle = this.buntingColors[i % this.buntingColors.length];
        ctx.beginPath();
        ctx.moveTo(bx - 13, by);
        ctx.lineTo(bx + 13, by);
        ctx.lineTo(bx, by + 24);
        ctx.closePath();
        ctx.fill();

        // String fairy bulb lights up progressively with energy
        const bulbThreshold = i / count;
        const isBulbOn = state.phase === 'celebrating' || energyRatio >= bulbThreshold * 0.92;
        if (isBulbOn) {
          const glowColor = this.buntingColors[(i + 2) % this.buntingColors.length];
          ctx.fillStyle = glowColor;
          ctx.shadowColor = glowColor;
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.arc(bx, by + 2, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
      ctx.restore();
    }

    _drawSharedParticles(ctx) {
      // Smoke
      for (let i = 0; i < this.smoke.length; i++) {
        const s = this.smoke[i];
        const alpha = (1 - s.life / s.maxLife) * 0.58;
        ctx.fillStyle = `rgba(241, 245, 249, ${alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Energy Orbs
      if (this.orbs.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.orbs.length; i++) {
          const o = this.orbs[i];
          const alpha = 1 - Math.pow(o.progress, 3);
          ctx.fillStyle = o.color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = alpha * 0.35;
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.radius * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Sparks
      for (let i = 0; i < this.sparks.length; i++) {
        const p = this.sparks[i];
        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Fireworks
      for (let i = 0; i < this.fireworks.length; i++) {
        const f = this.fireworks[i];
        const alpha = 1 - f.life / f.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Balloons
      for (let i = 0; i < this.balloons.length; i++) {
        const b = this.balloons[i];
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, b.r * 1.15);
        ctx.quadraticCurveTo(6, b.r * 1.6, -2, b.r * 2.2);
        ctx.stroke();

        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, b.r * 0.88, b.r * 1.12, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.ellipse(-b.r * 0.28, -b.r * 0.35, b.r * 0.16, b.r * 0.32, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Confetti
      for (let i = 0; i < this.confetti.length; i++) {
        const c = this.confetti[i];
        const alpha = clamp(1 - (c.life / c.maxLife) * 0.45, 0, 1);
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
        ctx.restore();
      }

      // Milestone Toasts
      for (let i = 0; i < this.toasts.length; i++) {
        const m = this.toasts[i];
        const p = m.life / m.maxLife;
        const alpha = p < 0.2 ? p / 0.2 : clamp(1 - (p - 0.55) / 0.45, 0, 1);
        const scale = p < 0.2 ? lerp(0.7, 1.08, p / 0.2) : 1;

        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.scale(scale, scale);
        ctx.globalAlpha = alpha;
        ctx.font = '900 32px "Jua", "Noto Sans KR", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 7;
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeText(m.text, 0, 0);
        ctx.fillStyle = '#fde047';
        ctx.fillText(m.text, 0, 0);
        ctx.restore();
      }
    }

    _roundRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
    }
  }

  JumpEnergy.SceneRenderer = SceneRenderer;
})(window);
