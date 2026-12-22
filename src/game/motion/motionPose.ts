export type PoseOptions = {
  container: HTMLElement
  mode: 'pushup' | 'squat'
  onValue: (height: number) => void
  onStatus: (text: string) => void
  onLost: () => void
}

type Mode = PoseOptions['mode']
export type BodyPoint = { x: number; y: number; z?: number; visibility?: number; presence?: number }
type Result = { landmarks: BodyPoint[][]; worldLandmarks: BodyPoint[][]; close: () => void }
type Detector = {
  detectForVideo: (image: HTMLVideoElement | HTMLCanvasElement, ms: number) => Result
  close: () => void
}
type Position = { x: number; y: number; z: number }

const clamp = (n: number) => Math.max(0, Math.min(1, n))
const scale = (v: number, low: number, high: number) => clamp((v - low) / (high - low))
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
function angle(a: Position, b: Position, c: Position) {
  const ab = distance(a, b),
    bc = distance(b, c),
    ac = distance(a, c)
  if (ab < 0.015 || bc < 0.015) return null
  return (Math.acos(Math.max(-1, Math.min(1, (ab * ab + bc * bc - ac * ac) / (2 * ab * bc)))) * 180) / Math.PI
}
function visible(p: BodyPoint | undefined) {
  return (
    !!p && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 && (p.visibility ?? 0) >= 0.53 && (p.presence ?? 1) >= 0.53
  )
}

// The 33-point model lists left/right pairs consecutively. The four points
// are shoulder, hip, knee, ankle or hip, shoulder, elbow, wrist respectively.
const joints = { squat: [11, 23, 25, 27], pushup: [23, 11, 13, 15] }

export function poseHeight(mode: Mode, points: BodyPoint[], aspect: number, world: BodyPoint[] = []): number | null {
  if (!Number.isFinite(aspect) || aspect <= 0) return null
  let weighted = 0,
    weight = 0
  for (const side of [0, 1]) {
    const indices = joints[mode].map((i) => i + side)
    const chain = indices.map((i) => points[i])
    if (!chain.every(visible)) continue
    // Image x and y are normalized independently. Measure both in frame heights.
    const [torso, a, b, c] = chain.map((p) => ({ x: p.x * aspect, y: p.y, z: 0 }))
    const limb = distance(b, c)
    if (limb < 0.04 || distance(torso, a) < 0.07) continue
    if (mode === 'squat') {
      if (a.y - torso.y < 0.05 || c.y - b.y < 0.025 || c.y - a.y < 0.055) continue
    } else {
      // Ignore upright biceps curls and hands held above the shoulders.
      if (Math.abs(torso.x - a.x) < Math.max(0.065, Math.abs(torso.y - a.y) * 0.9) || c.y - a.y < 0.025) continue
    }
    const imageAngle = angle(a, b, c)
    const model = indices.slice(1).map((i) => world[i])
    const angle3D = model.every((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z))
      ? angle(model[0] as Position, model[1] as Position, model[2] as Position)
      : null
    if (imageAngle == null && angle3D == null) continue
    // Frontal squats can foreshorten the thigh into a few pixels. Use world
    // coordinates there, while retaining the stable side-on image estimate.
    const degrees =
      angle3D == null
        ? imageAngle!
        : imageAngle == null || distance(a, b) < 0.45 * limb
          ? angle3D
          : 0.45 * imageAngle + 0.55 * angle3D
    const reach = mode === 'squat' ? scale((b.y - a.y) / limb, 0.18, 0.8) : scale((c.y - a.y) / limb, 1.07, 1.82)
    const height = 0.72 * scale(degrees, mode === 'squat' ? 103 : 96, 162) + 0.28 * reach
    const confidence = Math.min(...chain.map((p) => p.visibility!)) ** 2
    weighted += height * confidence
    weight += confidence
  }
  return weight && Number.isFinite(weighted) ? clamp(weighted / weight) : null
}

export function smoothPose() {
  let last: number | undefined,
    time = 0
  return (value: number | null, now: number) => {
    if (value === null) {
      last = undefined
      return null
    }
    const elapsed = Math.max(0, now - time)
    last = last === undefined || elapsed > 420 ? value : last + (value - last) * (1 - Math.exp(-elapsed / 90))
    time = now
    return clamp(last)
  }
}

const assets = '/cup/hands/vendor/'
export async function openPoseTracker(): Promise<Detector> {
  // Reuse the same pinned SIMD runtime as the pottery wheel, with no CDN.
  const script = new URL(assets + 'vision_bundle.mjs', location.origin).href
  const { PoseLandmarker, FilesetResolver } = await import(/* @vite-ignore */ script)
  if (!(await FilesetResolver.isSimdSupported())) throw Error('No SIMD')
  const files = await FilesetResolver.forVisionTasks(new URL(assets.slice(0, -1), location.origin).href)
  return PoseLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: assets + 'pose_landmarker_lite.task', delegate: 'CPU' },
    runningMode: 'VIDEO',
    numPoses: 1,
    outputSegmentationMasks: false,
    minPoseDetectionConfidence: 0.55,
    minPosePresenceConfidence: 0.55,
    minTrackingConfidence: 0.5,
  })
}

function skeleton(ctx: CanvasRenderingContext2D, mode: Mode, points: BodyPoint[]) {
  const { width, height } = ctx.canvas
  ctx.clearRect(0, 0, width, height)
  const size = Math.max(3, Math.round(Math.min(width, height) * 0.012))
  for (const side of [0, 1]) {
    const chain = joints[mode].map((i) => points[i + side])
    if (!chain.every(visible)) continue
    ctx.beginPath()
    for (const p of chain) ctx.lineTo(p.x * width, p.y * height)
    ctx.lineWidth = size
    ctx.strokeStyle = '#ffdf8c'
    ctx.stroke()
    for (const p of chain) {
      ctx.fillStyle = '#40293d'
      ctx.fillRect(p.x * width - size * 1.6, p.y * height - size * 1.6, size * 3.2, size * 3.2)
      ctx.fillStyle = '#91fed2'
      ctx.fillRect(p.x * width - size, p.y * height - size, size * 2, size * 2)
    }
  }
}

export function startPose({ container, mode, onValue, onStatus, onLost }: PoseOptions): () => void {
  const holder = document.createElement('div'),
    video = document.createElement('video'),
    overlay = document.createElement('canvas')
  holder.style.cssText =
    'position:relative;width:100%;max-width:248px;aspect-ratio:4/3;margin:auto;border:2px solid #543347;overflow:hidden;background:#35283a;border-radius:8px'
  video.muted = true
  video.autoplay = true
  video.playsInline = true
  video.setAttribute('aria-label', '本机镜像预览')
  overlay.setAttribute('aria-hidden', 'true')
  for (const layer of [video, overlay]) {
    layer.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;transform:scaleX(-1);pointer-events:none;object-fit:fill'
    holder.append(layer)
  }
  const ctx = overlay.getContext('2d')
  const guide = mode === 'squat' ? '请侧身，让肩、髋、膝、脚踝都入镜。' : '请从侧面拍到肩、肘、手腕和髋部。'
  const smooth = smoothPose()
  let stream: MediaStream | undefined, detector: Detector | undefined
  let ended = false,
    frame = 0,
    previousFrame = -1,
    previousTime = -Infinity,
    previousValid = -Infinity
  let status = '',
    locked: boolean | undefined
  function say(text: string) {
    if (status !== text) {
      status = text
      onStatus(text)
    }
  }
  const observer = new MutationObserver(() => {
    if (!holder.isConnected || !container.contains(holder)) stop()
  })
  function hide(event: Event) {
    if (event.type === 'pagehide' || document.hidden) stop('镜头已关闭，可以手动继续。')
  }
  function stop(message?: string) {
    if (ended) return
    ended = true
    cancelAnimationFrame(frame)
    observer.disconnect()
    document.removeEventListener('visibilitychange', hide)
    window.removeEventListener('pagehide', hide)
    stream?.getTracks().forEach((t) => t.stop())
    video.srcObject = null
    holder.remove()
    detector?.close()
    if (message) {
      say(message)
      onLost()
    }
  }
  function lose(now: number) {
    if (locked === false) return
    locked = false
    smooth(null, now)
    ctx?.clearRect(0, 0, overlay.width, overlay.height)
    say(guide + ' 也可以手动操作。')
    onLost()
  }
  function loop(now: number) {
    if (ended || !detector) return
    if (video.readyState >= 2 && video.currentTime !== previousFrame && now - previousTime >= 72) {
      previousFrame = video.currentTime
      previousTime = now
      const width = video.videoWidth,
        height = video.videoHeight
      if (overlay.width !== width || overlay.height !== height) {
        overlay.width = width
        overlay.height = height
        holder.style.aspectRatio = width + '/' + height
        holder.style.maxWidth = height > width ? '150px' : '248px'
      }
      try {
        const result = detector.detectForVideo(video, now)
        try {
          const points = result.landmarks[0] ?? []
          const value = poseHeight(mode, points, width / height, result.worldLandmarks[0])
          if (value !== null) {
            if (locked && now - previousValid > 420) lose(now)
            if (ended) return
            locked = true
            previousValid = now
            if (ctx) skeleton(ctx, mode, points)
            say(mode === 'squat' ? '已跟随膝盖和髋部，按自己的节奏起落。' : '已跟随肩肘，按自己的节奏起落。')
            onValue(smooth(value, now)!)
          } else if (now - previousValid > 185) lose(now)
        } finally {
          result.close()
        }
      } catch {
        stop('姿态识别中断，镜头已关闭。可手动继续。')
        return
      }
    } else if (now - previousTime > 420) lose(now)
    if (!ended) frame = requestAnimationFrame(loop)
  }
  async function start() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
      return stop('当前浏览器无法打开镜头，可手动操作。')
    if (document.hidden || !container.isConnected) return stop('请在当前页面开启镜头。')
    container.append(holder)
    observer.observe(document.body, { subtree: true, childList: true })
    window.addEventListener('pagehide', hide)
    document.addEventListener('visibilitychange', hide)
    say('请允许使用镜头，画面只在本机识别。')
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } },
      })
      if (ended) {
        media.getTracks().forEach((t) => t.stop())
        return
      }
      stream = media
      media.getVideoTracks()[0].addEventListener('ended', () => stop('镜头已断开，可手动继续。'), { once: true })
      video.srcObject = media
      await video.play()
    } catch (e) {
      const refused = e instanceof Error && e.name === 'NotAllowedError'
      return stop((refused ? '未授权摄像头' : '无法开启镜头') + '，可手动操作。')
    }
    if (ended) return
    say('正在载入本地姿态模型…')
    try {
      const model = await openPoseTracker()
      if (ended) {
        model.close()
        return
      }
      detector = model
      say(guide)
      frame = requestAnimationFrame(loop)
    } catch {
      stop('此设备暂时无法运行姿态模型，镜头已关闭。可手动继续。')
    }
  }
  void start()
  return () => stop()
}
