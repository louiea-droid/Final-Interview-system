import { Component } from 'react';

const RETRY_MS = 30000;

/*
 * Catches a page that crashes, or one whose files are gone because a new
 * version was deployed while the tab was open. Admins get a Reload button.
 * Nobody is at the TV to press it, so /visual reloads itself.
 */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(_, previous) {
    if (!this.state.failed || previous.failed || !this.isTv()) return;
    this.timer = setInterval(async () => {
      // Reloading while offline would strand the TV on the browser's own error page
      const reachable = await fetch('/', { cache: 'no-store' }).then((r) => r.ok, () => false);
      if (reachable) window.location.reload();
    }, RETRY_MS);
  }

  componentWillUnmount() {
    clearInterval(this.timer);
  }

  isTv() {
    return window.location.pathname === '/visual';
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.isTv()) {
      return (
        <main className="crash-screen" role="alert">
          <h1>The board will be back in a moment</h1>
        </main>
      );
    }
    return (
      <main className="crash-screen" role="alert">
        <h1>Something went wrong</h1>
        <p>Reload the page to carry on. Anything you hadn't saved may be lost.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Reload
        </button>
      </main>
    );
  }
}
