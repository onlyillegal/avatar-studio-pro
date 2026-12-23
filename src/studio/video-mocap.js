import * as THREE from 'three';
import { FilesetResolver, HolisticLandmarker } from '@mediapipe/tasks-vision';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';

/**
 * Standard One-Euro Filter for smooth, low-latency mocap landmark/angle filtering
 */
class OneEuroFilter {
  constructor(minCutoff = 1.2, beta = 0.08, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = null;
    this.dxPrev = 0;
    this.tPrev = null;
  }

  _alpha(cutoff, dt) {
    const r = 2 * Math.PI * cutoff * dt;
    return r / (r + 1);
  }

  filter(x, tSec) {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = x;
      this.tPrev = tSec;
      return x;
    }
    const dt = Math.max(1e-4, tSec - this.tPrev);
    const dx = (x - this.xPrev) / dt;
    const aD = this._alpha(this.dCutoff, dt);
    const dxHat = aD * dx + (1 - aD) * this.dxPrev;
    const cutoff = this.minCutoff + this.beta * Math.abs(dxHat);
    const a = this._alpha(cutoff, dt);
    const xHat = a * x + (1 - a) * this.xPrev;
    this.xPrev = xHat;
    this.dxPrev = dxHat;
    this.tPrev = tSec;
    return xHat;
  }
}

function clamp(v, min = -1.6, max = 1.6) {
  return Math.max(min, Math.min(max, v));
}

function angleBetween(a, b) {
  return (!a || !b) ? 0 : Math.atan2(b.y - a.y, b.x - a.x);
}

function fingerCurl(hand, mcpIdx, tipIdx) {
  if (!hand || !hand[mcpIdx] || !hand[tipIdx] || !hand[0]) return 0;
  const distTip = Math.hypot(hand[tipIdx].x - hand[0].x, hand[tipIdx].y - hand[0].y);
  const distMcp = Math.hypot(hand[mcpIdx].x - hand[0].x, hand[mcpIdx].y - hand[0].y);
  return clamp((1.95 - (distTip / Math.max(0.02, distMcp))) * 1.15, 0, 1.35);
}

function thumbCurl(hand) {
  if (!hand || !hand[1] || !hand[2] || !hand[4] || !hand[5]) return 0;
  const tipToIdx = Math.hypot(hand[4].x - hand[5].x, hand[4].y - hand[5].y);
  const baseSpan = Math.hypot(hand[2].x - hand[5].x, hand[2].y - hand[5].y);
  return clamp((1.3 - tipToIdx / Math.max(0.02, baseSpan)) * 0.9, 0, 1.1);
}

const _tmpEuler = new THREE.Euler();
const _tmpQuat = new THREE.Quaternion();
function eulerToQuatArr(x, y, z) {
  _tmpEuler.set(x || 0, y || 0, z || 0, 'XYZ');
  _tmpQuat.setFromEuler(_tmpEuler);
  return [_tmpQuat.x, _tmpQuat.y, _tmpQuat.z, _tmpQuat.w];
}

export class VideoMocapStudio {
  constructor(studioScene, character, physicsAnim) {
    this.studioScene = studioScene;
    this.character = character;
    this.physicsAnim = physicsAnim;
    this.holistic = null;
    this.clips = [];
    this.filters = new Map();
    this.liveStream = null;
    this.liveVideo = null;
    this.liveRaf = null;
    this.isLiveTracking = false;
  }

  smooth(key, val, tSec = performance.now() * 0.001, minCutoff = 1.2, beta = 0.08) {
    if (!this.filters.has(key)) {
      this.filters.set(key, new OneEuroFilter(minCutoff, beta));
    }
    return this.filters.get(key).filter(val, tSec);
  }

  async initHolistic() {
    if (this.holistic) return this.holistic;
    const vision = await FilesetResolver.forVisionTasks('./mediapipe/wasm');
    try {
      this.holistic = await HolisticLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: './mediapipe/holistic_landmarker.task',
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        outputFaceBlendshapes: true,
        outputPoseWorldLandmarks: true
      });
    } catch {
      // Automatic CPU fallback when WebGL GPU delegate is unavailable
      this.holistic = await HolisticLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: './mediapipe/holistic_landmarker.task',
          delegate: 'CPU'
        },
        runningMode: 'VIDEO',
        outputFaceBlendshapes: true,
        outputPoseWorldLandmarks: true
      });
    }
    return this.holistic;
  }

  disposeHolistic() {
    this.stopLiveCamera();
    if (this.holistic) {
      try { this.holistic.close(); } catch {}
      this.holistic = null;
    }
    this.filters.clear();
  }

  deleteClip(clipId) {
    this.clips = this.clips.filter((c) => c.id !== clipId);
    if (this.physicsAnim.activeSituationClip?.id === clipId) {
      this.physicsAnim.stopSituationClip();
    }
  }

  extractFrameFromResult(res, tSec = performance.now() * 0.001) {
    const bones = {};
    const quats = {};
    const expressions = {};
    let hipsPos = null;

    const pose = res.poseWorldLandmarks?.[0] || res.poseLandmarks?.[0];
    if (pose && pose.length >= 33) {
      const ls = pose[11], rs = pose[12], lh = pose[23], rh = pose[24];
      const le = pose[13], re = pose[14], lw = pose[15], rw = pose[16];
      const lk = pose[25], rk = pose[26], la = pose[27], ra = pose[28];
      const lf = pose[31], rf = pose[32], nose = pose[0];

      const hipSlope = this.smooth('hipZ', clamp(angleBetween(lh, rh) * -0.5, -0.35, 0.35), tSec);
      const hipYaw = this.smooth('hipY', clamp((lh.z - rh.z) * 1.4, -0.65, 0.65), tSec);
      const shSlope = this.smooth('shZ', clamp(angleBetween(ls, rs) * -0.6, -0.42, 0.42), tSec);
      const shYaw = this.smooth('shY', clamp((ls.z - rs.z) * 1.4, -0.65, 0.65), tSec);

      const hipMidX = (lh.x + rh.x) * 0.5;
      const hipMidZ = (lh.z + rh.z) * 0.5;
      hipsPos = [
        this.smooth('hpX', clamp(hipMidX * 0.35, -0.35, 0.35), tSec),
        0,
        this.smooth('hpZ', clamp(-hipMidZ * 0.25, -0.3, 0.3), tSec)
      ];

      bones.hips = [0, hipYaw, hipSlope];
      bones.spine = [0, (shYaw - hipYaw) * 0.5, (shSlope - hipSlope) * 0.55];
      bones.chest = [0, (shYaw - hipYaw) * 0.45, (shSlope - hipSlope) * 0.45];

      if (nose && ls && rs) {
        const neckY = (ls.y + rs.y) * 0.5;
        const neckX = (ls.x + rs.x) * 0.5;
        const hX = this.smooth('headX', clamp((nose.y - (neckY - 0.18)) * 2.2, -0.55, 0.55), tSec);
        const hY = this.smooth('headY', clamp((nose.x - neckX) * 3.4, -0.85, 0.85), tSec);
        bones.neck = [hX * 0.35, hY * 0.35, 0];
        bones.head = [hX * 0.65, hY * 0.65, 0];
      }

      bones.leftUpperArm = [
        this.smooth('lArmX', clamp((le.z - ls.z) * 2.0, -1.3, 1.3), tSec),
        0,
        this.smooth('lArmZ', clamp(angleBetween(ls, le) - Math.PI * 0.5), tSec)
      ];
      bones.rightUpperArm = [
        this.smooth('rArmX', clamp((re.z - rs.z) * 2.0, -1.3, 1.3), tSec),
        0,
        this.smooth('rArmZ', clamp(angleBetween(rs, re) + Math.PI * 0.5), tSec)
      ];
      bones.leftLowerArm = [0, this.smooth('lLowY', clamp((le.y - lw.y) * 1.4, -1.5, 1.5), tSec), 0];
      bones.rightLowerArm = [0, this.smooth('rLowY', clamp((rw.y - re.y) * 1.4, -1.5, 1.5), tSec), 0];
      bones.leftUpperLeg = [this.smooth('lLegX', clamp((lk.z - lh.z) * 2.2, -1.2, 1.2), tSec), 0, 0];
      bones.rightUpperLeg = [this.smooth('rLegX', clamp((rk.z - rh.z) * 2.2, -1.2, 1.2), tSec), 0, 0];
      bones.leftLowerLeg = [this.smooth('lKneeX', clamp((la.z - lk.z) * 2.0, 0, 1.6), tSec), 0, 0];
      bones.rightLowerLeg = [this.smooth('rKneeX', clamp((ra.z - rk.z) * 2.0, 0, 1.6), tSec), 0, 0];
      if (lf && la) bones.leftFoot = [this.smooth('lFootX', clamp((lf.y - la.y) * 1.2, -0.5, 0.5), tSec), 0, 0];
      if (rf && ra) bones.rightFoot = [this.smooth('rFootX', clamp((rf.y - ra.y) * 1.2, -0.5, 0.5), tSec), 0, 0];
    }

    // 42 Hand Landmarks (all 5 fingers including thumb)
    const lHand = res.leftHandLandmarks?.[0];
    if (lHand) {
      bones.leftThumbProximal = [0, -this.smooth('lThm', thumbCurl(lHand), tSec), 0];
      bones.leftIndexProximal = [0, 0, -this.smooth('lIdx', fingerCurl(lHand, 5, 8), tSec)];
      bones.leftMiddleProximal = [0, 0, -this.smooth('lMid', fingerCurl(lHand, 9, 12), tSec)];
      bones.leftRingProximal = [0, 0, -this.smooth('lRng', fingerCurl(lHand, 13, 16), tSec)];
      bones.leftLittleProximal = [0, 0, -this.smooth('lLit', fingerCurl(lHand, 17, 20), tSec)];
    }
    const rHand = res.rightHandLandmarks?.[0];
    if (rHand) {
      bones.rightThumbProximal = [0, this.smooth('rThm', thumbCurl(rHand), tSec), 0];
      bones.rightIndexProximal = [0, 0, this.smooth('rIdx', fingerCurl(rHand, 5, 8), tSec)];
      bones.rightMiddleProximal = [0, 0, this.smooth('rMid', fingerCurl(rHand, 9, 12), tSec)];
      bones.rightRingProximal = [0, 0, this.smooth('rRng', fingerCurl(rHand, 13, 16), tSec)];
      bones.rightLittleProximal = [0, 0, this.smooth('rLit', fingerCurl(rHand, 17, 20), tSec)];
    }

    // Convert smoothed bone Euler angles into quaternion targets
    for (const [k, e] of Object.entries(bones)) {
      quats[k] = eulerToQuatArr(e[0], e[1], e[2]);
    }

    // 52 Face Blendshapes
    const cats = res.faceBlendshapes?.[0]?.categories || [];
    if (cats.length) {
      const s = (n) => cats.find((c) => c.categoryName === n)?.score || 0;
      expressions.blinkLeft = this.smooth('bL', s('eyeBlinkLeft'), tSec, 2.0, 0.15);
      expressions.blinkRight = this.smooth('bR', s('eyeBlinkRight'), tSec, 2.0, 0.15);
      expressions.aa = this.smooth('aa', s('jawOpen'), tSec, 2.0, 0.15);
      expressions.ih = this.smooth('ih', (s('mouthSmileLeft') + s('mouthSmileRight')) * 0.5, tSec, 1.6, 0.1);
      expressions.ou = this.smooth('ou', s('mouthPucker'), tSec, 1.6, 0.1);
      expressions.ee = this.smooth('ee', (s('mouthStretchLeft') + s('mouthStretchRight')) * 0.5, tSec, 1.6, 0.1);
      expressions.oh = this.smooth('oh', s('mouthFunnel'), tSec, 1.6, 0.1);
      expressions.happy = this.smooth('happy', (s('mouthSmileLeft') + s('mouthSmileRight')) * 0.55, tSec, 1.4, 0.08);
      expressions.surprised = this.smooth('surp', s('browInnerUp'), tSec, 1.5, 0.08);
      expressions.angry = this.smooth('angry', (s('browDownLeft') + s('browDownRight')) * 0.5, tSec, 1.5, 0.08);
    }

    return { bones, quats, expressions, hipsPos };
  }

  async trackUploadedVideo(file, onProgress) {
    this.stopLiveCamera();
    await this.initHolistic();
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.src = url;
    video.muted = true;
    video.playsInline = true;
    await new Promise((res, rej) => {
      video.onloadedmetadata = res;
      video.onerror = () => rej(new Error('Could not decode uploaded video.'));
    });

    const fps = 30;
    const duration = Math.min(video.duration || 4, 15);
    const totalFrames = Math.max(1, Math.floor(duration * fps));
    const frames = [];
    this.filters.clear();

    for (let i = 0; i < totalFrames; i++) {
      const t = i / fps;
      video.currentTime = t;
      await new Promise((res) => { video.onseeked = res; });
      const result = this.holistic.detectForVideo(video, Math.round(t * 1000));
      frames.push(this.extractFrameFromResult(result, t));
      if (onProgress) onProgress(i + 1, totalFrames);
    }

    URL.revokeObjectURL(url);
    const clip = {
      id: `clip_${Date.now()}`,
      name: file.name.replace(/\.[^.]+$/, ''),
      fps,
      duration,
      frames
    };
    this.clips.push(clip);
    this.physicsAnim.playSituationClip(clip);
    return clip;
  }

  async startLiveCamera() {
    if (this.isLiveTracking) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Live camera API unavailable on this device.');
    }
    await this.initHolistic();
    this.liveStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false
    });
    const video = document.createElement('video');
    video.srcObject = this.liveStream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    this.liveVideo = video;
    this.isLiveTracking = true;
    this.filters.clear();

    let lastTimeMs = -1;
    const step = () => {
      if (!this.isLiveTracking || !this.liveVideo || !this.holistic) return;
      const nowMs = performance.now();
      if (this.liveVideo.readyState >= 2 && nowMs > lastTimeMs) {
        lastTimeMs = nowMs;
        const result = this.holistic.detectForVideo(this.liveVideo, Math.round(nowMs));
        const frame = this.extractFrameFromResult(result, nowMs * 0.001);
        this.physicsAnim.applyMocapFrame(frame, 1 / 30);
      }
      this.liveRaf = requestAnimationFrame(step);
    };
    this.liveRaf = requestAnimationFrame(step);
    return true;
  }

  stopLiveCamera() {
    this.isLiveTracking = false;
    if (this.liveRaf) {
      cancelAnimationFrame(this.liveRaf);
      this.liveRaf = null;
    }
    if (this.liveStream) {
      this.liveStream.getTracks().forEach((t) => t.stop());
      this.liveStream = null;
    }
    if (this.liveVideo) {
      this.liveVideo.srcObject = null;
      this.liveVideo = null;
    }
  }

  async renderSituationToMP4(clip, { fps = 60, onProgress } = {}) {
    if (typeof VideoEncoder === 'undefined') {
      throw new Error('WebCodecs VideoEncoder unavailable in this browser/WebView.');
    }
    const targetClip = clip || this.clips[this.clips.length - 1] || null;
    const width = 1080;
    const height = 1920;
    const dt = 1 / fps;
    const durationSec = targetClip ? Math.max(1, targetClip.duration || 3) : 4;
    const totalFrames = Math.max(1, Math.round(durationSec * fps));

    const offscreen = document.createElement('canvas');
    offscreen.width = width;
    offscreen.height = height;
    const octx = offscreen.getContext('2d');

    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: 'avc', width, height },
      fastStart: 'in-memory'
    });

    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => { throw err; }
    });
    encoder.configure({
      codec: 'avc1.4d002a',
      width,
      height,
      bitrate: 10_000_000,
      framerate: fps
    });

    const prevDrawer = this.studioScene.drawerFraction;
    const prevWasPlaying = this.physicsAnim.isPlayingClip;
    this.studioScene.setDrawerFraction(0);
    this.studioScene.currentDrawerFraction = 0;
    this.studioScene.applyViewOffset();

    for (let i = 0; i < totalFrames; i++) {
      if (targetClip && targetClip.frames?.length) {
        const srcIdx = Math.min(
          targetClip.frames.length - 1,
          Math.floor((i / fps) * (targetClip.fps || 30))
        );
        this.physicsAnim.applyMocapFrame(targetClip.frames[srcIdx], dt);
      }
      // Run cloth spring bones & soft-body jiggle physics for every exported frame
      this.physicsAnim.update(dt);
      this.studioScene.render();

      octx.fillStyle = '#0d0f14';
      octx.fillRect(0, 0, width, height);
      const src = this.studioScene.canvas;
      const srcRatio = src.width / Math.max(1, src.height);
      const dstRatio = width / height;
      let sx = 0, sy = 0, sw = src.width, sh = src.height;
      if (srcRatio > dstRatio) {
        sw = src.height * dstRatio;
        sx = (src.width - sw) * 0.5;
      } else {
        sh = src.width / dstRatio;
        sy = (src.height - sh) * 0.5;
      }
      octx.drawImage(src, sx, sy, sw, sh, 0, 0, width, height);

      const frame = new VideoFrame(offscreen, { timestamp: Math.round((i * 1_000_000) / fps) });
      encoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();
      if (onProgress && (i % 6 === 0 || i === totalFrames - 1)) onProgress(i + 1, totalFrames);
    }

    await encoder.flush();
    muxer.finalize();
    this.studioScene.setDrawerFraction(prevDrawer);
    this.studioScene.applyViewOffset();
    this.physicsAnim.isPlayingClip = prevWasPlaying;

    const fileName = `AvatarStudio_${fps}fps_${Date.now()}.mp4`;
    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    if (Capacitor.isNativePlatform()) {
      const base64 = await this.character.blobToBase64(blob);
      await Filesystem.writeFile({ path: fileName, data: base64, directory: Directory.Documents });
      return `Saved ${fileName} to Documents`;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return `Downloaded ${fileName}`;
  }
}