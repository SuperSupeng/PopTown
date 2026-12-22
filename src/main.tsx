import AccountGate from './components/AccountGate'
import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { space } from './game/bayIdentity'
import { RoomRecovery } from './components/RoomRecovery'
import './styles.css'

const query = new URLSearchParams(location.search)
const lang = query.get('lang')
document.documentElement.lang = (lang || navigator.language).startsWith('zh') ? 'zh-CN' : 'en'

const route = location.pathname.replace(/\/$/, '')
const Page =
  route === '/remote'
    ? lazy(() => import('./game/remote/RemotePhone'))
    : route === '/window' || (route === '/screen' && query.has('space'))
      ? lazy(() => import('./game/living/WorldSurfaces'))
      : lazy(() => import('./App'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<div role="status">PopTown…</div>}>
      {space ? (
        <AccountGate>
          <Page />
        </AccountGate>
      ) : (
        <RoomRecovery />
      )}
    </Suspense>
  </StrictMode>,
)
