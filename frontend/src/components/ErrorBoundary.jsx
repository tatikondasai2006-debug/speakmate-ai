import { Component } from "react";

/** Catches rendering crashes so a bug shows a recovery screen instead of a blank page. */
export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.error("UI error:", err); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="grid min-h-screen place-items-center px-4 text-center">
        <div><h1 className="text-3xl font-semibold">Something went wrong</h1>
          <p className="mt-2 text-charcoal-soft">Your saved interviews are safe. Reload the page to continue.</p>
          <button className="btn-primary mt-5" onClick={() => window.location.assign("/app")}>Reload</button></div>
      </main>
    );
  }
}
