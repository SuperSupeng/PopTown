const webNotices = ['assets/poptown-scout/SKILL.md', 'cup/hands/vendor/NOTICE.md', 'cup/hands/vendor/LICENSE']

export function ordinary(path) {
  return !path.split('/').some((part) => !part || part.startsWith('.') || /[\\\x00-\x1f]/.test(part))
}

export function webFile(path) {
  return (
    ordinary(path) &&
    (webNotices.includes(path) ||
      [
        'index.html',
        'favicon.svg',
        'cup/index.html',
        'controller/build.html',
        'controller/poptown.py',
        'controller/poptown.hex',
        'controller/wing.svg',
      ].includes(path) ||
      /^(assets|cup)\/.+\.(?:m?js|css|png|svg|webp|task|wasm)$/.test(path))
  )
}
