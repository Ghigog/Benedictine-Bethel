/** Shown the moment you tap into another room, while the server prepares it. */
export default function Loading() {
  return (
    <div className="loading" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span className="lbl">Opening the door…</span>
    </div>
  );
}
