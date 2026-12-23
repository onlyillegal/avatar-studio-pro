import { FilesetResolver, FaceLandmarker, PoseLandmarker } from '@mediapipe/tasks-vision';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

export class MotionCaptureStudio {
  constructor(scene, character) {
    this.scene = scene;
    this.character = character;
    this.faceLandmarker = null;
    this.poseLandmarker = null;
    this.keyframes = [];
    this.isRecording = false;
  }

  async initTrackers() {
    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm'
    );
    const [face, pose] = await Promise.all([
      FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
        },
        runningMode: 'VIDEO',
        numFaces: 1
      }),
      PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
        },
        runningMode: 'VIDEO',
        numPoses: 1
      })
    ]);
    this.faceLandmarker = face;
    this.poseLandmarker = pose;
  }

  disposeTrackers() {
    if (this.faceLandmarker) {
      this.faceLandmarker.close();
      this.faceLandmarker = null;
    }
    if (this.poseLandmarker) {
      this.poseLandmarker.close();
      this.poseLandmarker = null;
    }
  }

  async trackVideoFile(file, onProgress) {
    this.keyframes = [];
    await this.initTrackers();

    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.src = url;
    video.muted = true;
    video.playsInline = true;
    await new Promise((res) => { video.onloadedmetadata = res; });

    const duration = Math.min(video.duration || 5, 15);
    const fps = 30;
    const totalFrames = Math.max(1, Math.floor(duration * fps));

    for (let i = 0; i < totalFrames; i++) {
      const t = i / fps;
      video.currentTime = t;
      await new Promise((res) => { video.onseeked = res; });

      const ts = Math.round(t * 1000);
      const poseRes = this.poseLandmarker?.detectForVideo(video, ts);
      const lm = poseRes?.landmarks?.[0];
      let headYaw = 0;
      let spineTilt = 0;
      if (lm) {
        const ls = lm[11], rs = lm[12];
        if (ls && rs) spineTilt = (ls.y - rs.y) * 1.6;
        if (lm[0] && ls && rs) headYaw = (lm[0].x - (ls.x + rs.x) * 0.5) * 2.2;
      }
      this.keyframes.push({ t, headYaw, spineTilt });
      if (onProgress) onProgress(i + 1, totalFrames);
    }

    URL.revokeObjectURL(url);
    this.disposeTrackers();
    return this.keyframes.length;
  }

  async renderOfflineMP4({ fps = 30, durationSec = 4, onProgress } = {}) {
    if (typeof VideoEncoder === 'undefined') {
      throw new Error('WebCodecs VideoEncoder is unavailable in this WebView.');
    }

    const width = 1080;
    const height = 1920;
    const totalFrames = Math.max(1, Math.round(fps * durationSec));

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
      bitrate: 6_000_000,
      framerate: fps
    });

    const prevDrawer = this.scene.drawerFraction;
    this.scene.setDrawerFraction(0);
    this.scene.applyViewOffset();

    for (let i = 0; i < totalFrames; i++) {
      const kf = this.keyframes[i % Math.max(1, this.keyframes.length)];
      if (kf && this.character.bones.head) {
        this.character.bones.head.rotation.y = kf.headYaw;
        this.character.bones.spine.rotation.z = kf.spineTilt;
      }
      this.scene.render();

      octx.drawImage(this.scene.canvas, 0, 0, width, height);
      const frame = new VideoFrame(offscreen, {
        timestamp: Math.round((i * 1_000_000) / fps)
      });
      encoder.encode(frame, { keyFrame: i % fps === 0 });
      frame.close();
      if (onProgress) onProgress(i + 1, totalFrames);
    }

    await encoder.flush();
    muxer.finalize();

    this.scene.setDrawerFraction(prevDrawer);
    this.scene.applyViewOffset();

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `avatar-studio-${Date.now()}.mp4`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return blob.size;
  }
}