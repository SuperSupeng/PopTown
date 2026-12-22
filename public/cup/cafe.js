'use strict'
;(() => {
  const $ = (id) => document.getElementById(id)
  const params = new URLSearchParams(location.search)
  const space = params.get('space') ?? 'town'
  if (!/^[a-zA-Z0-9_-]{1,48}$/.test(space) || params.getAll('space').length > 1) {
    document.querySelector('.world').innerHTML =
      '<section class="room-error parchment" role="alert"><h2>房间名无效</h2><p>请检查来信链接。房间名需为 1 至 48 个英文字母、数字、短横线或下划线。</p><a class="cta" href="/town?lang=zh">返回默认小镇</a></section>'
    return
  }
  const kilnKey = 'poptown.kiln.' + space
  const readKey = 'poptown.receipts.' + space
  const kilnReady = () => Number(localStorage.getItem('poptown.focus-finished.' + space))
  const here = '/cup-api?space=' + encodeURIComponent(space)
  const tokenKey = 'poptown.cup.token'
  let token
  try {
    token = localStorage.getItem(tokenKey)
    if (!token) {
      token = crypto.randomUUID()
      localStorage.setItem(tokenKey, token)
    }
  } catch {
    document.querySelector('.world').innerHTML =
      '<section class="room-error parchment" role="alert"><h2>无法识别当前旅人</h2><p>请允许浏览器使用站点存储，并通过 HTTPS 或本机地址打开小镇。没有改动你的杯子和来信。</p><a class="cta" href="/town?lang=zh&space=' +
      space +
      '">回小镇</a></section>'
    return
  }
  const dialog = $('dialog')
  const limit = Pottery.limit
  const help = ['只分享故事', '收一张匿名回音', '也愿意认识你']
  const details = [
    '不收文字和邀约，只记杯子被用过几次。拉花可单独开启。',
    '客人可以留一张不署名的纸条，无法追问或私聊。',
    '客人可以递来邀请。你同意后，双方才能在镇内继续聊。',
  ]
  const drinks = ['桂花拿铁', '晴光手冲', '海盐可可']
  const foamInk = ['#884333', '#fff1bd', '#ffc082', '#a3ca84']
  const foamPolicy = '客人可匿名公开拉花。镇里能看到画和原杯外形，点单后才能读信。关闭授权或取回杯子后，原杯会从拉花上移除，画仍归客人。'
  const alias = ['小满', '初夏', '青团', '阿川', '阿桂', '一帆', '栀子', '森森']
  const tales = [
    [
      '半个月亮',
      '自由插画师，住在河的拐弯处。',
      '辞职出来画画的第十七天，一张订单都没有。干脆来捏只杯子。\n\n如果有一天有人从这一整架杯子里选中了它，应该也算有人喜欢我做的东西吧。',
    ],
    [
      '莓雨季',
      '我给车站旁的小面包店看炉子。',
      '第一颗草莓给了早班司机，第二颗给了总是迟到的小学生。第三颗本来是留给自己的。\n\n想想，还是画给你吧。',
    ],
    [
      '周一',
      '在图书馆整理被夹在书里的东西。',
      '我给这只青蛙起名叫周一。\n\n如果今天碰巧是星期五，你也可以端起它，对邻座说一句，“怎么还没喝完周一啊。”',
    ],
    ['日出之前', '爱爬山，也爱赖床。', '这座山我画了七次。为了看一次日出，定了七次闹钟。\n\n画上的太阳是我猜的。'],
    [
      '晒太阳',
      '和窗台上那只橘猫是老朋友。',
      '它每天下午都来这里睡一小会儿。睡醒看看海，打个哈欠，然后换一边接着睡。\n\n我想学的是最后一步。',
    ],
    [
      '晚班船',
      '我在码头帮忙收缆绳。',
      '那天有人问我，站在港口的人，会不会想上船。\n\n会啊。可我也喜欢站在这里。这样每条船回来，都有人朝它挥手。',
    ],
    [
      '第二只杯子',
      '刚搬来海湾，种了三盆雏菊。',
      '搬进新家的那天，我只买了一个杯子。\n\n今天终于有人要来做客了。我想，第二个杯子，可以自己做。',
    ],
    [
      '雨后散步',
      '我在竹林下面开了一家小修理铺。',
      '最近想做一台只在下雨时响的收音机。可还没想好它该播什么。\n\n你要是有主意，就在心里替我播个十秒钟吧。',
    ],
  ]
  // Locals give the very first visitor something to discover. They never send human mail.
  const locals = tales.map(([name, bio, story], i) => ({
    id: 'local-' + i,
    sprite: i,
    name,
    alias: alias[i],
    bio,
    story,
    mode: 0,
  }))
  const modes = ['只分享', '匿名回音', '双向认识']
  const carryHint = '随身杯的外形会随角色在本房间展示，不附带纸条或对话。可随时在小票匣放下。'
  const shots = [
    [31, 69, 412, 340, 43, 15, 29],
    [458, 69, 434, 340, 42, 16, 28],
    [899, 78, 450, 331, 44, 14, 10],
    [1361, 49, 409, 360, 38, 14, 29],
    [6, 506, 449, 336, 44, 15, 11],
    [456, 507, 429, 335, 41, 14, 29],
    [889, 506, 449, 336, 40, 14, 28],
    [1337, 506, 437, 336, 40, 14, 29],
  ]
  let version = 0
  let db = { mine: [], shelf: [], letters: [], orders: [], gifts: [], foam: [], carried: null }
  let selected = locals[0].id,
    page = 0,
    visible = locals,
    busy = false
  let draft,
    choice,
    lastOrder,
    tab = 'mine',
    clean,
    refresh,
    current,
    sound = false,
    ac,
    noticeTimer
  const safe = (s) =>
    String(s ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    )
  const slug = () => [...db.shelf, ...locals].find((x) => x.id === selected) || locals[0]
  const my = (id) => db.mine.find((c) => c.id === id)
  const invitationFor = (id) => db.letters.find((l) => !l.incoming && l.cupId === id && l.kind === 'invite')
  const format = (t) => new Date(t).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })
  const btn = (cmd, text, style = '', key = '') =>
    '<button type="button" data-cmd="' +
    cmd +
    '" class="' +
    style +
    '" data-id="' +
    safe(key) +
    '">' +
    text +
    '</button>'
  function bell(note = 520) {
    if (!sound || !window.AudioContext) return
    ac ??= new AudioContext()
    if (ac.state === 'suspended') void ac.resume()
    const gain = ac.createGain(),
      wave = ac.createOscillator()
    wave.frequency.value = note
    wave.connect(gain).connect(ac.destination)
    gain.gain.setValueAtTime(0.072, ac.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.53)
    wave.start()
    wave.stop(ac.currentTime + 0.55)
  }
  function toast(text) {
    clearTimeout(noticeTimer)
    const el = dialog.open ? $('feedback') : $('notice')
    if (!el) return
    el.hidden = false
    el.textContent = text
    noticeTimer = setTimeout(() => (el.hidden = true), 4000)
  }
  function office() {
    if (parent !== window) parentEvent('cup:office')
    else location.assign('/town?lang=zh&play=office&space=' + encodeURIComponent(space))
  }
  function parentEvent(type, detail) {
    if (window.parent !== window) window.parent.postMessage({ type, detail }, location.origin)
  }
  // Match keepsakes.receipts. A tab acknowledges its own rendered rows only.
  // Reading a letter's status never clears the messages inside a closed chat.
  function seenKeys() {
    try {
      const keys = JSON.parse(localStorage.getItem(readKey) || '[]')
      if (Array.isArray(keys)) return new Set(keys)
    } catch {}
    return new Set()
  }
  const statusKey = (l) => l.id + '-' + l.status
  const incomingMessages = (l) => l.messages.filter((m) => !m.mine).map((m) => m.id)
  function receiptGroups() {
    return {
      mine: db.mine.filter((c) => c.uses).map((c) => c.id + '-' + c.uses),
      foam: (db.foam || []).map((piece) => 'foam-' + piece.id),
      gifts: db.gifts.filter((g) => g.incoming || g.status === 'claimed').map((g) => g.id),
      letters: db.letters.filter((l) => l.incoming || l.status === 'accepted').map(statusKey),
      messages: db.letters.flatMap(incomingMessages),
    }
  }
  function unreadTabs() {
    const seen = seenKeys()
    const groups = receiptGroups()
    const count = (keys) => keys.filter((key) => !seen.has(key)).length
    return {
      mine: count(groups.mine),
      foam: count(groups.foam),
      gifts: count(groups.gifts),
      letters: count(groups.letters) + count(groups.messages),
    }
  }
  function updateBadges() {
    const unread = unreadTabs()
    $('box').classList.toggle('unseen', Object.values(unread).some(Boolean))
    if (current === 'box')
      dialog.querySelectorAll('[data-cmd="tab"]').forEach((b) => {
        b.dataset.unread = String(unread[b.dataset.id] || 0)
      })
  }
  let displayed = []
  function acknowledge(keys) {
    displayed = keys
    if (document.hidden || !keys.length) return
    const seen = seenKeys()
    if (keys.every((key) => seen.has(key))) return
    for (const key of keys) seen.add(key)
    try {
      localStorage.setItem(readKey, JSON.stringify([...seen].slice(-10000)))
    } catch {}
    updateBadges()
  }
  function firstTab() {
    const unread = unreadTabs()
    if (unread.foam) return 'foam'
    if (unread.letters) return 'letters'
    if (unread.gifts) return 'gifts'
    return 'mine'
  }
  // A failed transfer may already have been committed. Reuse the key until
  // the next definitive response. The cafe serializes writes with its busy flag.
  let uncertain = null
  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key === tokenKey) location.reload()
  })
  async function request(action, fields = {}) {
    if(localStorage.getItem(tokenKey)!==token) throw Error('旅人身份已变更，请刷新页面。')
    const seq = ++version
    const opt = { headers: { Authorization: 'Bearer ' + token }, redirect:'error', cache:'no-store', referrerPolicy:'no-referrer' }
    if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) opt.signal = AbortSignal.timeout(20000)
    if (action) {
      opt.method = 'POST'
      opt.headers['Content-Type'] = 'application/json'
      opt.body = JSON.stringify({ action, ...fields })
      const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(opt.body))
      const fingerprint = new Uint8Array(bytes).join('.')
      if (!uncertain || uncertain.fingerprint !== fingerprint || uncertain.until <= Date.now()) {
        uncertain = { fingerprint, key: crypto.randomUUID(), until: Date.now() + 120000 }
      }
      opt.headers['Idempotency-Key']=uncertain.key
    }
    const response = await fetch(here, opt)
    if (!response.headers.get('content-type')?.includes('application/json'))
      throw Error('小镇服务暂时没连上，请稍后再试。')
    const result = await response.json()
    if (action && response.status < 500 && response.status !== 408) uncertain=null
    if (localStorage.getItem(tokenKey)!==token) throw Error('旅人身份已变更，请刷新页面。')
    if (!response.ok) throw Object.assign(Error(result.error || '请稍后再试'), { status: response.status })
    if (!action && seq !== version) return
    db = result
    if (action) parentEvent('cup:changed')
    if (['foam', 'removeFoam', 'update', 'block'].includes(action)) parentEvent('cup:trail-changed')
    list()
  }
  function mug(c, full = false) {
    const mark = full ? '<i class="steam"></i><i class="steam s2"></i><i class="steam s3"></i>' : ''
    if (c.shape)
      return (
        '<span class="mug handmade" style="--top:' +
        (68 - c.shape.tall) * 1.25 +
        '%"><canvas width="96" height="80" data-pot="' +
        safe(JSON.stringify(c.shape)) +
        '" data-full="' +
        (full ? 1 : 0) +
        '"></canvas>' +
        mark +
        '</span>'
      )
    const [x, y, w, h, m, t, r] = shots[c.sprite]
    return (
      '<span class="mug" style="aspect-ratio:' +
      w +
      '/' +
      h +
      ';--top:' +
      t +
      '%;--center:' +
      m +
      '%;--rx:' +
      r +
      '%"><span class="crop"><img alt="" draggable="false" src="./art/cups.webp" style="width:' +
      177400 / w +
      '%;left:-' +
      (x * 100) / w +
      '%;top:-' +
      (y * 100) / h +
      '%"></span>' +
      (full ? '<span class="foam"></span>' : '') +
      mark +
      '</span>'
    )
  }
  function paintPots(root) {
    root
      .querySelectorAll('[data-pot]')
      .forEach((c) => Pottery.paint(c, JSON.parse(c.dataset.pot), c.dataset.full === '1'))
  }
  function list() {
    visible = [...db.shelf, ...locals]
    const target = visible.findIndex((x) => x.id === selected)
    if (target === -1) {
      selected = visible[0].id
      if (!dialog.open) showMissing()
    }
    page = Math.max(0, Math.floor(target / 8))
    const total = Math.ceil(visible.length / 8)
    $('shelves').innerHTML =
      visible
        .slice(page * 8, page * 8 + 8)
        .map(
          (c, i) =>
            '<button class="slot" data-cmd="select" data-id="' +
            c.id +
            '" aria-label="' +
            (c.shape ? '手捏的杯子 ' + (i + 1) : safe(c.name)) +
            '" aria-pressed="' +
            (selected === c.id) +
            '"><span class="shadow"></span>' +
            mug(c) +
            '<span class="cursor"></span></button>',
        )
        .join('') +
      (total > 1
        ? '<div class="pager">' +
          btn('prev', '◀') +
          '<span>' +
          (page + 1) +
          ' / ' +
          total +
          '</span>' +
          btn('next', '▶') +
          '</div>'
        : '')
    paintPots($('shelves'))
    updateBadges()
    const cup = slug()
    $('line').innerHTML =
      '<b>今天想用哪只杯子？</b><span>' +
      (cup.shape ? '这是镇民亲手捏的。等咖啡好了，再看杯底的纸条。' : '每只杯子，都藏着一个小镇故事。') +
      '</span>'
  }
  function release() {
    displayed = []
    clean?.()
    clean = undefined
    clearInterval(refresh)
    refresh = undefined
  }
  function hide() {
    release()
    dialog.close()
    $('screen').replaceChildren()
    current = ''
    parentEvent('cup:presence', 'coffee')
    list()
  }
  function show(view, title, kicker, inside, wide = false) {
    release()
    current = view
    parentEvent('cup:presence', ['wheel', 'kiln', 'later', 'write', 'proof'].includes(view) ? 'clay' : 'coffee')
    dialog.className = wide ? 'wide' : ''
    $('screen').innerHTML =
      '<div class="inside"><header><div><small>' +
      safe(kicker) +
      '</small><h2 id="heading" tabindex="-1">' +
      safe(title) +
      '</h2></div><button class="close" aria-label="关闭" data-cmd="close">×</button></header>' +
      inside +
      '<p class="feedback" role="status" id="feedback" hidden></p></div>'
    paintPots(dialog)
    if (!dialog.open) dialog.showModal()
    $('heading').focus({ preventScroll: true })
    dialog.scrollTop = 0
  }
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault()
    if (!busy) hide()
  })
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog && !busy) hide()
  })
  function plate(c, filled = false) {
    return '<div class="plate">' + mug(c, filled) + '</div>'
  }
  // The same brush works on a 7×7 enamel stamp or 9×9 milk foam.
  // Only bounded palette indices are ever stored or sent to the café.
  function pixels(size, names, colors) {
    return (
      '<div class="pixel-desk"><div class="swatches">' +
      names.map((name, i) =>
        '<button type="button" data-ink="' + i + '" aria-pressed="' + (i === 1) +
        '" title="' + name + '" aria-label="' + name + '" style="--color:' + (colors[i] || '#ebc9a2') +
        '">' + (i ? '' : '<span>×</span>') + '</button>',
      ).join('') +
      '<button type="button" id="wipe" class="flat">清空</button></div>' +
      '<div class="pixel-grid" id="matrix" style="--side:' + size + '">' +
      Array.from({ length: size * size }, (_, i) =>
        '<button class="flat" data-pixel="' + i + '" type="button" tabindex="' + (i ? -1 : 0) + '"></button>',
      ).join('') + '</div></div>'
    )
  }
  function brush(size, names, palette, get, set, snapshot) {
    const surface = $('matrix')
    const tiles = dialog.querySelectorAll('[data-pixel]')
    const inks = dialog.querySelectorAll('[data-ink]')
    let ink = 1, pointer, last
    function render() {
      const cells = get(), colors = palette()
      tiles.forEach((el, i) => {
        el.style.backgroundColor = colors[cells[i]]
        el.setAttribute('aria-label', (Math.floor(i / size) + 1) + ' 行 ' + (i % size + 1) + ' 列 · ' + names[cells[i]])
      })
    }
    function apply(next) {
      set(next)
      render()
    }
    inks.forEach((el, color) => {
      el.onclick = () => {
        ink = color
        inks.forEach((b) => b.setAttribute('aria-pressed', String(b === el)))
      }
    })
    $('wipe').onclick = () => {
      snapshot()
      apply(Array(size * size).fill(0))
    }
    function stroke(e) {
      const box = surface.getBoundingClientRect()
      const x = Math.floor(size * (e.clientX - box.left) / box.width)
      const y = Math.floor(size * (e.clientY - box.top) / box.height)
      if (x < 0 || x >= size || y < 0 || y >= size) {
        last = undefined
        return
      }
      const dx = x - (last?.x ?? x), dy = y - (last?.y ?? y)
      if (last && !dx && !dy) return
      const steps = Math.max(1, Math.abs(dx), Math.abs(dy))
      const cells = [...get()]
      for (let i = 0; i < steps; i++) {
        cells[Math.round(y - dy * i / steps) * size + Math.round(x - dx * i / steps)] = ink
      }
      last = { x, y }
      apply(cells)
    }
    surface.onpointerdown = (e) => {
      if (pointer !== undefined || e.button !== 0) return
      e.preventDefault()
      pointer = e.pointerId
      surface.setPointerCapture(pointer)
      snapshot()
      stroke(e)
    }
    surface.onpointermove = (e) => {
      if (e.pointerId === pointer) stroke(e)
    }
    surface.onlostpointercapture = () => { pointer = last = undefined }
    tiles.forEach((tile, i) => {
      tile.onclick = (e) => {
        if (e.detail) return
        snapshot()
        const cells = [...get()]
        cells[i] = ink
        apply(cells)
      }
      tile.onkeydown = (e) => {
        const jump = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -size, ArrowDown: size }[e.key]
        if (!jump || !tiles[i + jump]) return
        e.preventDefault()
        tile.tabIndex = -1
        tiles[i + jump].tabIndex = 0
        tiles[i + jump].focus()
      }
    })
    render()
    return render
  }
  function orderMenu() {
    if (!visible.some((cup) => cup.id === selected)) return showMissing()
    choice = slug()
    show(
      'order',
      '要喝点什么？',
      '晴光咖啡馆 · 今日菜单',
      '<div class="spread">' +
        plate(choice) +
        '<div class="drinklist">' +
        drinks
          .map((d, i) =>
            btn(
              'brew',
              '<b>' +
                d +
                '</b><small>' +
                ['牛奶、桂花和一点蜂蜜', '浅烘，白花与柑橘香', '不含咖啡，一小撮海盐'][i] +
                '</small>',
              'drink',
              i,
            ),
          )
          .join('') +
        '</div></div><div class="actions">' +
        btn('cancel', '换只杯子', 'flat') +
        '<small>出杯只记一次使用，不公开客人身份。</small></div>',
    )
  }
  function showMissing(offline = false) {
    show(
      'unavailable',
      offline ? '暂时连不上杯架' : '这只杯子不在架上',
      '晴光咖啡馆',
      '<p>' +
        (offline ? '还没查到这只杯子，请稍后重试。' : '杯子可能已被取回，或来自另一间小镇。没有替你点单。') +
        '</p><div class="actions">' +
        btn('cancel', '重新挑杯', 'cta') +
        '</div>',
    )
  }
  async function brew(i) {
    const drink = drinks[i]
    show(
      'brew',
      '正在为你冲一杯…',
      drink,
      '<div class="pour">' + plate(choice, true) + '</div><p class="center">稍等，Koji 正把纸条压在杯垫下面。</p>',
    )
    const id = crypto.randomUUID()
    const stillHere = () => current === 'brew'
    if (choice.shape) {
      try {
        await request('order', { cupId: choice.id, drink, requestId: id })
      } catch (err) {
        if (err.status === 404) {
          await request().catch(() => {})
          showMissing()
          return
        }
        if (selected === choice.id) orderMenu()
        else showMissing()
        throw err
      }
      lastOrder = db.orders.find((o) => o.cup.id === choice.id && o.drink === drink)
    } else {
      lastOrder = { id, cup: choice, drink, createdAt: Date.now() }
    }
    if (!lastOrder) throw Error('杯子不在架上了，换一只吧。')
    parentEvent('cup:ordered')
    if (!stillHere()) return
    const timer = setTimeout(
      () => {
        if (!stillHere()) return
        bell(740)
        show(
          'ready',
          '你的' + drink + '好了',
          '晴光咖啡馆 · 靠窗座位',
          '<div class="spread">' +
            plate(lastOrder.cup, true) +
            '<button class="envelope" data-cmd="unfold" aria-label="打开杯底的纸条"><span class="paper-fold"><i>♥</i></span><b>打开杯底的纸条 →</b></button></div><div class="actions">' +
            btn('return', '只喝咖啡，放回杯子', 'flat') +
            btn('foam', '画一朵拉花', 'cta') +
            '</div>',
        )
      },
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 180 : 1900,
    )
    clean = () => clearTimeout(timer)
  }
  function foamPrint(cells, shape) {
    const glaze = shape ? Pottery.glazes[shape.glaze]?.[1] : '#ce7540'
    return '<div class="foam-print" role="img" aria-label="客人画的拉花" style="--glaze:' + glaze + '">' +
      cells.map((v) => '<i style="background:' + foamInk[v] + '"></i>').join('') + '</div>'
  }
  let drawing
  function foamDesk() {
    const { id, cup, own } = lastOrder
    if (!drawing || drawing.id !== id) drawing = { id, cells: Array(81).fill(0) }
    const sharing = cup.active && cup.foam && !own && !Object.hasOwn(lastOrder, 'foamId')
    const names = ['咖啡', '奶白', '焦糖', '抹茶']
    const mark = cup.shape?.mark
    const glaze = cup.shape ? Pottery.glazes[cup.shape.glaze]?.[1] : '#ce7540'
    show(
      'foam', '在奶泡上画一笔', lastOrder.drink + ' · 晴光咖啡馆',
      '<div class="spread"><div class="coffee-grid" style="--glaze:' + glaze + '">' +
      pixels(9, names, foamInk) + '</div><div class="controls">' +
      plate(cup, true) +
      '<small>用手指或鼠标拖着画，也可以用方向键和空格键落笔。</small><div class="actions">' +
      '<button id="backStroke" type="button" class="flat">撤销</button>' +
      '<button id="trace" type="button">' + (mark ? '拓下杯印' : '印一颗心') + '</button>' +
      '</div></div></div><small>' +
      (sharing
        ? '作者邀请你一起画。公开后，小镇能看见拉花和原杯，作者会收到画。不会附上你的身份或杯底信。每单限一次，可在小票匣撤回。'
        : '这次只在这里画着玩。可以存一张图片，不会给作者发消息。') +
      '</small><div class="actions">' + btn('unfold', '看杯底信', 'flat') +
      btn('save-drawing', '存一张图') + (sharing ? btn('share-foam', '匿名公开拉花', 'cta') : '') +
      '</div>', true,
    )
    const history = []
    const undo = $('backStroke')
    undo.disabled = true
    function snapshot() {
      history.push([...drawing.cells])
      if (history.length > 48) history.shift()
      undo.disabled = false
    }
    const render = brush(9, names, () => foamInk, () => drawing.cells, (cells) => { drawing.cells = cells }, snapshot)
    undo.onclick = () => {
      if (history.length) drawing.cells = history.pop()
      undo.disabled = !history.length
      render()
    }
    $('trace').onclick = () => {
      snapshot()
      const pattern = mark || '0110110' + '1211111' + '1111111' + '0111110' + '0011100' + '0001000' + '0000000'
      drawing.cells.fill(0)
      Array.from(pattern).forEach((v, i) => { drawing.cells[10 + (i % 7) + Math.floor(i / 7) * 9] = Number(v) })
      render()
    }
  }
  const cupLink = (id) => location.origin + '/?cup=' + encodeURIComponent(id) + '&space=' + encodeURIComponent(space)
  const pieceLink = (id) => location.origin + '/town?piece=' + encodeURIComponent(id) + '&space=' + encodeURIComponent(space)
  function openPiece(id) {
    if (parent !== window) parentEvent('cup:piece', id)
    else location.assign(pieceLink(id))
  }
  async function saveCard(shape, cells, url) {
    const { downloadCard } = await import('./receipt.js')
    await downloadCard(shape, cells, url)
    toast(url ? '小票已生成，只附作品和入口。' : '已生成一张不带链接的画。')
  }
  function unfold() {
    if (!lastOrder || lastOrder.cup.active === false) return showMissing()
    const c = lastOrder.cup,
      local = !c.shape
    const canReply = c.mode > 0 && !lastOrder.own && !lastOrder.echoed && !local
    const invitation = invitationFor(c.id)
    const held = db.carried?.id === c.id
    show(
      'letter',
      c.name || '一只无名的杯子',
      lastOrder.drink + ' · ' + (local ? '镇民来信' : lastOrder.own ? '我留下的信' : '杯底来信'),
      '<div class="spread letter">' +
        plate(c, true) +
        '<article><small>给选中这只杯子的你</small><p>' +
        safe(c.story || '这只杯子没有附信。愿你有片安静的午后。') +
        '</p><b>— ' +
        safe(c.alias || '一位镇民') +
        '</b><small>' +
        safe(c.bio || '') +
        '</small></article></div><div class="actions">' +
        btn('return', held ? '放下随身杯' : '静静放回杯子', canReply ? '' : 'cta') +
        (lastOrder.foamId ? btn('piece', '看我的拉花', '', lastOrder.foamId) : btn('foam', '画拉花')) +
        (canReply
          ? btn('echo', '匿名留一句', c.mode === 1 ? 'cta' : '') +
            (c.mode === 2 && !invitation ? btn('invite', '想认识你', 'cta') : '')
          : '') +
        '</div><footer>' +
        (local
          ? '<small>小镇角色的故事 · 不接收回信</small>' + btn('make', '我也捏一个 →', 'flat')
          : btn('save', lastOrder.saved ? '取消收藏' : '收藏杯子', 'flat') +
            btn('desk', held ? '回到工位' : '带去工位', 'flat', c.id) +
            '<small>' +
            carryHint +
            '</small>' +
            (invitation?.status === 'accepted'
              ? btn('table', '继续两人桌对话', 'cta', invitation.id)
              : invitation?.status === 'pending'
                ? btn('letters', '已发邀请 · 去小票匣', 'flat')
                : invitation
                  ? '<small>相识已结束，每只杯子只能邀请一次。</small>'
                  : '') +
            (lastOrder.echoed
              ? '<small>已送出心意</small>'
              : !c.mode
                ? '<small>作者只分享，不收信。</small>'
                : '')) +
        '</footer>',
      true,
    )
  }
  function answer(kind) {
    const invite = kind === 'invite'
    show(
      kind,
      invite ? '留下一张相识邀请' : '一张匿名回音',
      lastOrder.cup.name,
      '<p>' +
        (invite
          ? '先给对方一段自我介绍。对方同意后才能在这里继续聊。'
          : '只有制作者能看到这句话。纸条不署名，对方无法回复。') +
        '</p><textarea id="answer" maxlength="240" rows="5" aria-label="写下你的话" placeholder="' +
        (invite ? '我也在画画，想和你聊聊…' : '恰好我今天也…') +
        '"></textarea><small>只可送出一次，请勿填写电话、地址等私人信息。</small><div class="actions">' +
        btn('unfold', '放回信封', 'flat') +
        btn('send', invite ? '送出邀请' : '送出回音', 'cta', kind) +
        '</div>',
    )
  }
  const ranges = [
    ['rim', '杯口', 18, 31],
    ['belly', '杯身', 19, 33],
    ['tall', '高度', 38, 57],
    ['lean', '歪一歪', -6, 6],
    ['dent', '捏个凹口', -6, 6],
  ]
  function storedShape(p) {
    if (!p) return
    const shape = {}
    for (const [k, , min, max] of [...ranges, ['stamp', '', 0, 3], ['glaze', '', 0, 5]]) {
      if (p[k] === undefined && (k === 'lean' || k === 'dent')) continue
      if (!Number.isInteger(p[k]) || p[k] < min || p[k] > max) return
      shape[k] = p[k]
    }
    if (typeof p.mark === 'string' && /^[0-3]{49}$/.test(p.mark)) shape.mark = p.mark
    return shape
  }
  function waitingPot() {
    try {
      const pot = JSON.parse(localStorage.getItem(kilnKey))
      const shape = storedShape(pot?.shape)
      if (shape && Number.isFinite(pot.at)) return { shape, at: pot.at }
    } catch {}
  }
  function cupDraft() {
    draft = {
      name: '',
      alias: '',
      bio: '',
      story: '',
      mode: 0,
      foam: false,
      shape: { rim: 25, belly: 29, tall: 49, glaze: 0, stamp: 0 },
    }
    const pot = waitingPot()
    if (pot) {
      draft.shape = { ...pot.shape }
      const ready = kilnReady() >= pot.at
      show(
        'kiln',
        ready ? '等你来开窑' : '陶窑里还有一只杯子',
        '海湾陶艺馆 · 等候中',
        plate(pot) +
          '<p>' +
          (ready
            ? '专注结束了。你的杯子也烧好了。'
            : '只在这个浏览器保留杯型。可以去专注一轮，再回来开窑，也可以现在取出。') +
          '</p><div class="actions">' +
          btn('wheel', '回陶轮调整', 'flat') +
          (ready ? '' : btn('work', '去共享办公')) +
          btn('write', ready ? '开窑 · 写纸条' : '现在开窑', 'cta') +
          '</div>',
      )
      return
    }
    // A phone may have shaped a cup on this tab before the kiln opens.
    // Never consume its handoff while another piece is waiting in the kiln.
    try {
      const key = 'poptown.remote.shape.' + space
      const shape = storedShape(JSON.parse(sessionStorage.getItem(key)))
      if (shape) {
        draft.shape = shape
        sessionStorage.removeItem(key)
      }
    } catch {}
    wheel()
  }
  function wheel() {
    const names = ['擦掉', '瓷白', '蜜金', '桑葚']
    const options = (k, values) =>
      values
        .map(
          ([title, color], i) =>
            '<button data-cmd="' +
            k +
            '" data-id="' +
            i +
            '" aria-label="' +
            title +
            '" title="' +
            title +
            '" aria-pressed="' +
            (draft.shape[k] === i && !(k === 'stamp' && draft.shape.mark)) +
            '" ' +
            (k === 'glaze' ? 'style="--color:' + color + '"' : '') +
            '>' +
            (k === 'glaze' ? '' : title) +
            '</button>',
        )
        .join('')
    show(
      'wheel',
      '先捏一只自己的杯子',
      '陶艺馆 · 1 / 3',
      '<div class="spread"><div class="sculpt"><div class="turntable"><canvas id="wheel" width="96" height="80" aria-label="陶轮，可以拖动杯子边缘"></canvas></div><small>拖边缘调宽，往上拉高。按住中间往左右推，试试捏歪一点。</small><div id="camera"></div><div id="camStatus" role="status"></div>' +
        btn('camera', '开启手势拉坯', 'flat') +
        '<small>可选 · 手势在本机识别，不保存影像</small></div><div class="controls">' +
        ranges
          .map(
            ([k, n, min, max]) =>
              '<label class="range">' +
              n +
              '<input aria-label="' +
              n +
              '" id="' +
              k +
              '" type="range" value="' +
              (draft.shape[k] ?? 0) +
              '" min="' +
              min +
              '" max="' +
              max +
              '"></label>',
          )
          .join('') +
        '<b>釉色</b><div class="swatches">' +
        options('glaze', Pottery.glazes) +
        '</div><b>印花</b><div class="stamps">' +
        options('stamp', Pottery.stamps) +
        '</div><details class="handmark"' + (draft.shape.mark ? ' open' : '') +
        '><summary>自己画一枚杯印</summary><small>拖动画格，选印花可以换回原图。</small>' +
        pixels(7, names, Pottery.enamel || []) +
        '</details></div></div><div class="actions">' +
        btn('undo', '撤销', 'flat') +
        btn('shuffle', '随手捏一个', 'flat') +
        btn('later', '专注后开窑') +
        btn('write', '入窑 · 写纸条', 'cta') +
        '</div>',
      true,
    )
    const canvas = $('wheel')
    const history = []
    const undo = dialog.querySelector('[data-cmd="undo"]')
    undo.disabled = true
    function snapshot() {
      const previous = history.at(-1)
      if (previous && JSON.stringify(previous) === JSON.stringify(draft.shape)) return
      history.push({ ...draft.shape })
      if (history.length > 48) history.shift()
      undo.disabled = false
    }
    function draw() {
      Pottery.paint(canvas, draft.shape)
    }
    const redrawMark = brush(
      7, names, () => [Pottery.glazes[draft.shape.glaze]?.[1], ...(Pottery.enamel || []).slice(1)],
      () => [...(draft.shape.mark || '0'.repeat(49))].map(Number),
      (cells) => {
        draft.shape.mark = cells.join('')
        dialog.querySelectorAll('[data-cmd="stamp"]').forEach((el) => el.setAttribute('aria-pressed', 'false'))
        draw()
      },
      snapshot,
    )
    // The button handlers run before the delegated color/stamp handler.
    dialog.querySelectorAll('[data-cmd="glaze"],[data-cmd="stamp"]').forEach((b) => {
      b.addEventListener('click', () => queueMicrotask(redrawMark))
    })
    dialog
      .querySelectorAll('[data-cmd="glaze"],[data-cmd="stamp"],[data-cmd="shuffle"]')
      .forEach((el) => (el.onclick = snapshot))
    undo.onclick = () => {
      if (!history.length) return
      draft.shape = history.pop()
      undo.disabled = !history.length
      for (const [k] of ranges) $(k).value = draft.shape[k] ?? 0
      dialog
        .querySelectorAll('[data-cmd="glaze"],[data-cmd="stamp"]')
        .forEach((el) =>
          el.setAttribute('aria-pressed', String(draft.shape[el.dataset.cmd] === Number(el.dataset.id) &&
            !(el.dataset.cmd === 'stamp' && draft.shape.mark))),
        )
      redrawMark()
      draw()
    }
    for (const [k] of ranges) {
      $(k).onpointerdown = snapshot
      $(k).onkeydown = (e) => {
        if (!e.repeat) snapshot()
      }
    }
    draw()
    for (const [k] of ranges)
      $(k).oninput = (e) => {
        draft.shape[k] = Number(e.target.value)
        draw()
      }
    const adjust = (values) => {
      for (const [k, , min, max] of ranges)
        if (Number.isFinite(values[k])) {
          draft.shape[k] = limit(Math.round(values[k]), min, max)
          $(k).value = draft.shape[k]
        }
      draw()
    }
    let start
    canvas.onpointerdown = (e) => {
      snapshot()
      const r = canvas.getBoundingClientRect()
      start = {
        x: e.clientX,
        y: e.clientY,
        w: r.width / 96,
        dir: e.clientX < r.left + r.width * 0.41 ? -1 : 1,
        key: (e.clientY - r.top) / r.height < 0.44 ? 'rim' : 'belly',
        bend: Math.abs((e.clientX - r.left) / r.width - 0.41) < 0.12,
        ...draft.shape,
      }
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove = (e) => {
      if (!start) return
      adjust({
        ...(start.bend
          ? { lean: (start.lean || 0) + (e.clientX - start.x) / (start.w * 2) }
          : { [start.key]: start[start.key] + (start.dir * (e.clientX - start.x)) / start.w }),
        tall: start.tall + (start.y - e.clientY) / start.w,
      })
    }
    canvas.onlostpointercapture = () => {
      start = undefined
    }
    let cancel,
      alive = true
    const cam = dialog.querySelector('[data-cmd="camera"]')
    const stop = () => {
      cancel?.()
      cancel = null
      $('camera').replaceChildren()
      $('camStatus').textContent = ''
      cam.textContent = '开启手势拉坯'
    }
    clean = () => {
      alive = false
      stop()
    }
    cam.onclick = async () => {
      if (cancel) {
        stop()
        return
      }
      cam.disabled = true
      try {
        const { startHands } = await import('./hands/index.js')
        if (!alive) return
        cam.textContent = '关闭镜头'
        snapshot()
        cancel = startHands({
          container: $('camera'),
          getShape: () => ({ ...draft.shape }),
          onShape: adjust,
          onStatus: (text) => {
            if (alive) {
              $('camStatus').textContent = text
              if (!$('camera').childElementCount)
                queueMicrotask(() => {
                  cancel = null
                  cam.textContent = '开启手势拉坯'
                })
            }
          },
        })
      } catch {
        if (alive) $('camStatus').textContent = '手势暂不可用，请拖动杯子调整。'
      } finally {
        cam.disabled = false
      }
    }
  }
  function write() {
    show(
      'write',
      '留给选中它的人',
      '陶艺馆 · 2 / 3',
      '<div class="fields"><label>杯子名字<input id="name" maxlength="24" placeholder="比如，周一"></label><label>署名（可空）<input id="alias" maxlength="20" placeholder="一位镇民"></label></div><label>介绍一下自己（可空）<input id="bio" maxlength="100" placeholder="我在码头帮忙收缆绳。"></label><label>杯底的故事（可空）<textarea rows="4" id="story" maxlength="400" placeholder="我捏这只杯子的时候…"></textarea></label><b>希望怎样遇见对方？</b><div class="modes">' +
        help
          .map(
            (m, i) =>
              '<button data-cmd="mode" data-id="' +
              i +
              '" aria-pressed="' +
              (i === draft.mode) +
              '">' +
              m +
              '</button>',
          )
          .join('') +
        '</div><small id="desc">' +
        details[draft.mode] +
        '</small><div class="actions">' +
        btn('wheel', '回陶轮', 'flat') +
        btn('proof', '看看客人会收到什么', 'cta') +
        '</div>',
      true,
    )
    for (const k of ['name', 'alias', 'bio', 'story']) {
      $(k).value = draft[k]
      $(k).oninput = () => (draft[k] = $(k).value)
    }
  }
  function proof() {
    show(
      'proof',
      draft.name.trim() || '一只无名的杯子',
      '出窑 · 3 / 3 · 客人视角',
      '<div class="spread letter">' +
        plate(draft) +
        '<article><small>给选中这只杯子的你</small><p>' +
        safe(draft.story.trim() || '这只杯子没有附信。愿你有片安静的午后。') +
        '</p><b>— ' +
        safe(draft.alias.trim() || '一位镇民') +
        '</b><small>' +
        safe(draft.bio) +
        '</small></article></div><p><b>' +
        help[draft.mode] +
        '</b>　' +
        details[draft.mode] +
        '</p><label class="foam-opt"><input type="checkbox" id="allowFoam"' + (draft.foam ? ' checked' : '') +
        '>上架时，邀请客人在杯里画拉花</label><small>' + foamPolicy +
        '</small><small>放上杯架后，本房间点用它的客人都能看到这张纸条。请勿放入隐私信息。可在小票匣收回。</small><div class="actions">' +
        btn('write', '再改改', 'flat') +
        btn('private', '只收进小票匣') +
        btn('publish', '送到晴光咖啡馆', 'cta') +
        '</div>',
      true,
    )
    $('allowFoam').onchange = (event) => { draft.foam = event.target.checked }
  }
  function showBox(section = tab) {
    tab = section
    const buttons = [
      ['mine', '我的杯子'],
      ['foam', '拉花'],
      ['saved', '收藏'],
      ['letters', '回音'],
      ['gifts', '礼物'],
    ]
    let content = ''
    const seen = seenKeys()
    const row = (cup, title, body, actions) =>
      '<div class="row">' +
      (cup ? mug(cup) : '') +
      '<div><b>' +
      safe(title) +
      '</b>' +
      body +
      '<div class="actions">' +
      actions +
      '</div></div></div>'
    if (tab === 'mine') {
      content =
        (waitingPot()
          ? '<div class="actions">' +
            btn('make', kilnReady() >= waitingPot().at ? '专注完成 · 去开窑' : '取回窑里的杯子', 'cta') +
            '</div>'
          : '') +
          db.mine
            .map((c) =>
              row(
                c,
                c.name,
                '<small>' +
                  format(c.createdAt) +
                  ' · ' +
                  (c.active ? modes[c.mode] : '仅自己可见') +
                  ' · 被选中 ' +
                  c.uses +
                  ' 次</small>',
                btn('manage', '管理', '', c.id) +
                  btn('take', db.carried?.id === c.id ? '放下' : '随身带着', '', c.id) +
                  (c.active ? btn('share', '复制选杯链接', '', c.id) : '') +
                  btn('gift', '送出同款', '', c.id),
              ),
            )
            .join('') ||
        '<p>把你亲手捏的杯子摆上架。以后，来这里看看它被选中过几次。</p>' + btn('make', '去陶艺馆', 'cta')
    } else if (tab === 'foam') {
      content = (db.foam || []).map((piece) => {
        const c = my(piece.cupId)
        return row(c, '有人在《' + c.name + '》里画了拉花',
          '<small>' + format(piece.createdAt) + ' · 晴光咖啡 → 溪畔工坊</small>' + foamPrint(piece.cells, c.shape),
          btn('piece', '去看这幅画 →', 'cta', piece.id) + btn('manage', '回到原杯', '', c.id) +
          btn('card', '存拉花小票', 'flat', piece.id))
      }).join('') +
        db.orders.filter((o) => o.foamId).map((o) =>
          row(o.cup, '我画的拉花', '<small>' + safe(o.cup.name) + ' · 匿名公开</small>',
            btn('piece', '去看画', '', o.foamId) + btn('unfoam', '撤回拉花', 'flat', o.id)),
        ).join('') ||
        '<p>上架时勾选「邀请客人在杯里画拉花」，就能在这里收到客人的画。你画过并公开的拉花也收在这里。</p>'
    } else if (tab === 'saved') {
      content =
        db.orders
          .filter((o) => o.saved)
          .map((o) =>
            row(
              o.cup,
              o.cup.name,
              '<small>' + format(o.createdAt) + ' · ' + safe(o.drink) + '</small>',
              (o.cup.active ? btn('reread', '重新读信', '', o.id) : '') + btn('forget', '移出收藏', '', o.id),
            ),
          )
          .join('') || '<p>在杯底来信里收藏一只杯子，以后可以再来读。作者收回杯子后，纸条也会跟着收回。</p>'
    } else if (tab === 'letters') {
      content =
        db.letters
          .map((l) => {
            const c = my(l.cupId) || db.orders.find((o) => o.cup.id === l.cupId)?.cup
            const status = {
              pending: l.incoming ? '有人想认识你' : '等待对方点头',
              accepted: '两人桌已留好',
              sent: l.incoming ? '收到一张匿名回音' : '匿名回音已送出',
              closed: '已结束',
            }[l.status]
            let actions = ''
            if (l.status === 'pending')
              actions =
                (l.incoming ? btn('accept', '愿意聊聊', 'cta', l.id) : '') +
                btn('decline', l.incoming ? '婉拒' : '撤回', '', l.id)
            if (l.status === 'accepted') {
              const unread = incomingMessages(l).filter((id) => !seen.has(id)).length
              actions =
                btn('table', unread ? unread + ' 条新消息' : '继续聊天', 'cta', l.id) +
                btn('decline', '结束联系', '', l.id)
            }
            if (l.status !== 'closed') actions += btn('block', '屏蔽', 'flat', l.id)
            return row(
              c,
              status,
              '<small>' +
                format(l.createdAt) +
                ' · ' +
                safe(c?.name || '杯底来信') +
                '</small>' +
                (l.status === 'closed' ? '' : '<p>' + safe(l.body || '愿意一起坐坐吗？') + '</p>'),
              actions,
            )
          })
          .join('') || '<p>还没有新的回音。没有人知道谁读过纸条，只有主动回应才会留下信件。</p>'
    } else {
      content =
        '<form id="claim"><label>朋友送的领取口令<input name="code" maxlength="48" required autocomplete="off"></label><button class="cta">领取并带上</button></form><small>赠送杯子同款，不附带纸条、对话或身份。</small>' +
        db.gifts
          .map((g) =>
            row(
              g,
              g.status === 'closed'
                ? '口令已失效'
                : g.incoming
                  ? '收到的礼物'
                  : g.status === 'claimed'
                    ? '朋友已领取'
                    : '送给朋友的杯子',
              g.code ? '<code>' + safe(g.code) + '</code>' : '',
              g.code
                ? btn('copy', '复制口令', '', g.code) + btn('cancelGift', '撤回', '', g.id)
                : g.incoming
                  ? btn('take', db.carried?.id === g.cupId ? '放下' : '带上它', '', g.cupId)
                  : '',
            ),
          )
          .join('')
    }
    show(
      'box',
      '小票匣',
      '晴光咖啡馆 · 私人收件处',
      '<div class="tabs">' +
        buttons.map(([s, n]) => btn('tab', n, s === tab ? 'active' : '', s)).join('') +
        '</div>' +
        (db.carried
          ? row(
              db.carried,
              '随身杯',
              '<small>' + carryHint + '</small>',
              btn('putdown', '放下随身杯', '', db.carried.id),
            )
          : tab === 'mine' || tab === 'gifts'
            ? '<small>' + carryHint + '</small>'
            : '') +
        '<div class="rows">' +
        content +
        '</div><footer><small>当前浏览器的身份 · 同一房间</small>' +
        btn('reload', '刷新', 'flat') +
        '</footer>',
      true,
    )
    acknowledge(receiptGroups()[tab] || [])
    updateBadges()
    if ($('claim'))
      $('claim').onsubmit = async (e) => {
        e.preventDefault()
        await guarded(async () => {
          await request('claim', { code: e.target.code.value.trim() })
          showBox('gifts')
          toast('收到礼物了！')
        })
      }
  }
  function manage(id) {
    const c = my(id)
    show(
      'manage',
      c.name,
      '我的杯子 · ' + (c.active ? '已上架' : '私藏'),
      plate(c) + '<article><p>' +
        safe(c.story || '没有留信') +
        '</p><small>' +
        safe(c.alias || '匿名') +
        '　' +
        safe(c.bio) +
        '</small></article><div class="modes">' +
        modes.map((n, i) => btn('privacy', n, c.mode === i ? 'active' : '', id + '_' + i)).join('') +
        '</div><small>' +
        details[c.mode] +
        ' 关闭相识或撤下杯子，已有的两人桌会关闭。</small>' +
        (c.active ? '<div class="actions">' + btn('opt', c.foam ? '关闭拉花邀请' : '邀请客人画拉花', '', id) +
          ((db.foam || []).some((piece) => piece.cupId === id) ? btn('tab', '查看收到的画', 'cta', 'foam') : '') +
          btn('cup-card', '存选杯小票', '', id) + '</div><small>' + foamPolicy + '</small>' : '') +
        '<div class="actions">' +
        btn('box', '返回', 'flat') +
        btn('stl', '导出无把杯身 STL', '', id) +
        btn('withdraw', c.active ? '从杯架撤下' : '公开放上杯架', 'cta', id) +
        '</div>',
    )
  }
  function chatLog(id) {
    const item = db.letters.find((l) => l.id === id)
    if (!item || item.status !== 'accepted') {
      showBox('letters')
      return
    }
    if ($('log').dataset.last === item.messages.at(-1)?.id && item.messages.length) return
    $('log').innerHTML =
      item.messages
        .map(
          (m) =>
            '<p class="' +
            (m.mine ? 'outgoing' : '') +
            '"><b>' +
            (m.mine ? '我' : '对方') +
            '</b>　' +
            safe(m.body) +
            '</p>',
        )
        .join('') || '<small>从这只杯子聊起吧。</small>'
    $('log').dataset.last = item.messages.at(-1)?.id || ''
    $('log').scrollTop = $('log').scrollHeight
    acknowledge([statusKey(item), ...incomingMessages(item)])
  }
  function table(id) {
    if (!db.letters.some((l) => l.id === id && l.status === 'accepted')) {
      showBox('letters')
      toast('这张两人桌已结束。')
      return
    }
    show(
      'chat',
      '靠窗的两人桌',
      '仅你们两人可见',
      '<div id="log" role="log"></div><form id="sendChat"><input name="msg" maxlength="240" required aria-label="聊天内容" placeholder="一起喝一杯吗？"><button class="cta">发送</button></form><footer>' +
        btn('letters', '回小票匣', 'flat') +
        btn('decline', '结束联系', 'flat', id) +
        btn('block', '屏蔽', 'flat', id) +
        '</footer>',
    )
    chatLog(id)
    refresh = setInterval(async () => {
      if (busy) return
      try {
        await request()
        if (current === 'chat') chatLog(id)
      } catch {
        toast('连接中断，正在重试')
      }
    }, 3200)
    $('sendChat').onsubmit = (e) => {
      e.preventDefault()
      guarded(async () => {
        await request('chat', { letterId: id, body: e.target.msg.value.trim() })
        e.target.reset()
        chatLog(id)
      })
    }
  }
  async function guarded(fn) {
    if (busy) return
    busy = true
    try {
      await fn()
    } catch (err) {
      toast(err.message || '没能送达，请再试一次。')
    } finally {
      busy = false
    }
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text)
      toast('已复制')
    } catch {
      window.prompt('请复制', text)
    }
  }
  function audioIcon() {
    $('audio').innerHTML =
      '<svg viewBox="0 0 18 18"><path d="M2 6H5V4H7V2H9V16H7V14H5V12H2Z"/><path fill="none" stroke="#ffe1a3" stroke-width="2" d="' +
      (sound ? 'M11 6L13 9 11 12 M14 4L17 9 14 14' : 'M11 6L17 12M11 12L17 6') +
      '"/></svg>'
    $('audio').setAttribute('aria-pressed', String(sound))
    $('audio').setAttribute('aria-label', sound ? '关闭音效' : '开启音效')
  }
  async function act(el) {
    const { cmd, id } = el.dataset
    if (!cmd || cmd === 'camera') return
    bell(cmd === 'select' ? 440 + (visible.findIndex((c) => c.id === id) % 8) * 32 : 610)
    switch (cmd) {
      case 'select':
        if (id === selected) {
          orderMenu()
          break
        }
        selected = id
        list()
        document.querySelector('.slot[aria-pressed=true]')?.focus({ preventScroll: true })
        break
      case 'next':
      case 'prev': {
        const count = Math.ceil(visible.length / 8)
        selected = visible[((page + (cmd === 'prev' ? -1 : 1) + count) % count) * 8].id
        list()
        break
      }
      case 'about':
        show(
          'about',
          '杯底来信',
          'PopTown · 晴光咖啡馆',
          '<p>镇民把杯子寄放在这里。先挑杯、再选饮品。咖啡做好，想读的话就打开那张纸条。</p><p>你可以在陶艺馆捏一只自己的杯子，写下故事，自己决定要不要收到回应。</p><small>八只常驻杯来自虚构的小镇角色。手作杯来自本房间的玩家。身份保存在这个浏览器，清理站点数据会失去访问权。</small><div class="actions">' +
            btn('cancel', '挑一只杯子', 'cta') +
            btn('make', '自己捏', '') +
            '</div>',
        )
        break
      case 'music':
        sound = !sound
        audioIcon()
        bell()
        break
      case 'cat':
        toast('呼噜噜……橘猫给你让出了半个窗台。')
        bell(235)
        break
      case 'close':
      case 'cancel':
        hide()
        break
      case 'order':
        orderMenu()
        break
      case 'brew':
        await brew(Number(id))
        break
      case 'foam':
        foamDesk()
        break
      case 'save-drawing':
        if (!drawing.cells.some(Boolean)) return toast('先在奶泡上画一笔吧。')
        await saveCard(lastOrder.cup.shape, drawing.cells)
        break
      case 'share-foam': {
        if (!drawing.cells.some(Boolean)) return toast('先在奶泡上画一笔吧。')
        const orderId = lastOrder.id
        await request('foam', { orderId, cells: drawing.cells })
        lastOrder = db.orders.find((o) => o.id === orderId)
        if (!lastOrder?.foamId) return showBox('foam')
        const piece = lastOrder.foamId
        show('shared', '拉花留在晴光了', '晴光咖啡 → 溪畔工坊',
          foamPrint(drawing.cells, lastOrder.cup.shape) +
          '<small>杯子主人有一张新的小票。你的画可以带到工位上，变成桌边的旋律。</small><div class="actions">' +
          btn('unfold', '回杯底信', 'flat') + btn('copy', '复制画作链接', '', pieceLink(piece)) +
          btn('piece', '带去工位看看', 'cta', piece) + '</div>')
        break
      }
      case 'piece':
        openPiece(id)
        break
      case 'unfoam':
        if (!confirm('撤回后，原杯的小票也会消失。已经另存或改编的作品会保留。这一单不能再画第二次。')) return
        await request('removeFoam', { orderId: id })
        showBox('foam')
        break
      case 'opt': {
        const c = my(id)
        if (c.foam && !confirm('已收到的拉花会和原杯分开，重新开启也无法恢复。确定关闭吗？')) return
        await request('update', { cupId: id, foam: !c.foam })
        manage(id)
        break
      }
      case 'card': {
        await request()
        const piece = db.foam.find((p) => p.id === id)
        if (!piece) return showBox('foam')
        await saveCard(my(piece.cupId).shape, piece.cells, pieceLink(piece.id))
        break
      }
      case 'stl': {
        const cup = my(id)
        if (!cup) return showMissing()
        const { cupMesh, saveObject } = await import('./fabricate.js')
        saveObject(cupMesh(cup.shape), 'model/stl', 'PopTown-tumbler.stl')
        toast('杯身模型已导出，单位毫米。仅供造型参考。')
        break
      }
      case 'cup-card':
        await request()
        if (!my(id)?.active) return showMissing()
        await saveCard(my(id).shape, undefined, cupLink(id))
        break
      case 'unfold':
        unfold()
        break
      case 'return':
        if (lastOrder?.cup.id === db.carried?.id && db.carried) {
          await request('carry', { cupId: null, expectedCupId: db.carried.id })
        }
        hide()
        toast('杯子洗好了，又回到了架子上。')
        break
      case 'echo':
      case 'invite':
        if (cmd === 'invite') {
          await request()
          lastOrder = db.orders.find((o) => o.id === lastOrder.id)
          if (!lastOrder?.cup.active) return showMissing()
          if (lastOrder.cup.mode < 2 || lastOrder.echoed || invitationFor(lastOrder.cup.id)) {
            unfold()
            return
          }
        }
        answer(cmd)
        break
      case 'send':
        if (!$('answer').value.trim()) return toast('写点什么再投递吧。')
        await request(id, { orderId: lastOrder.id, body: $('answer').value.trim() })
        hide()
        toast(id === 'echo' ? '纸条已折好，只有制作者能收到。' : '邀请已送出，可以在小票匣等回音。')
        break
      case 'make':
        cupDraft()
        break
      case 'wheel':
        wheel()
        break
      case 'glaze':
      case 'stamp':
        draft.shape[cmd] = Number(id)
        if (cmd === 'stamp') delete draft.shape.mark
        dialog
          .querySelectorAll('[data-cmd="' + cmd + '"]')
          .forEach((b) => b.setAttribute('aria-pressed', String(b === el)))
        Pottery.paint($('wheel'), draft.shape)
        break
      case 'shuffle':
        for (const key of ['rim', 'belly', 'tall']) {
          const r = $(key)
          r.value = Number(r.min) + Math.floor(Math.random() * (Number(r.max) - Number(r.min) + 1))
          r.dispatchEvent(new Event('input'))
        }
        break
      case 'later':
        localStorage.setItem(kilnKey, JSON.stringify({ shape: draft.shape, at: Date.now() }))
        show(
          'later',
          '把火候交给时间',
          '海湾陶艺馆 · 封窑',
          plate(draft) +
            '<p>杯子已经入窑，只把杯型留在这个浏览器。去共享办公室开始一轮专注，回来点「小票匣」开窑。也可以随时提前取出。</p><div class="actions">' +
            btn('cancel', '先出去逛逛', 'flat') +
            btn('work', '去共享办公', 'cta') +
            '</div>',
        )
        break
      case 'work':
        office()
        break
      case 'write':
        write()
        break
      case 'mode':
        draft.mode = Number(id)
        dialog
          .querySelectorAll('[data-cmd="mode"]')
          .forEach((b) => b.setAttribute('aria-pressed', String(b === el)))
        $('desc').textContent = details[draft.mode]
        break
      case 'proof':
        proof()
        break
      case 'private':
      case 'publish':
        await request('create', {
          ...draft,
          active: cmd === 'publish',
          name: draft.name.trim() || '一只无名的杯子',
        })
        localStorage.removeItem(kilnKey)
        if (cmd === 'private') {
          showBox('mine')
          toast('收好啦。可以赠送同款，纸条只留在你这里。')
          break
        }
        selected = db.mine[0].id
        list()
        show('published', '你的杯子上架了', '海湾陶艺馆 → 晴光咖啡',
          plate(db.mine[0]) + '<small>链接直达这只杯子。小票只印杯子外形和选杯入口，点单后才能读信。去小票匣可以随时取回。</small>' +
          '<div class="actions">' + btn('cancel', '回杯架', 'flat') +
          btn('cup-card', '存选杯小票', '', selected) + btn('share', '复制选杯链接', 'cta', selected) + '</div>')
        break
      case 'box':
      case 'letters':
      case 'reload':
      case 'tab':
        await request()
        showBox(cmd === 'tab' ? id : cmd === 'reload' ? tab : cmd === 'letters' ? 'letters' : firstTab())
        break
      case 'block':
      case 'decline':
      case 'accept':
        if (
          cmd === 'block' &&
          !confirm('屏蔽后，双方对话会关闭，彼此在本镇看不到对方上架的杯子和作品。公开投屏和已领取的副本仍会保留。继续吗？')
        )
          return
        await request(cmd, { letterId: id })
        if (cmd === 'accept') table(id)
        else showBox('letters')
        break
      case 'table':
        table(id)
        break
      case 'manage':
        manage(id)
        break
      case 'withdraw':
      case 'privacy': {
        const [cupId, mode] = id.split('_')
        const c = my(cupId)
        if (
          c.active &&
          (cmd === 'withdraw' || (c.mode === 2 && Number(mode) !== 2)) &&
          !confirm('这会关闭本杯关联的两人桌和邀请。' +
            (cmd === 'withdraw' && c.foam ? '已收到的拉花也会和原杯分开，重新上架无法恢复。' : '') + '确定继续吗？')
        )
          return
        await request('update', cmd === 'withdraw' ? { cupId, active: !c.active } : { cupId, mode: Number(mode) })
        manage(cupId)
        break
      }
      case 'desk':
        await request('carry', { cupId: id })
        office()
        break
      case 'putdown':
        await request('carry', { cupId: null, expectedCupId: id })
        showBox()
        toast('已放下，其他人不会再看到你带着这只杯子。')
        break
      case 'take': {
        const cupId = db.carried?.id === id ? null : id
        await request('carry', cupId ? { cupId } : { cupId: null, expectedCupId: id })
        hide()
        toast(cupId ? '带上杯子了，回小镇看看吧。' : '已收好杯子。')
        break
      }
      case 'reread':
        await request()
        lastOrder = db.orders.find((o) => o.id === id)
        unfold()
        break
      case 'save':
        await request('save', { orderId: lastOrder.id, saved: !lastOrder.saved })
        lastOrder = db.orders.find((o) => o.id === lastOrder.id)
        unfold()
        break
      case 'forget':
        await request('save', { orderId: id, saved: false })
        showBox('saved')
        break
      case 'gift':
        await request('gift', { cupId: id })
        showBox('gifts')
        break
      case 'cancelGift':
        await request('cancelGift', { giftId: id })
        showBox('gifts')
        break
      case 'copy':
        await copy(id)
        break
      case 'share':
        await copy(cupLink(id))
        break
    }
  }
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-cmd]')
    if (el) guarded(() => act(el))
  })
  $('back').onclick = (e) => {
    if (parent !== window) {
      e.preventDefault()
      parentEvent('cup:exit')
    }
  }
  $('back').href = '/town?lang=zh&space=' + encodeURIComponent(space)
  if (parent !== window) $('back').lastChild.textContent = '回小镇'
  window.addEventListener('pagehide', release)
  window.addEventListener('storage', (e) => {
    if (e.key === readKey) updateBadges()
  })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) acknowledge(displayed)
  })
  async function start() {
    audioIcon()
    list()
    const view = params.get('view')
    // Clay is entirely local until firing. Start the wheel before fetching
    // the shared shelf so first play works even on a slow connection.
    if (view === 'make') cupDraft()
    try {
      await request()
      const linked = visible.find((c) => c.id === params.get('cup'))
      selected = linked?.id || visible[0].id
      list()
      if (params.has('cup') && !linked) showMissing()
      else if (linked && params.get('view') === 'order') orderMenu()
    } catch {
      if (params.has('cup')) showMissing(true)
      else toast('小镇服务暂未连接，可以先读读镇民的故事。')
    }
    if (view === 'box') {
      const receipt = params.get('receipt')
      const order = receipt && db.orders.find((o) => o.cup.id === receipt && o.cup.active)
      if (order) {
        lastOrder = order
        unfold()
      } else if (receipt && my(receipt)) manage(receipt)
      else if (receipt && db.gifts.some((g) => g.incoming && g.cupId === receipt)) showBox('gifts')
      else showBox(firstTab())
    }
    setInterval(() => {
      if (!document.hidden && (!dialog.open || current === 'box') && !busy) request().catch(() => {})
    }, 16000)
  }
  start()
})()
