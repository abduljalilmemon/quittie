// Decorative, fixed background: glowing ocean orbs, a faint grid and a light beam.
// Purely visual (aria-hidden) and behind everything (-z-10).
export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* Glowing orbs */}
      <div className="absolute -top-1/4 -left-1/4 h-[60vmax] w-[60vmax] animate-float rounded-full bg-cyan-400/25 blur-[120px]" />
      <div className="absolute -right-1/4 -bottom-1/3 h-[65vmax] w-[65vmax] animate-float-slow rounded-full bg-blue-500/30 blur-[140px]" />
      <div className="absolute top-1/3 left-1/2 h-[35vmax] w-[35vmax] animate-float rounded-full bg-sky-300/15 blur-[110px]" />

      {/* Grid, fading out towards the edges */}
      <div
        className="absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "linear-gradient(rgb(126 240 255 / 0.08) 1px, transparent 1px), linear-gradient(90deg, rgb(126 240 255 / 0.08) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 70% 60% at 50% 40%, #000 30%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 70% 60% at 50% 40%, #000 30%, transparent 100%)",
        }}
      />

      {/* Horizon glow line */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent" />
    </div>
  );
}
