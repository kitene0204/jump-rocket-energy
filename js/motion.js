(function (global) {
  'use strict';

  const JumpEnergy = (global.JumpEnergy = global.JumpEnergy || {});

  const SAMPLE_W = 160;
  const SAMPLE_H = 120;
  const GRID_COLS = 16;
  const GRID_ROWS = 12;

  class MotionDetector {
    constructor(previewCanvas) {
      this.previewCanvas = previewCanvas;
      this.previewCtx = previewCanvas ? previewCanvas.getContext('2d') : null;

      this.video = document.createElement('video');
      this.video.playsInline = true;
      this.video.muted = true;
      this.video.autoplay = true;

      this.offscreen = document.createElement('canvas');
      this.offscreen.width = SAMPLE_W;
      this.offscreen.height = SAMPLE_H;
      this.offCtx = this.offscreen.getContext('2d', { willReadFrequently: true });

      this.prevLuma = null;
      this.currLuma = new Uint8Array(SAMPLE_W * SAMPLE_H);
      this.grid = new Float32Array(GRID_COLS * GRID_ROWS);
      this.hotCells = [];

      this.stream = null;
      this.deviceId = '';
      this.isRunning = false;
      this.errorMessage = '';

      this.lastVideoTime = -1;
      this.lastFreshFrameMs = 0;
      this.rawRatio = 0;
      this.smoothedPower = 0;
      this.activeCount = 0;
    }

    async listVideoDevices() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
        return [];
      }
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        return devices.filter((d) => d.kind === 'videoinput');
      } catch (_err) {
        return [];
      }
    }

    async start(deviceId) {
      this.stop();
      this.errorMessage = '';

      if (!global.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
        this.errorMessage =
          '보안 주소(localhost 또는 HTTPS)에서 열어야 카메라가 켜집니다. 지금은 터치·스페이스바로 놀 수 있어요!';
        return { ok: false, error: this.errorMessage };
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        this.errorMessage =
          '이 브라우저에서는 카메라를 지원하지 않습니다. 화면 터치나 체험 점프로 놀아 보세요!';
        return { ok: false, error: this.errorMessage };
      }

      const targetId = deviceId !== undefined ? deviceId : this.deviceId;
      const videoConstraints = {
        width: { ideal: 640 },
        height: { ideal: 480 }
      };
      if (targetId) {
        videoConstraints.deviceId = { exact: targetId };
      } else {
        videoConstraints.facingMode = 'user';
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: false
        });
        this.stream = stream;
        this.deviceId = targetId || '';
        this.video.srcObject = stream;
        await this.video.play();

        this.prevLuma = null;
        this.lastVideoTime = -1;
        this.lastFreshFrameMs = performance.now();
        this.isRunning = true;
        return { ok: true };
      } catch (err) {
        this.errorMessage = this._translateError(err);
        this.isRunning = false;
        return { ok: false, error: this.errorMessage };
      }
    }

    _translateError(err) {
      const name = err && err.name ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        return '카메라 권한이 거부되었어요. 브라우저 주소창 왼쪽 아이콘에서 카메라를 허용하거나 터치 점프로 놀아 보세요!';
      }
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        return '연결된 카메라를 찾지 못했어요. 화면을 톡톡 터치하거나 체험 점프를 켜 보세요!';
      }
      if (name === 'NotReadableError' || name === 'TrackStartError') {
        return '다른 프로그램이 카메라를 사용 중이에요. 화면 터치나 체험 점프로 바로 놀 수 있어요!';
      }
      return '카메라를 켤 수 없어요. 터치 점프나 스페이스바로 바로 참여할 수 있습니다!';
    }

    stop() {
      if (this.stream) {
        this.stream.getTracks().forEach((track) => track.stop());
      }
      this.stream = null;
      this.video.srcObject = null;
      this.isRunning = false;
      this.prevLuma = null;
      this.rawRatio = 0;
      this.smoothedPower = 0;
      this.hotCells = [];
      this.grid.fill(0);
    }

    analyze(options) {
      const opts = options || {};
      const pixelThreshold = opts.pixelThreshold || 24;
      const showSparkle = opts.showSparkle !== false;
      const nowMs = performance.now();

      if (!this.isRunning || this.video.readyState < 2 || this.video.videoWidth === 0) {
        this.rawRatio = 0;
        this.smoothedPower *= 0.85;
        return this._snapshot();
      }

      const videoTime = this.video.currentTime;
      const isNewVideoFrame = videoTime !== this.lastVideoTime;

      if (isNewVideoFrame) {
        this.lastVideoTime = videoTime;
        this.lastFreshFrameMs = nowMs;
        this._processVideoFrame(pixelThreshold);
      } else if (nowMs - this.lastFreshFrameMs > 140) {
        // Stale video stream decays gracefully
        this.rawRatio *= 0.86;
        this.smoothedPower *= 0.86;
      }

      this._renderPreview(showSparkle);
      return this._snapshot();
    }

    _processVideoFrame(pixelThreshold) {
      this.offCtx.drawImage(this.video, 0, 0, SAMPLE_W, SAMPLE_H);
      const frameData = this.offCtx.getImageData(0, 0, SAMPLE_W, SAMPLE_H).data;
      const totalPixels = SAMPLE_W * SAMPLE_H;

      let deltaSum = 0;
      for (let i = 0, p = 0; i < totalPixels; i++, p += 4) {
        const y = (frameData[p] * 77 + frameData[p + 1] * 150 + frameData[p + 2] * 29) >> 8;
        this.currLuma[i] = y;
        if (this.prevLuma) {
          deltaSum += y - this.prevLuma[i];
        }
      }

      if (!this.prevLuma) {
        this.prevLuma = new Uint8Array(this.currLuma);
        this.rawRatio = 0;
        this.activeCount = 0;
        this.hotCells = [];
        return;
      }

      // Subtract global brightness drift (auto-exposure / ceiling lamp flicker)
      const meanDelta = deltaSum / totalPixels;
      const cellCounts = new Uint16Array(GRID_COLS * GRID_ROWS);
      let active = 0;

      for (let py = 0; py < SAMPLE_H; py++) {
        const gy = Math.floor((py / SAMPLE_H) * GRID_ROWS);
        const rowOffset = py * SAMPLE_W;
        for (let px = 0; px < SAMPLE_W; px++) {
          const idx = rowOffset + px;
          const diff = Math.abs(this.currLuma[idx] - this.prevLuma[idx] - meanDelta);
          if (diff > pixelThreshold) {
            active++;
            // Mirror X so cell coordinates match mirrored camera view
            const mirroredCol = GRID_COLS - 1 - Math.floor((px / SAMPLE_W) * GRID_COLS);
            cellCounts[gy * GRID_COLS + mirroredCol]++;
          }
        }
      }

      this.prevLuma.set(this.currLuma);

      const pixelsPerCell = (SAMPLE_W / GRID_COLS) * (SAMPLE_H / GRID_ROWS);
      const nextHot = [];
      for (let gy = 0; gy < GRID_ROWS; gy++) {
        for (let gx = 0; gx < GRID_COLS; gx++) {
          const gIdx = gy * GRID_COLS + gx;
          const strength = Math.min(1, cellCounts[gIdx] / (pixelsPerCell * 0.42));
          this.grid[gIdx] = this.grid[gIdx] * 0.45 + strength * 0.55;
          if (this.grid[gIdx] > 0.16) {
            nextHot.push({
              nx: (gx + 0.5) / GRID_COLS,
              ny: (gy + 0.5) / GRID_ROWS,
              strength: this.grid[gIdx]
            });
          }
        }
      }

      this.hotCells = nextHot;
      this.activeCount = active;
      this.rawRatio = active / totalPixels;
      this.smoothedPower = this.smoothedPower * 0.62 + this.rawRatio * 0.38;
    }

    _renderPreview(showSparkle) {
      if (!this.previewCtx || !this.previewCanvas) return;
      const ctx = this.previewCtx;
      const w = this.previewCanvas.width;
      const h = this.previewCanvas.height;

      ctx.save();
      ctx.clearRect(0, 0, w, h);
      // Mirror horizontally for intuitive classroom viewing
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(this.video, 0, 0, w, h);
      ctx.restore();

      if (!showSparkle || this.hotCells.length === 0) return;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.hotCells.length; i++) {
        const cell = this.hotCells[i];
        const cx = cell.nx * w;
        const cy = cell.ny * h;
        const radius = 10 + cell.strength * 14;
        const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, radius);
        grad.addColorStop(0, `rgba(253, 224, 71, ${0.58 * cell.strength})`);
        grad.addColorStop(0.55, `rgba(56, 189, 248, ${0.32 * cell.strength})`);
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _snapshot() {
      return {
        isRunning: this.isRunning,
        rawRatio: this.rawRatio,
        smoothedPower: this.smoothedPower,
        activeCount: this.activeCount,
        hotCells: this.hotCells,
        grid: this.grid
      };
    }
  }

  MotionDetector.GRID_COLS = GRID_COLS;
  MotionDetector.GRID_ROWS = GRID_ROWS;
  JumpEnergy.MotionDetector = MotionDetector;
})(window);
