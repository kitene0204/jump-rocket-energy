(function (global) {
  'use strict';

  const JumpEnergy = (global.JumpEnergy = global.JumpEnergy || {});

  const PRESETS = {
    small: { sensitivity: 1.5, noiseFloor: 0.008, pixelThreshold: 20 },
    medium: { sensitivity: 1.0, noiseFloor: 0.014, pixelThreshold: 24 },
    large: { sensitivity: 0.7, noiseFloor: 0.022, pixelThreshold: 28 }
  };

  const SPEEDS = {
    fast: 38,
    normal: 22,
    slow: 13
  };

  const MILESTONES = [25, 50, 75, 90];

  function $(id) {
    return document.getElementById(id);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function initApp() {
    const dom = {
      sceneCanvas: $('sceneCanvas'),
      btnThemeRocket: $('btnThemeRocket'),
      btnThemeCake: $('btnThemeCake'),
      missionBadge: $('missionBadge'),
      missionText: $('missionText'),
      btnSound: $('btnSound'),
      soundIcon: $('soundIcon'),
      soundLabel: $('soundLabel'),
      btnCameraView: $('btnCameraView'),
      cameraViewLabel: $('cameraViewLabel'),
      btnDemo: $('btnDemo'),
      demoLabel: $('demoLabel'),
      btnSettings: $('btnSettings'),
      btnReset: $('btnReset'),
      btnFullscreen: $('btnFullscreen'),

      energyGaugeWrap: $('energyGaugeWrap'),
      gaugeFill: $('gaugeFill'),
      gaugeLiquidShine: $('gaugeLiquidShine'),
      gaugePercent: $('gaugePercent'),
      gaugeSubLabel: $('gaugeSubLabel'),

      cameraCard: $('cameraCard'),
      cameraPreviewCanvas: $('cameraPreviewCanvas'),
      cameraStatusBadge: $('cameraStatusBadge'),
      motionLevelText: $('motionLevelText'),
      cameraMeterFill: $('cameraMeterFill'),
      cameraFallbackCta: $('cameraFallbackCta'),
      cameraErrorText: $('cameraErrorText'),
      btnRetryCamera: $('btnRetryCamera'),
      btnTapJump: $('btnTapJump'),

      stageTapHint: $('stageTapHint'),
      countdownOverlay: $('countdownOverlay'),
      countdownNumber: $('countdownNumber'),
      countdownHint: $('countdownHint'),

      celebrationOverlay: $('celebrationOverlay'),
      celebrationEmoji: $('celebrationEmoji'),
      celebrationTitle: $('celebrationTitle'),
      celebrationSubtitle: $('celebrationSubtitle'),
      celebrationStats: $('celebrationStats'),
      btnPlayAgain: $('btnPlayAgain'),
      btnSwitchTheme: $('btnSwitchTheme'),

      welcomeOverlay: $('welcomeOverlay'),
      btnStartCamera: $('btnStartCamera'),
      btnStartNoCamera: $('btnStartNoCamera'),
      welcomeErrorNote: $('welcomeErrorNote'),

      settingsBackdrop: $('settingsBackdrop'),
      settingsDrawer: $('settingsDrawer'),
      btnCloseSettings: $('btnCloseSettings'),
      cameraSelect: $('cameraSelect'),
      btnSettingsRetryCamera: $('btnSettingsRetryCamera'),
      settingsCameraStatus: $('settingsCameraStatus'),
      presetSmall: $('presetSmall'),
      presetMedium: $('presetMedium'),
      presetLarge: $('presetLarge'),
      sensitivitySlider: $('sensitivitySlider'),
      sensitivityValue: $('sensitivityValue'),
      settingsMeterFill: $('settingsMeterFill'),
      speedFast: $('speedFast'),
      speedNormal: $('speedNormal'),
      speedSlow: $('speedSlow'),
      toggleDecay: $('toggleDecay'),
      toggleCountdown: $('toggleCountdown'),
      toggleSparkle: $('toggleSparkle'),
      btnSettingsReset: $('btnSettingsReset')
    };

    const audio = new JumpEnergy.AudioEngine();
    const detector = new JumpEnergy.MotionDetector(dom.cameraPreviewCanvas);
    const renderer = new JumpEnergy.SceneRenderer(dom.sceneCanvas);

    const state = {
      theme: 'rocket', // 'rocket' | 'cake'
      phase: 'charging', // 'charging' | 'countdown' | 'celebrating'
      energy: 0,
      motionPower: 0,
      cameraMode: 'corner', // 'corner' | 'background' | 'hidden'
      demoActive: false,
      preset: 'medium',
      speed: 'normal',
      sensitivity: PRESETS.medium.sensitivity,
      noiseFloor: PRESETS.medium.noiseFloor,
      pixelThreshold: PRESETS.medium.pixelThreshold,
      noDecay: true,
      countdownEnabled: true,
      showSparkle: true,

      manualImpulse: 0,
      orbSpawnAccum: 0,
      reachedMilestones: new Set(),
      roundStartMs: 0,
      roundElapsedSec: 0,
      countdownValue: 3,
      countdownTimer: 0,
      celebrateBannerTimeout: null,
      isDraggingCanvas: false,
      lastDragBurstMs: 0
    };

    function clearPendingTimers() {
      if (state.celebrateBannerTimeout) {
        clearTimeout(state.celebrateBannerTimeout);
        state.celebrateBannerTimeout = null;
      }
    }

    function setTheme(theme) {
      state.theme = theme === 'cake' ? 'cake' : 'rocket';
      document.body.classList.toggle('theme-rocket', state.theme === 'rocket');
      document.body.classList.toggle('theme-cake', state.theme === 'cake');
      dom.btnThemeRocket.classList.toggle('active', state.theme === 'rocket');
      dom.btnThemeCake.classList.toggle('active', state.theme === 'cake');

      if (state.phase === 'celebrating') {
        resetRound();
      } else {
        updateMissionText();
      }
    }

    function resetRound() {
      clearPendingTimers();
      state.phase = 'charging';
      state.energy = 0;
      state.motionPower = 0;
      state.manualImpulse = 0;
      state.reachedMilestones.clear();
      state.roundStartMs = 0;
      state.roundElapsedSec = 0;
      renderer.resetVisuals();

      dom.countdownOverlay.classList.add('hidden');
      dom.celebrationOverlay.classList.add('hidden');
      updateGaugeDOM();
      updateMissionText();
    }

    function applyPreset(presetKey) {
      const cfg = PRESETS[presetKey];
      if (!cfg) return;
      state.preset = presetKey;
      state.sensitivity = cfg.sensitivity;
      state.noiseFloor = cfg.noiseFloor;
      state.pixelThreshold = cfg.pixelThreshold;

      dom.sensitivitySlider.value = String(cfg.sensitivity);
      updateSensitivityLabel();

      [dom.presetSmall, dom.presetMedium, dom.presetLarge].forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.preset === presetKey);
      });
    }

    function applySpeed(speedKey) {
      if (!SPEEDS[speedKey]) return;
      state.speed = speedKey;
      [dom.speedFast, dom.speedNormal, dom.speedSlow].forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.speed === speedKey);
      });
    }

    function updateSensitivityLabel() {
      const val = Number(state.sensitivity);
      let tag = '보통';
      if (val >= 1.5) tag = '매우 민감';
      else if (val >= 1.15) tag = '민감';
      else if (val <= 0.7) tag = '차분하게';
      dom.sensitivityValue.textContent = `${tag} (${val.toFixed(1)}x)`;
    }

    function setCameraViewMode(mode) {
      state.cameraMode = mode;
      const labels = {
        corner: '코너',
        background: '전체 배경',
        hidden: '숨김'
      };
      dom.cameraViewLabel.textContent = labels[mode] || '코너';
      dom.cameraCard.classList.toggle('is-hidden', mode !== 'corner');
      dom.btnCameraView.classList.toggle('is-active', mode === 'background');
    }

    function cycleCameraViewMode() {
      const order = ['corner', 'background', 'hidden'];
      const next = order[(order.indexOf(state.cameraMode) + 1) % order.length];
      setCameraViewMode(next);
    }

    function updateCameraStatusUI(status, detail) {
      dom.cameraCard.classList.toggle('has-stream', status === 'live');
      dom.cameraStatusBadge.classList.remove('status-live', 'status-demo', 'status-error');

      if (status === 'live') {
        dom.cameraStatusBadge.textContent = '연결됨';
        dom.cameraStatusBadge.classList.add('status-live');
        dom.settingsCameraStatus.textContent = '카메라 상태: 실시간 움직임 감지 중';
      } else if (status === 'demo') {
        dom.cameraStatusBadge.textContent = '체험 모드';
        dom.cameraStatusBadge.classList.add('status-demo');
        dom.settingsCameraStatus.textContent = '카메라 상태: 터치·자동 체험 모드';
      } else if (status === 'error') {
        dom.cameraStatusBadge.textContent = '카메라 없음';
        dom.cameraStatusBadge.classList.add('status-error');
        dom.cameraErrorText.textContent =
          detail || '카메라를 연결할 수 없어요. 화면을 터치하거나 스페이스바로 놀 수 있어요!';
        dom.settingsCameraStatus.textContent = `카메라 상태: ${detail || '연결 안 됨'}`;
      } else {
        dom.cameraStatusBadge.textContent = '대기 중';
        dom.settingsCameraStatus.textContent = '카메라 상태: 대기 중';
      }
    }

    async function populateCameraList() {
      const devices = await detector.listVideoDevices();
      const prevValue = dom.cameraSelect.value;
      dom.cameraSelect.innerHTML = '<option value="">기본 카메라 자동 선택</option>';
      devices.forEach((device, idx) => {
        const option = document.createElement('option');
        option.value = device.deviceId;
        option.textContent = device.label || `카메라 ${idx + 1}`;
        dom.cameraSelect.appendChild(option);
      });
      if (prevValue && devices.some((d) => d.deviceId === prevValue)) {
        dom.cameraSelect.value = prevValue;
      }
    }

    async function connectCamera(deviceId) {
      updateCameraStatusUI('idle');
      const res = await detector.start(deviceId);
      if (res.ok) {
        updateCameraStatusUI('live');
        await populateCameraList();
        if (deviceId) dom.cameraSelect.value = deviceId;
        return true;
      }
      updateCameraStatusUI('error', res.error);
      return false;
    }

    function toggleDemoMode(forceValue) {
      audio.unlock();
      state.demoActive = typeof forceValue === 'boolean' ? forceValue : !state.demoActive;
      dom.btnDemo.classList.toggle('is-active', state.demoActive);
      dom.demoLabel.textContent = state.demoActive ? '체험 중' : '체험 점프';
      if (state.demoActive && !detector.isRunning) {
        updateCameraStatusUI('demo');
      } else if (!state.demoActive && !detector.isRunning) {
        updateCameraStatusUI('idle');
      }
    }

    function injectManualJump(clientX, clientY, boostAmount) {
      audio.unlock();
      if (state.phase !== 'charging') return;

      if (!state.roundStartMs) {
        state.roundStartMs = performance.now();
      }
      const boost = boostAmount || 6.5;
      state.energy = clamp(state.energy + boost, 0, 100);
      state.manualImpulse = Math.min(1, state.manualImpulse + 0.65);
      renderer.triggerBounce(0.35);

      const x = typeof clientX === 'number' ? clientX : renderer.width * (0.35 + Math.random() * 0.3);
      const y = typeof clientY === 'number' ? clientY : renderer.height * 0.78;
      for (let i = 0; i < 4; i++) {
        renderer.spawnEnergyOrb(
          x + (Math.random() - 0.5) * 44,
          y + (Math.random() - 0.5) * 30,
          state.theme
        );
      }

      audio.playEnergyBlip(state.energy / 100, 0.8);
      checkMilestonesAndCompletion();
    }

    function checkMilestonesAndCompletion() {
      for (let i = 0; i < MILESTONES.length; i++) {
        const m = MILESTONES[i];
        if (state.energy >= m && !state.reachedMilestones.has(m)) {
          state.reachedMilestones.add(m);
          audio.playMilestone(m);
          renderer.spawnMilestoneToast(m);
        }
      }

      if (state.energy >= 100 && state.phase === 'charging') {
        state.energy = 100;
        if (state.roundStartMs) {
          state.roundElapsedSec = Math.max(1, Math.round((performance.now() - state.roundStartMs) / 1000));
        } else {
          state.roundElapsedSec = 1;
        }
        if (state.demoActive) {
          toggleDemoMode(false);
        }

        if (state.countdownEnabled) {
          startCountdown();
        } else {
          enterCelebration();
        }
      }
    }

    function startCountdown() {
      state.phase = 'countdown';
      state.countdownValue = 3;
      state.countdownTimer = 0.75;
      dom.countdownNumber.textContent = '3';
      dom.countdownHint.textContent =
        state.theme === 'rocket' ? '로켓 발사 카운트다운! 크게 외쳐요!' : '촛불 마법 시작! 다 같이 세어 봐요!';
      dom.countdownOverlay.classList.remove('hidden');
      audio.playCountdownBeep(3);
      updateMissionText();
    }

    function enterCelebration() {
      state.phase = 'celebrating';
      dom.countdownOverlay.classList.add('hidden');
      updateMissionText();

      if (state.theme === 'rocket') {
        renderer.triggerRocketLaunchEffects();
        audio.playRocketLaunch();
        dom.celebrationEmoji.textContent = '🚀';
        dom.celebrationTitle.textContent = '우주 발사 대성공!';
        dom.celebrationSubtitle.textContent = '우리 반 친구들이 힘을 모아 로켓을 우주로 보냈어요!';
        dom.btnSwitchTheme.querySelector('span').textContent = '🎂 케이크 모드로 바꾸기';
      } else {
        renderer.triggerCakeCelebrationEffects();
        audio.playCakeCelebration();
        dom.celebrationEmoji.textContent = '🎂';
        dom.celebrationTitle.textContent = '촛불이 환하게 켜졌어요!';
        dom.celebrationSubtitle.textContent = '반 친구들의 협동 점프로 생일 케이크가 반짝여요!';
        dom.btnSwitchTheme.querySelector('span').textContent = '🚀 로켓 모드로 바꾸기';
      }

      dom.celebrationStats.textContent = `우리 반 협동 기록: ${state.roundElapsedSec}초 만에 100% 완성!`;

      clearPendingTimers();
      state.celebrateBannerTimeout = setTimeout(() => {
        if (state.phase === 'celebrating') {
          dom.celebrationOverlay.classList.remove('hidden');
        }
      }, 1050);
    }

    function updateMissionText() {
      if (state.phase === 'celebrating') {
        dom.missionText.textContent =
          state.theme === 'rocket' ? '🎉 와아! 로켓이 우주로 날아갔어요!' : '🎉 짜잔! 7개의 촛불이 모두 켜졌어요!';
        dom.missionBadge.classList.add('is-hyped');
        return;
      }

      if (state.phase === 'countdown') {
        dom.missionText.textContent =
          state.theme === 'rocket' ? '🔥 발사 직전! 3, 2, 1!' : '✨ 불이 켜지기 직전! 3, 2, 1!';
        dom.missionBadge.classList.add('is-hyped');
        return;
      }

      const p = state.energy;
      const activeMove = state.motionPower > 0.22;
      dom.missionBadge.classList.toggle('is-hyped', activeMove);

      if (p < 20) {
        dom.missionText.textContent =
          state.theme === 'rocket'
            ? '다 같이 점프! 팔을 흔들어 로켓 에너지를 모아요!'
            : '다 같이 점프! 신나게 움직여 촛불 마법을 모아요!';
      } else if (p < 50) {
        dom.missionText.textContent = activeMove
          ? '우와! 에너지가 쑥쑥 올라가고 있어요!'
          : '좋아요! 팔을 높이 흔들며 계속 뛰어요!';
      } else if (p < 80) {
        dom.missionText.textContent = '절반 넘었어요! 우리 반 모두 화이팅!';
      } else {
        dom.missionText.textContent = '거의 다 찼어요!! 마지막 힘껏 점프 점프!!';
      }
    }

    function updateGaugeDOM() {
      const pct = Math.round(state.energy);
      dom.gaugeFill.style.height = `${clamp(state.energy, 0, 100).toFixed(1)}%`;
      dom.gaugePercent.textContent = `${pct}%`;

      dom.gaugeFill.classList.remove('level-mid', 'level-high', 'level-full');
      if (pct >= 100) {
        dom.gaugeFill.classList.add('level-full');
        dom.gaugeSubLabel.textContent = '100% 완성!';
      } else if (pct >= 75) {
        dom.gaugeFill.classList.add('level-high');
        dom.gaugeSubLabel.textContent = '발사 임박!';
      } else if (pct >= 35) {
        dom.gaugeFill.classList.add('level-mid');
        dom.gaugeSubLabel.textContent = '파워 충전 중!';
      } else {
        dom.gaugeSubLabel.textContent = pct > 0 ? '모으는 중!' : '점프 준비!';
      }

      dom.energyGaugeWrap.classList.toggle('is-charging', state.motionPower > 0.16);
    }

    function updateMotionMeters(power) {
      const pct = Math.round(clamp(power * 100, 0, 100));
      dom.cameraMeterFill.style.width = `${pct}%`;
      dom.settingsMeterFill.style.width = `${pct}%`;

      if (pct >= 65) dom.motionLevelText.textContent = '최고 파워!! 🔥';
      else if (pct >= 30) dom.motionLevelText.textContent = '신나요! ⚡';
      else if (pct >= 10) dom.motionLevelText.textContent = '살랑살랑 ✨';
      else dom.motionLevelText.textContent = '조용해요';
    }

    function openSettings(open) {
      const show = Boolean(open);
      dom.settingsBackdrop.classList.toggle('hidden', !show);
      dom.settingsDrawer.classList.toggle('hidden', !show);
    }

    function toggleFullscreen() {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }

    // =========================================
    // Event Listeners
    // =========================================
    dom.btnThemeRocket.addEventListener('click', () => {
      audio.unlock();
      setTheme('rocket');
    });

    dom.btnThemeCake.addEventListener('click', () => {
      audio.unlock();
      setTheme('cake');
    });

    dom.btnSound.addEventListener('click', () => {
      audio.unlock();
      const nextMuted = !audio.isMuted();
      audio.setMuted(nextMuted);
      dom.soundIcon.textContent = nextMuted ? '🔇' : '🔊';
      dom.soundLabel.textContent = nextMuted ? '음소거' : '소리';
      dom.btnSound.classList.toggle('is-muted', nextMuted);
    });

    dom.btnCameraView.addEventListener('click', () => {
      audio.unlock();
      cycleCameraViewMode();
    });

    dom.btnDemo.addEventListener('click', () => {
      toggleDemoMode();
    });

    dom.btnReset.addEventListener('click', () => {
      audio.unlock();
      resetRound();
    });

    dom.btnFullscreen.addEventListener('click', toggleFullscreen);

    dom.btnSettings.addEventListener('click', () => openSettings(true));
    dom.btnCloseSettings.addEventListener('click', () => openSettings(false));
    dom.settingsBackdrop.addEventListener('click', () => openSettings(false));

    dom.btnStartCamera.addEventListener('click', async () => {
      audio.unlock();
      dom.welcomeOverlay.classList.add('hidden');
      const ok = await connectCamera();
      if (!ok) {
        dom.stageTapHint.textContent = '💡 카메라가 없을 땐 화면을 톡톡 터치하거나 🤖 체험 점프를 눌러 보세요!';
      }
    });

    dom.btnStartNoCamera.addEventListener('click', () => {
      audio.unlock();
      dom.welcomeOverlay.classList.add('hidden');
      updateCameraStatusUI('demo');
    });

    dom.btnRetryCamera.addEventListener('click', () => {
      audio.unlock();
      connectCamera(dom.cameraSelect.value || undefined);
    });

    dom.btnSettingsRetryCamera.addEventListener('click', () => {
      audio.unlock();
      connectCamera(dom.cameraSelect.value || undefined);
    });

    dom.cameraSelect.addEventListener('change', () => {
      if (detector.isRunning || dom.cameraSelect.value) {
        connectCamera(dom.cameraSelect.value);
      }
    });

    dom.btnTapJump.addEventListener('click', () => {
      injectManualJump(renderer.width * 0.72, renderer.height * 0.7, 7);
    });

    dom.btnPlayAgain.addEventListener('click', () => {
      audio.unlock();
      resetRound();
    });

    dom.btnSwitchTheme.addEventListener('click', () => {
      audio.unlock();
      setTheme(state.theme === 'rocket' ? 'cake' : 'rocket');
    });

    [dom.presetSmall, dom.presetMedium, dom.presetLarge].forEach((btn) => {
      btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
    });

    [dom.speedFast, dom.speedNormal, dom.speedSlow].forEach((btn) => {
      btn.addEventListener('click', () => applySpeed(btn.dataset.speed));
    });

    dom.sensitivitySlider.addEventListener('input', () => {
      state.sensitivity = parseFloat(dom.sensitivitySlider.value);
      updateSensitivityLabel();
    });

    dom.toggleDecay.addEventListener('change', () => {
      state.noDecay = dom.toggleDecay.checked;
    });

    dom.toggleCountdown.addEventListener('change', () => {
      state.countdownEnabled = dom.toggleCountdown.checked;
    });

    dom.toggleSparkle.addEventListener('change', () => {
      state.showSparkle = dom.toggleSparkle.checked;
    });

    dom.btnSettingsReset.addEventListener('click', () => {
      resetRound();
      openSettings(false);
    });

    // Interactive touch / click / drag on main stage
    dom.sceneCanvas.addEventListener('pointerdown', (e) => {
      state.isDraggingCanvas = true;
      injectManualJump(e.clientX, e.clientY, 6.5);
    });

    dom.sceneCanvas.addEventListener('pointermove', (e) => {
      if (!state.isDraggingCanvas) return;
      const now = performance.now();
      if (now - state.lastDragBurstMs > 90) {
        state.lastDragBurstMs = now;
        injectManualJump(e.clientX, e.clientY, 3.2);
      }
    });

    global.addEventListener('pointerup', () => {
      state.isDraggingCanvas = false;
    });

    // Keyboard shortcuts for teacher & classroom clicker
    global.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        injectManualJump(undefined, undefined, 6.8);
      } else if (e.key === '1') {
        setTheme('rocket');
      } else if (e.key === '2') {
        setTheme('cake');
      } else if (e.key === 'r' || e.key === 'R') {
        resetRound();
      } else if (e.key === 'd' || e.key === 'D') {
        toggleDemoMode();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'Escape') {
        openSettings(false);
      }
    });

    global.addEventListener('resize', () => {
      renderer.resize();
    });

    // =========================================
    // Main 60fps Animation Loop
    // =========================================
    let lastFrameMs = performance.now();

    function frame(nowMs) {
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      const motionInfo = detector.analyze({
        pixelThreshold: state.pixelThreshold,
        showSparkle: state.showSparkle
      });

      state.manualImpulse = Math.max(0, state.manualImpulse - dt * 2.4);

      // Compute combined motion power (camera + demo + manual taps)
      let cameraPower = 0;
      if (motionInfo.isRunning) {
        const net = Math.max(0, motionInfo.smoothedPower - state.noiseFloor);
        cameraPower = clamp(net * state.sensitivity * 11.5, 0, 1.35);
      }

      let demoPower = 0;
      if (state.demoActive && state.phase === 'charging') {
        demoPower = 0.38 + 0.24 * Math.sin(nowMs * 0.0065) + 0.12 * Math.sin(nowMs * 0.015);
      }

      const combinedPower = clamp(Math.max(cameraPower, demoPower) + state.manualImpulse * 0.85, 0, 1.35);
      state.motionPower = state.motionPower * 0.72 + combinedPower * 0.28;

      if (state.phase === 'charging') {
        const gainRate = SPEEDS[state.speed] || SPEEDS.normal;
        const activeSignal = Math.max(cameraPower, demoPower);

        if (activeSignal > 0.05) {
          if (!state.roundStartMs) {
            state.roundStartMs = nowMs;
          }
          state.energy = clamp(state.energy + activeSignal * gainRate * dt, 0, 100);
          audio.playEnergyBlip(state.energy / 100, activeSignal);

          // Spawn flying energy orbs from active camera cells or stage bottom
          state.orbSpawnAccum += activeSignal * dt * 18;
          while (state.orbSpawnAccum >= 1) {
            state.orbSpawnAccum -= 1;
            let sx = renderer.width * (0.28 + Math.random() * 0.44);
            let sy = renderer.height * 0.82;

            if (motionInfo.isRunning && motionInfo.hotCells.length > 0) {
              const cell =
                motionInfo.hotCells[Math.floor(Math.random() * motionInfo.hotCells.length)];
              if (state.cameraMode === 'background') {
                sx = cell.nx * renderer.width;
                sy = cell.ny * renderer.height;
              } else if (state.cameraMode === 'corner') {
                const rect = dom.cameraPreviewCanvas.getBoundingClientRect();
                if (rect.width > 0) {
                  sx = rect.left + cell.nx * rect.width;
                  sy = rect.top + cell.ny * rect.height;
                }
              }
            }
            renderer.spawnEnergyOrb(sx, sy, state.theme);
          }
        } else if (!state.noDecay && state.energy > 0 && state.manualImpulse <= 0.02) {
          state.energy = Math.max(0, state.energy - 3.6 * dt);
        }

        checkMilestonesAndCompletion();
        updateGaugeDOM();
        updateMissionText();
      } else if (state.phase === 'countdown') {
        state.countdownTimer -= dt;
        if (state.countdownTimer <= 0) {
          state.countdownValue -= 1;
          if (state.countdownValue >= 1) {
            state.countdownTimer = 0.75;
            dom.countdownNumber.textContent = String(state.countdownValue);
            audio.playCountdownBeep(state.countdownValue);
          } else {
            enterCelebration();
          }
        }
      }

      updateMotionMeters(state.motionPower);
      renderer.update(dt, state);
      renderer.render(state, motionInfo, detector);

      global.requestAnimationFrame(frame);
    }

    // Initialize UI defaults
    applyPreset('medium');
    applySpeed('normal');
    setCameraViewMode('corner');
    updateGaugeDOM();
    updateMissionText();
    global.requestAnimationFrame(frame);
  }

  document.addEventListener('DOMContentLoaded', initApp);
})(window);
