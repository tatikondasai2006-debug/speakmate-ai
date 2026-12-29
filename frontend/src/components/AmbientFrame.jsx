// Decorative, non-interactive ambient background + four-corner screen border.
// Purely visual: no state, no event handlers, no effect on app logic.
export default function AmbientFrame() {
  return (
    <>
      <div className="sm-ambient-layer" aria-hidden="true">
        <div className="sm-ambient-orb sm-ambient-orb-a" />
        <div className="sm-ambient-orb sm-ambient-orb-b" />
        <div className="sm-ambient-orb sm-ambient-orb-c" />
      </div>
      <div className="sm-corner-frame" aria-hidden="true">
        <span className="sm-corner sm-corner-tl" />
        <span className="sm-corner sm-corner-tr" />
        <span className="sm-corner sm-corner-bl" />
        <span className="sm-corner sm-corner-br" />
      </div>
    </>
  );
}
