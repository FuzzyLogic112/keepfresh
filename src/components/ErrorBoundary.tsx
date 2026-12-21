import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { errorMessage: null };

  static getDerivedStateFromError(error: Error): State {
    return { errorMessage: error?.message || String(error) };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[KeepFresh] Render error:', error, info);
  }

  private handleResetAndReload = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore cache cleanup failure
    }
    window.location.reload();
  };

  render() {
    if (this.state.errorMessage) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            padding: '24px',
            backgroundColor: '#F6F5F0',
            color: '#18181B',
            fontFamily: '"Microsoft YaHei UI", -apple-system, sans-serif',
          }}
        >
          <div
            style={{
              maxWidth: '460px',
              width: '100%',
              background: '#FFFFFF',
              border: '1px solid #E4E1D7',
              borderRadius: '16px',
              padding: '24px',
            }}
          >
            <h1 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '8px' }}>
              保鲜防忘 · 页面加载异常
            </h1>
            <p style={{ fontSize: '13px', color: '#52525B', lineHeight: 1.6, marginBottom: '12px' }}>
              页面渲染时遇到意外错误（常见原因：浏览器扩展拦截、隐私模式限制或旧缓存冲突）。
            </p>
            <pre
              style={{
                fontSize: '12px',
                background: '#FEF2F2',
                color: '#B91C1C',
                border: '1px solid #FECACA',
                borderRadius: '10px',
                padding: '10px 12px',
                overflowX: 'auto',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                marginBottom: '16px',
              }}
            >
              {this.state.errorMessage}
            </pre>
            <button
              type="button"
              onClick={() => void this.handleResetAndReload()}
              style={{
                width: '100%',
                padding: '10px 16px',
                borderRadius: '10px',
                border: 'none',
                background: '#0D6E6E',
                color: '#FFFFFF',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              清理页面缓存并重新加载
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
