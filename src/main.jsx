import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './plugins/index.js';
import App from './App.jsx';
import { STORAGE_KEY } from './store/WorkspaceContext.jsx';
import { clearAllAttachmentBlobs } from './utils/attachments.js';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('SELARAS ErrorBoundary:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetDemo = () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      clearAllAttachmentBlobs().catch(() => {});
    } catch {
      // Abaikan jika penyimpanan lokal tidak dapat diakses
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F4F4F4] p-4 text-[#1F1F1F] dark:bg-[#111110] dark:text-[#F4F4F0]">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-sm dark:border-neutral-800 dark:bg-[#191918]">
            <h1 className="text-lg font-semibold">Terjadi Kendala pada Aplikasi</h1>
            <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
              Halaman mengalami kesalahan tak terduga. Muat ulang halaman atau kembalikan data demo
              ke kondisi awal jika kendala berlanjut.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center justify-center rounded-xl bg-[#1F1F1F] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 cursor-pointer dark:bg-[#F4F4F0] dark:text-[#1F1F1F]"
              >
                Muat Ulang
              </button>
              <button
                type="button"
                onClick={this.handleResetDemo}
                className="inline-flex items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#1F1F1F] transition hover:bg-neutral-100 cursor-pointer dark:border-neutral-700 dark:bg-transparent dark:text-[#F4F4F0] dark:hover:bg-neutral-800"
              >
                Kembalikan Data Contoh
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
