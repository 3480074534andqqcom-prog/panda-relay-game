(function () {
  'use strict';

  // ========== DOM ==========
  var canvas = document.getElementById('gameCanvas');
  var ctx = canvas.getContext('2d');
  var container = document.getElementById('gameContainer');
  var consecutiveEl = document.getElementById('consecutiveCount');
  var totalScoreEl = document.getElementById('totalScore');

  // ========== 配置 ==========
  var TARGET_CONSECUTIVE = 2;
  var RUN_SPEED = 280;
  var SWEEP_SPEED_BASE = 0.8;
  var SWEEP_SPEED_INC = 0.2;
  var RED_ZONE = 0.38;
  var YELLOW_ZONE = 0.65;
  var RELAY_ZONE_X = 0.72;
  var RELAY_TIMEOUT = 6000;
  var RESULT_TIME = 1800;
  var PREPARE_TIME = 1200;

  // ========== 工具函数 ==========
  function roundRect(x, y, w, h, r) {
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  // ========== 画布尺寸 ==========
  var W, H, cx, cy;

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * (window.devicePixelRatio || 1);
    canvas.height = H * (window.devicePixelRatio || 1);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(window.devicePixelRatio || 1, window.devicePixelRatio || 1);
    cx = W / 2;
    cy = H / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  // ========== 音效 ==========
  var audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  function playFailSound() {
    try {
      initAudio();
      var now = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.linearRampToValueAtTime(100, now + 0.5);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.5);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
    } catch (e) { /* 静默处理 */ }
  }

  function playCatchSound(perfect) {
    try {
      initAudio();
      var now = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = 'sine';
      if (perfect) {
        osc.frequency.setValueAtTime(523, now);
        osc.frequency.setValueAtTime(659, now + 0.08);
        osc.frequency.setValueAtTime(784, now + 0.16);
      } else {
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.setValueAtTime(350, now + 0.15);
      }
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.25);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } catch (e) { /* 静默处理 */ }
  }

  // ========== 游戏状态 ==========
  var STATE = { PREPARE: 'prepare', RUNNING: 'running', RELAY: 'relay', RESULT: 'result', VICTORY: 'victory', OVER: 'over' };
  var state, pandaX, sweetX, sweepPhase, sweepDir, sweepSpeed;
  var consecutive, totalScore, resultType, resultTimer, zoneTimer;
  var prepareTimer, danceTimer, failShake, trackScroll;
  var particles, lastTime, lastTapTime = 0;

  // ========== 粒子系统 ==========
  function spawnParticles(x, y, color, count) {
    for (var i = 0; i < count; i++) {
      var angle = Math.random() * Math.PI * 2;
      var speed = 60 + Math.random() * 180;
      particles.push({
        x: x, y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: 0.6 + Math.random() * 0.6,
        maxLife: 0.6 + Math.random() * 0.6,
        color: color,
        size: 2 + Math.random() * 4
      });
    }
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 200 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function drawParticles() {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ========== 重置 ==========
  function resetGame() {
    state = STATE.PREPARE;
    pandaX = -80;
    sweetX = W + 40;
    sweepPhase = 0;
    sweepDir = 1;
    sweepSpeed = SWEEP_SPEED_BASE;
    consecutive = 0;
    totalScore = 0;
    resultType = '';
    resultTimer = 0;
    zoneTimer = 0;
    prepareTimer = PREPARE_TIME / 1000;
    danceTimer = 0;
    failShake = 0;
    trackScroll = 0;
    particles = [];
    lastTime = 0;
    updateUI();
  }

  function resetRun() {
    state = STATE.PREPARE;
    pandaX = -80;
    sweetX = W + 40;
    sweepPhase = 0;
    sweepDir = 1;
    resultTimer = 0;
    zoneTimer = 0;
    prepareTimer = PREPARE_TIME / 1000;
    failShake = 0;
    particles = [];
    updateUI();
  }

  function updateUI() {
    consecutiveEl.textContent = consecutive;
    totalScoreEl.textContent = totalScore;
  }

  // ========== 绘制函数 ==========

  function drawTrack() {
    // 草地/场地背景
    var grad = ctx.createLinearGradient(0, cy - 80, 0, cy + 80);
    grad.addColorStop(0, '#1a1a1a');
    grad.addColorStop(0.5, '#2a2a2a');
    grad.addColorStop(1, '#1a1a1a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, cy - 80, W, 160);

    // 跑道表面
    var trackTop = cy - 30;
    var trackH = 60;
    ctx.fillStyle = '#333';
    ctx.fillRect(0, trackTop, W, trackH);

    // 跑道线（滚动）
    var laneCount = 4;
    for (var l = 0; l < laneCount; l++) {
      var laneY = trackTop + (trackH / (laneCount + 1)) * (l + 1);
      ctx.strokeStyle = '#555';
      ctx.lineWidth = 1;
      ctx.beginPath();
      var dashLen = 30;
      var gapLen = 20;
      var startX = -(trackScroll % (dashLen + gapLen));
      var x = startX;
      while (x < W) {
        ctx.moveTo(x, laneY);
        ctx.lineTo(x + dashLen, laneY);
        x += dashLen + gapLen;
      }
      ctx.stroke();
    }

    // 跑道边线
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.strokeRect(0, trackTop, W, trackH);

    // 接棒区标记
    var zoneX = W * RELAY_ZONE_X;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(zoneX - 30, trackTop, 120, trackH);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(zoneX - 30, trackTop);
    ctx.lineTo(zoneX - 30, trackTop + trackH);
    ctx.moveTo(zoneX + 90, trackTop);
    ctx.lineTo(zoneX + 90, trackTop + trackH);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawPanda(x) {
    var y = cy - 35;
    var bounce = state === STATE.RUNNING ? Math.sin(Date.now() / 150) * 3 : 0;

    ctx.save();
    ctx.translate(x, y + bounce);

    // 身体 — 篮球服（无袖）
    ctx.fillStyle = '#fff';
    ctx.fillRect(-18, -5, 36, 40);

    // 球衣号码 23
    ctx.fillStyle = '#000';
    ctx.font = 'bold 16px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('23', 0, 22);

    // 球衣条纹
    ctx.fillStyle = '#000';
    ctx.fillRect(-18, -5, 36, 3);
    ctx.fillRect(-18, 32, 36, 3);

    // 头 — 白色圆
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, -22, 18, 0, Math.PI * 2);
    ctx.fill();

    // 耳朵
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(-14, -36, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(14, -36, 8, 0, Math.PI * 2);
    ctx.fill();

    // 眼圈
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(-7, -22, 7, 9, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(7, -22, 7, 9, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // 眼白
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-6, -23, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(6, -23, 3, 0, Math.PI * 2);
    ctx.fill();

    // 鼻子
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(0, -16, 3, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 腿
    ctx.fillStyle = '#000';
    ctx.fillRect(-14, 35, 10, 12);
    ctx.fillRect(4, 35, 10, 12);

    // 手臂（跑动时摆动）
    var armSwing = state === STATE.RUNNING ? Math.sin(Date.now() / 120) * 15 : 0;
    ctx.fillStyle = '#000';
    ctx.save();
    ctx.translate(-20, -2);
    ctx.rotate(-0.3 + armSwing * 0.02);
    ctx.fillRect(-4, 0, 8, 22);
    ctx.restore();
    ctx.save();
    ctx.translate(20, -2);
    ctx.rotate(0.3 - armSwing * 0.02);
    ctx.fillRect(-4, 0, 8, 22);
    ctx.restore();

    // 🏀 篮球
    ctx.font = '16px sans-serif';
    ctx.fillText('🏀', 0, -38);

    ctx.restore();
  }

  function drawSweetPotato(x) {
    var y = cy - 20;

    ctx.save();
    ctx.translate(x, y);

    // 番薯身体
    ctx.fillStyle = '#8B4513';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 24, 0.1, 0, Math.PI * 2);
    ctx.fill();

    // 纹理
    ctx.fillStyle = '#A0522D';
    ctx.beginPath();
    ctx.ellipse(3, -8, 5, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // 眼睛
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(-5, -4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(7, -4, 5, 0, Math.PI * 2);
    ctx.fill();

    // 瞳孔
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(-4, -4, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(8, -4, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 微笑
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(1, 3, 6, 0.2, Math.PI - 0.2);
    ctx.stroke();

    // 小手臂
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(-18, -6, 8, 4);
    ctx.fillRect(12, -6, 8, 4);

    // 小红帽/头巾
    ctx.fillStyle = '#cc3333';
    ctx.beginPath();
    ctx.arc(0, -20, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-4, -28, 8, 10);

    ctx.restore();
  }

  function drawProgressBar() {
    var barW = W * 0.82;
    var barH = 36;
    var barX = (W - barW) / 2;
    var barY = H * 0.78;

    // 背景
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(barX - 6, barY - 40, barW + 12, barH + 52);

    // 提示文字
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔥 点击接棒！', cx, barY - 18);

    // 进度条背景
    ctx.fillStyle = '#222';
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 2;
    ctx.beginPath();
    roundRect(barX, barY, barW, barH, 8);
    ctx.fill();
    ctx.stroke();

    // 三色区域
    var redW = barW * RED_ZONE;
    var yellowW = barW * (YELLOW_ZONE - RED_ZONE);
    var greenW = barW * (1 - YELLOW_ZONE);

    // 红色区
    ctx.fillStyle = '#FF4444';
    ctx.beginPath();
    roundRect(barX + 2, barY + 2, redW - 2, barH - 4, [6, 0, 0, 6]);
    ctx.fill();

    // 黄色区
    ctx.fillStyle = '#FFD700';
    ctx.fillRect(barX + redW, barY + 2, yellowW, barH - 4);

    // 绿色区
    ctx.fillStyle = '#00CC66';
    ctx.beginPath();
    roundRect(barX + redW + yellowW, barY + 2, greenW - 2, barH - 4, [0, 6, 6, 0]);
    ctx.fill();

    // 分区线
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(barX + redW, barY);
    ctx.lineTo(barX + redW, barY + barH);
    ctx.moveTo(barX + redW + yellowW, barY);
    ctx.lineTo(barX + redW + yellowW, barY + barH);
    ctx.stroke();

    // 当前指示器 — 篮球
    var indicatorX = barX + sweepPhase * barW;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(indicatorX, barY + barH / 2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();

    // 篮球纹理
    ctx.fillStyle = '#000';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏀', indicatorX, barY + barH / 2 + 1);

    // 外发光
    ctx.shadowColor = '#fff';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(indicatorX, barY + barH / 2, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  function drawResult() {
    var alpha = Math.min(1, resultTimer / 0.3);
    ctx.globalAlpha = alpha;

    var textY = H * 0.55;
    var icon, text, color;

    if (resultType === 'perfect') {
      icon = '⚡';
      text = '完美接棒！';
      color = '#00CC66';
    } else if (resultType === 'weak') {
      icon = '🤝';
      text = '勉强接棒';
      color = '#FFD700';
    } else {
      icon = '💥';
      text = '接棒失败';
      color = '#FF4444';
    }

    // 背景
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, textY - 60, W, 120);

    ctx.fillStyle = color;
    ctx.font = '40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(icon, cx, textY - 10);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 26px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(text, cx, textY + 35);

    ctx.globalAlpha = 1;
  }

  function drawVictory() {
    var bounce1 = Math.sin(danceTimer * 6) * 20;
    var bounce2 = Math.sin(danceTimer * 6 + 1) * 20;
    var rot1 = Math.sin(danceTimer * 5) * 0.2;
    var rot2 = Math.sin(danceTimer * 5 + 1) * 0.2;

    // 背景变亮
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, W, H);

    // 文字
    ctx.fillStyle = '#00CC66';
    ctx.font = 'bold 32px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎉 你过关了小糖豆！', cx, H * 0.25);

    // 熊猫跳舞
    ctx.save();
    ctx.translate(cx - 50, cy + bounce1);
    ctx.rotate(rot1);
    ctx.font = '80px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🐼', 0, 0);
    ctx.restore();

    // 番薯跳舞
    ctx.save();
    ctx.translate(cx + 50, cy + bounce2);
    ctx.rotate(rot2);
    ctx.font = '80px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🍠', 0, 0);
    ctx.restore();

    // 🏀
    var ballY = cy - 60 + Math.sin(danceTimer * 3) * 30;
    ctx.font = '30px sans-serif';
    ctx.fillText('🏀', cx, ballY);

    // 音符
    var notes = ['🎵', '🎶', '💫', '✨'];
    for (var i = 0; i < notes.length; i++) {
      var nx = cx - 80 + i * 55;
      var ny = H * 0.3 + Math.sin(danceTimer * 4 + i) * 25;
      ctx.font = '24px sans-serif';
      ctx.fillText(notes[i], nx, ny);
    }

    // 按钮提示
    ctx.fillStyle = '#fff';
    ctx.font = '16px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText('点击屏幕重新开始', cx, H * 0.85);

    // 返回按钮区域
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 1;
    var btnW = 120, btnH = 40, btnX = cx - btnW / 2, btnY = H * 0.88;
    ctx.beginPath();
    roundRect(btnX, btnY, btnW, btnH, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#888';
    ctx.font = '14px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText('返回主页', cx, btnY + 27);
  }

  function drawGameOver() {
    var shakeX = Math.sin(failShake * 30) * failShake * 20;

    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(shakeX, 0);

    ctx.fillStyle = '#FF4444';
    ctx.font = 'bold 80px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('乐乐', cx, cy - 10);

    ctx.fillStyle = '#fff';
    ctx.font = '18px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText('接棒失败...', cx, cy + 50);

    ctx.restore();

    // 按钮
    ctx.fillStyle = '#fff';
    ctx.font = '15px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText('点击屏幕重新开始', cx, H * 0.78);

    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 1;
    var btnW = 120, btnH = 40, btnX = cx - btnW / 2, btnY = H * 0.88;
    ctx.beginPath();
    roundRect(btnX, btnY, btnW, btnH, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#888';
    ctx.font = '14px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText('返回主页', cx, btnY + 26);
  }

  // ========== 触摸判定 ==========
  function handleTap(ex, ey) {
    var now = Date.now(); if (now - lastTapTime < 300) return; lastTapTime = now;
    initAudio();

    if (state === STATE.VICTORY) {
      var vidOverlay = document.getElementById("victoryOverlay");
      if (vidOverlay && vidOverlay.style.display === "flex") {
        var vv2 = document.getElementById("victoryVideo");
        if (vv2 && vv2.paused) {
          vv2.play().catch(function() {});
        }
        return;
      }
      // 检查返回按钮
      var btnW = 120, btnH = 40, btnX = cx - btnW / 2, btnY = H * 0.88;
      if (ex > btnX && ex < btnX + btnW && ey > btnY && ey < btnY + btnH) {
        window.location.href = 'index.html';
        return;
      }
      resetGame();
      return;
    }

    if (state === STATE.OVER) {
      var obtnW = 120, obtnH = 38, obtnX = cx - obtnW / 2, obtnY = H * 0.81;
      if (ex > obtnX && ex < obtnX + obtnW && ey > obtnY && ey < obtnY + obtnH) {
        window.location.href = 'index.html';
        return;
      }
      resetGame();
      return;
    }

    if (state !== STATE.RELAY) return;

    // 判定接棒
    var perfect = sweepPhase >= YELLOW_ZONE;
    var weak = sweepPhase >= RED_ZONE && sweepPhase < YELLOW_ZONE;

    if (perfect) {
      resultType = 'perfect';
      consecutive++;
      totalScore += 100;
      sweepSpeed = SWEEP_SPEED_BASE + consecutive * SWEEP_SPEED_INC;
      spawnParticles(cx, H * 0.78, '#00CC66', 30);
      playCatchSound(true);
      // 预加载胜利视频
      if (consecutive >= TARGET_CONSECUTIVE) {
        var vv = document.getElementById('victoryVideo');
        if (vv) { vv.load(); }
      }
    } else if (weak) {
      resultType = 'weak';
      consecutive = 0;
      totalScore = Math.max(0, totalScore - 20);
      sweepSpeed = SWEEP_SPEED_BASE;
      spawnParticles(cx, H * 0.78, '#FFD700', 15);
      playCatchSound(false);
    } else {
      resultType = 'fail';
      consecutive = 0;
      spawnParticles(cx, H * 0.78, '#FF4444', 20);
      playFailSound();
    }

    state = STATE.RESULT;
    resultTimer = RESULT_TIME / 1000;
    updateUI();
  }

  canvas.addEventListener('click', function (e) {
    e.preventDefault();
    var rect = canvas.getBoundingClientRect();
    handleTap(e.clientX - rect.left, e.clientY - rect.top);
  });

  canvas.addEventListener('touchstart', function (e) {
    e.preventDefault();
    var rect = canvas.getBoundingClientRect();
    var touch = e.touches[0];
    handleTap(touch.clientX - rect.left, touch.clientY - rect.top);
  }, { passive: false });

  // ========== 游戏循环 ==========
  function update(dt) {
    if (dt > 0.1) dt = 0.1; // 防止大帧跳跃

    if (state === STATE.PREPARE) {
      prepareTimer -= dt;
      trackScroll += RUN_SPEED * 0.6 * dt;
      if (prepareTimer <= 0) {
        state = STATE.RUNNING;
      }
    }

    if (state === STATE.RUNNING) {
      pandaX += RUN_SPEED * dt;
      sweetX = W * 0.88;
      trackScroll += RUN_SPEED * dt;

      // 到达接棒区
      if (pandaX >= W * RELAY_ZONE_X) {
        pandaX = W * RELAY_ZONE_X;
        state = STATE.RELAY;
        sweepPhase = 0;
        sweepDir = 1;
        zoneTimer = RELAY_TIMEOUT / 1000;
      }
    }

    if (state === STATE.RELAY) {
      zoneTimer -= dt;

      // 超时自动失败
      if (zoneTimer <= 0) {
        resultType = 'fail';
        consecutive = 0;
        state = STATE.RESULT;
        resultTimer = RESULT_TIME / 1000;
        playFailSound();
        updateUI();
      }

      // 进度条扫动
      sweepPhase += sweepDir * sweepSpeed * dt;
      if (sweepPhase >= 1) {
        sweepPhase = 1;
        sweepDir = -1;
      } else if (sweepPhase <= 0) {
        sweepPhase = 0;
        sweepDir = 1;
      }
    }

    if (state === STATE.RESULT) {
      resultTimer -= dt;
      if (resultTimer <= 0) {
        if (resultType === 'perfect' && consecutive >= TARGET_CONSECUTIVE) {
          state = STATE.VICTORY;
          var overlay = document.getElementById("victoryOverlay");
          var vid = document.getElementById("victoryVideo");
          if (overlay && vid) {
            overlay.style.display = "flex";
            vid.muted = true;
            vid.currentTime = 0;
            vid.play().catch(function() {
              // 自动播放失败时，点击可播放
              overlay.onclick = function(e) {
                if (vid.paused) {
                  vid.play().catch(function() {});
                } else {
                  overlay.style.display = "none";
                  vid.pause();
                }
              };
            });
            vid.onended = function() { overlay.style.display = "none"; };
          }
          danceTimer = 0;
        } else if (resultType === 'fail') {
          state = STATE.OVER;
          failShake = 1;
          playFailSound();
        } else {
          resetRun();
        }
      }
    }

    if (state === STATE.VICTORY) {
      var vidOverlay = document.getElementById("victoryOverlay");
      if (vidOverlay && vidOverlay.style.display === "flex") {
        var vv2 = document.getElementById("victoryVideo");
        if (vv2 && vv2.paused) {
          vv2.play().catch(function() {});
        }
        return;
      }
      danceTimer += dt;
    }

    if (state === STATE.OVER) {
      failShake *= Math.exp(-dt * 4);
      if (failShake < 0.01) failShake = 0;
    }

    updateParticles(dt);
    trackScroll = trackScroll % 500;
  }

  function render() {
    ctx.clearRect(0, 0, W, H);

    // 背景
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, W, H);

    // 跑道
    drawTrack();
    drawParticles();

    // 番薯（在接棒区等待）
    if (state !== STATE.VICTORY && state !== STATE.OVER) {
      drawSweetPotato(W * 0.88);
    }

    // 熊猫
    if (state !== STATE.VICTORY && state !== STATE.OVER) {
      drawPanda(pandaX);
    }

    // 乔丹元素 — 远处飘动的 23
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.font = 'bold 120px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('23', cx, cy + 160);

    // 进度条
    if (state === STATE.RELAY) {
      drawProgressBar();
    }

    // 结果
    if (state === STATE.RESULT) {
      drawResult();
    }

    // 胜利
    if (state === STATE.VICTORY) {
      var vidOverlay = document.getElementById("victoryOverlay");
      if (vidOverlay && vidOverlay.style.display === "flex") {
        var vv2 = document.getElementById("victoryVideo");
        if (vv2 && vv2.paused) {
          vv2.play().catch(function() {});
        }
        return;
      }
      drawVictory();
    }

    // 失败
    if (state === STATE.OVER) {
      drawGameOver();
    }

    // 准备倒计时
    if (state === STATE.PREPARE && prepareTimer < 0.8) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.7 - prepareTimer) + ')';
      ctx.font = 'bold 28px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('准备...', cx, H * 0.7);
    }
  }

  function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    var dt = (timestamp - lastTime) / 1000;
    if (dt <= 0) dt = 0.016;
    lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  // ========== 启动 ==========
  resize();
  resetGame();
  lastTime = performance.now();
  requestAnimationFrame(gameLoop);
})();
