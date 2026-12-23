import { useState, useEffect } from 'react'
import { climateAt, type Season, type Weather } from './climate'
import { StreetAmbience } from './ambience'
import type { Lang } from '../../../shared/street'

export function useEnvironment() {
  const [season, setSeason] = useState<Season | 'auto'>('auto')
  const [weather, setWeather] = useState<Weather | 'auto'>('auto')
  const [clock, update] = useState(Date.now)
  const [sound] = useState(() => new StreetAmbience())
  const [audio, setAudio] = useState<'on' | 'off' | 'pending' | 'failed'>('off')
  useEffect(() => {
    const refresh = () => update(Date.now())
    const timer = setInterval(refresh, 60000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      sound.disable()
    }
  }, [sound])
  async function toggleAudio() {
    if (audio === 'on') {
      sound.disable()
      setAudio('off')
    } else {
      setAudio('pending')
      setAudio((await sound.enable()) ? 'on' : 'failed')
    }
  }
  return {
    sound,
    season,
    setSeason,
    weather,
    setWeather,
    audio,
    toggleAudio,
    climate: climateAt(clock, season, weather),
  }
}

export function StreetSettings({
  environment: e,
  lang,
  classic,
  switchEdition,
}: {
  environment: ReturnType<typeof useEnvironment>
  lang: Lang
  classic: boolean
  switchEdition: () => void
}) {
  const zh = lang === 'zh'
  const seasons = zh
    ? { spring: '春', summer: '夏', autumn: '秋', winter: '冬' }
    : { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' }
  const weathers = zh
    ? { clear: '晴', rain: '雨', snow: '雪' }
    : { clear: 'Clear', rain: 'Rain', snow: 'Snow' }
  return (
    <div className="west-settings">
      {!classic && (
        <>
          <label>
            {zh ? '季节' : 'Season'}
            <select value={e.season} onChange={(event) => e.setSeason(event.target.value as typeof e.season)}>
              <option value="auto">
                {zh ? '自动' : 'Auto'} · {seasons[e.climate.season]}
              </option>
              {Object.entries(seasons).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {zh ? '天气' : 'Weather'}
            <select
              value={e.weather}
              onChange={(event) => e.setWeather(event.target.value as typeof e.weather)}
            >
              <option value="auto">
                {zh ? '自动' : 'Auto'} · {weathers[e.climate.weather]}
              </option>
              {Object.entries(weathers).map(([value, name]) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button aria-pressed={e.audio === 'on'} disabled={e.audio === 'pending'} onClick={e.toggleAudio}>
            {zh ? '环境音' : 'Ambience'}{' '}
            {e.audio === 'on'
              ? zh
                ? '开'
                : 'On'
              : e.audio === 'failed'
                ? zh
                  ? '重试'
                  : 'Retry'
                : e.audio === 'pending'
                  ? '…'
                  : zh
                    ? '关'
                    : 'Off'}
          </button>
        </>
      )}
      <button className="district-version" onClick={switchEdition}>
        {classic ? (zh ? '本区恢复新版' : 'Restore new district') : zh ? '本区切回旧版' : 'Classic district'}
      </button>
    </div>
  )
}
