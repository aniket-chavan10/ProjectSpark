import React from "react";
import { LuRefreshCw, LuHouse, LuTriangleAlert } from "react-icons/lu";

/** Catches unexpected React render errors so users never see a blank white screen. */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    // Keep error visible in console for debugging
    console.error("ErrorBoundary caught an error:", error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleHome = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = "/";
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    const msg = this.state.error?.message || "An unexpected error occurred.";

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f6f9] px-4 py-12 text-slate-900">
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="h-[3px] bg-[#d4af57]" aria-hidden="true" />
          <div className="p-7 text-center sm:p-8">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0b1f3a]/5 text-[#0b1f3a]">
              <LuTriangleAlert className="h-6 w-6" aria-hidden="true" />
            </span>

            <h1 className="mt-4 font-display text-2xl font-extrabold uppercase tracking-wide text-[#0b1f3a]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              This page ran into an unexpected issue. Please try refreshing or head back to the home page.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0b1f3a] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#132f56]"
              >
                <LuRefreshCw className="h-4 w-4" aria-hidden="true" />
                Reload page
              </button>
              <button
                type="button"
                onClick={this.handleHome}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <LuHouse className="h-4 w-4" aria-hidden="true" />
                Go home
              </button>
            </div>

            <details className="mt-6 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left">
              <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Technical details
              </summary>
              <p className="mt-1.5 break-words font-mono text-xs text-slate-600">{msg}</p>
            </details>
          </div>
        </div>
      </div>
    );
  }
}
