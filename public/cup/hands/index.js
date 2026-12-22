// MediaPipe positions are normalized to the raw image. Mirror x to match the selfie preview.
const clamp = (v, min, max) => Math.min(max, Math.max(min, Math.round(v)))

function position(hand, aspect) {
  const palm = [0, 5, 9, 13, 17].map((i) => hand[i])
  const between = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  const width = Math.max(between(hand[5], hand[17]), between(hand[0], hand[9]) * 0.75)
  if (width < 0.04) return null
  return {
    x: 1 - palm.reduce((sum, p) => sum + p.x, 0) / palm.length,
    y: palm.reduce((sum, p) => sum + p.y, 0) / palm.length,
    gap: between(hand[4], hand[8]) / width,
    tip: 1 - (hand[4].x + hand[8].x) / 2,
  }
}

// Each gesture starts from the current clay. Re-entering the frame or changing
// gesture never overwrites the vessel with the camera's absolute coordinates.
export function gestureTracker() {
  let last = null
  return (hands, aspect, shape) => {
    const palms = hands.map((h) => position(h, aspect)).filter(Boolean)
    const [a, b] = palms
    const pinch = a && a.gap < (last?.mode === 'rim' ? 0.55 : 0.34)
    const mode = b ? 'body' : pinch ? 'rim' : 'idle'
    if (mode === 'idle') {
      last = null
      return { mode }
    }
    const point = b ? { x: Math.abs(a.x - b.x), y: (a.y + b.y) / 2 } : { x: a.tip, y: 0 }
    const snapshot = { rim: shape.rim, belly: shape.belly, tall: shape.tall }
    // A manual change, tracking jump, or new gesture starts a fresh stroke.
    const reset = !last || last.mode !== mode || Object.keys(snapshot).some((k) => snapshot[k] !== last.output[k])
    if (reset || Math.hypot(point.x - last.x, point.y - last.y) > 0.22) {
      last = { ...point, mode, start: point, initial: snapshot, output: snapshot }
      return { mode }
    }
    last.x += 0.5 * (point.x - last.x)
    last.y += 0.5 * (point.y - last.y)
    const dx = last.x - last.start.x
    const dy = last.start.y - last.y
    const next = { ...snapshot }
    // Hysteresis keeps the cup still when a hand rests between steps.
    function step(key, delta, lo, hi) {
      const v = last.initial[key] + delta
      if (Math.abs(v - next[key]) >= 0.85) next[key] = clamp(v, lo, hi)
    }
    if (b) {
      step('belly', dx * 35, 19, 33)
      step('tall', dy * 46, 38, 57)
    } else {
      step('rim', dx * 32, 18, 31)
    }
    last.output = next
    return { mode, shape: Object.keys(next).some((k) => next[k] !== snapshot[k]) ? next : undefined }
  }
}

const asset = (path) => new URL('./vendor/' + path, import.meta.url).href

export async function openTracker() {
  const { HandLandmarker, FilesetResolver } = await import('./vendor/vision_bundle.mjs')
  if (!(await FilesetResolver.isSimdSupported())) throw new Error('No SIMD')
  const files = await FilesetResolver.forVisionTasks(new URL('./vendor', import.meta.url).href)
  return HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: asset('hand_landmarker.task'), delegate: 'CPU' },
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.55,
    minHandPresenceConfidence: 0.55,
    minTrackingConfidence: 0.5,
  })
}

function markHands(ctx, hands) {
  const { width, height } = ctx.canvas
  ctx.clearRect(0, 0, width, height)
  for (const hand of hands) {
    ctx.beginPath()
    for (const i of [0, 5, 9, 13, 17, 0]) ctx.lineTo(hand[i].x * width, hand[i].y * height)
    ctx.moveTo(hand[4].x * width, hand[4].y * height)
    ctx.lineTo(hand[8].x * width, hand[8].y * height)
    ctx.strokeStyle = '#ffe07d'
    ctx.lineWidth = 4
    ctx.stroke()
    for (const i of [4, 8, 9]) {
      const x = hand[i].x * width,
        y = hand[i].y * height
      ctx.fillStyle = '#60302d'
      ctx.fillRect(x - 8, y - 8, 16, 16)
      ctx.fillStyle = '#b9ffce'
      ctx.fillRect(x - 5, y - 5, 10, 10)
    }
  }
}

// Only call in response to the player's explicit camera button. The return
// value is synchronous even when permission or model loading is still pending.
export function startHands({ container, getShape, onShape, onStatus }) {
  const video = document.createElement('video')
  const overlay = document.createElement('canvas')
  const holder = document.createElement('div')
  holder.style.cssText =
    'position:relative;max-width:240px;width:100%;margin:auto;aspect-ratio:4/3;overflow:hidden;border-radius:9px;border:2px solid #613424;background:#382424'
  for (const el of [video, overlay]) {
    el.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;transform:scaleX(-1);pointer-events:none;object-fit:fill'
    holder.append(el)
  }
  video.muted = true
  video.playsInline = true
  video.setAttribute('aria-label', '本机镜像预览')
  overlay.setAttribute('aria-hidden', 'true')
  const ctx = overlay.getContext('2d')
  const update = gestureTracker()
  let stream,
    detector,
    stopped = false,
    frame = 0,
    lastTime = -1,
    lastRun = -Infinity,
    status
  function say(text) {
    if (status !== text) onStatus((status = text))
  }
  const watch = new MutationObserver(() => {
    if (!holder.isConnected || !container.contains(holder)) stop()
  })
  function stop(message) {
    if (stopped) return
    stopped = true
    cancelAnimationFrame(frame)
    watch.disconnect()
    document.removeEventListener('visibilitychange', hide)
    window.removeEventListener('pagehide', hide)
    stream?.getTracks().forEach((track) => track.stop())
    video.srcObject = null
    holder.remove()
    detector?.close()
    if (typeof message === 'string') say(message)
  }
  function hide(event) {
    if (event.type === 'pagehide' || document.hidden || !container.isConnected) stop('镜头已关闭，杯形已保留。')
  }
  function loop(now) {
    if (stopped) return
    if (video.readyState >= 2 && lastTime !== video.currentTime && now - lastRun >= 65) {
      lastTime = video.currentTime
      lastRun = now
      try {
        const { landmarks } = detector.detectForVideo(video, now)
        const { mode, shape } = update(landmarks, video.videoWidth / video.videoHeight, getShape())
        markHands(ctx, landmarks)
        if (shape) onShape(shape)
        if (mode === 'body') say('双手靠拢收窄，抬高拉长。单手捏指修杯口。')
        else if (mode === 'rim') say('捏住左移收口，右移放宽，松指暂停。')
        else if (landmarks.length) say('单手拇指、食指捏住左右移，或伸出双手拉坯。')
        else say('伸出双手拉坯，单手捏指修口，移开双手暂停。')
      } catch {
        return stop('识别中断，已关镜头。可以继续拖动。')
      }
    }
    if (!stopped) frame = requestAnimationFrame(loop)
  }
  async function start() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      return stop('这里无法开启镜头，请用本机或 HTTPS 页面。仍可拖动。')
    }
    if (document.hidden || !container.isConnected) return stop('请在当前页面开启镜头。')
    container.append(holder)
    watch.observe(document.body, { childList: true, subtree: true })
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', hide)
    say('请允许使用镜头，画面只在本机识别。')
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user', frameRate: { ideal: 24 } },
      })
      if (stopped) return media.getTracks().forEach((track) => track.stop())
      stream = media
      const track = stream.getVideoTracks()[0]
      track.addEventListener('ended', () => stop('镜头已断开，可以继续拖动。'), { once: true })
      video.srcObject = media
      await video.play()
    } catch (error) {
      const reason = error?.name === 'NotAllowedError' ? '未授权摄像头' : '摄像头不可用'
      return stop(reason + '，可以继续拖动。')
    }
    if (stopped) return
    overlay.width = video.videoWidth
    overlay.height = video.videoHeight
    holder.style.aspectRatio = video.videoWidth + '/' + video.videoHeight
    say('正在载入本地手势模型…')
    try {
      const model = await openTracker()
      if (stopped) return model.close()
      detector = model
      frame = requestAnimationFrame(loop)
    } catch {
      stop('此设备暂时无法运行手势模型，已关镜头。可以拖动。')
    }
  }
  void start()
  return () => stop()
}
