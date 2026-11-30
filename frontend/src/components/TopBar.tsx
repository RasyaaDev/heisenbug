import type { PublicUser } from '../types/api';

interface TopBarProps {
  backendStatus: 'checking' | 'connected' | 'offline';
  dbState: string | null;
  user: PublicUser | null;
  loggingOut: boolean;
  onRecheckHealth: () => void;
  onLogout: () => void;
}

export function TopBar({
  backendStatus,
  dbState,
  user,
  loggingOut,
  onRecheckHealth,
  onLogout,
}: TopBarProps) {
  const pillClass =
    backendStatus === 'connected'
      ? 'status-pill is-ok'
      : backendStatus === 'offline'
        ? 'status-pill is-down'
        : 'status-pill';

  const statusText =
    backendStatus === 'connected'
      ? `Backend terhubung${dbState ? ` (DB: ${dbState})` : ''}`
      : backendStatus === 'offline'
        ? 'Backend tidak terjangkau'
        : 'Memeriksa backend...';

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-group">
          <h1 className="brand-title">Heisenbug AI Lab</h1>
          <span className="brand-subtitle">Mockup Uji Curhat-to-Plan &amp; Kapasitas</span>
        </div>

        <div className="topbar-actions">
          <span className={pillClass} role="status" aria-live="polite">
            <span className="status-dot" aria-hidden="true" />
            {statusText}
          </span>
          <button type="button" className="btn btn-sm" onClick={onRecheckHealth}>
            Cek koneksi
          </button>

          {user && (
            <>
              <span className="user-chip">
                {user.nama} (<span className="mono">@{user.usn}</span>)
              </span>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                disabled={loggingOut}
                onClick={onLogout}
              >
                {loggingOut ? 'Keluar...' : 'Keluar'}
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
