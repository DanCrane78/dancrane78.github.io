/* take. in dep.: the site's safe-area equivalent of the shell SDK's
   SafeAreaTopScrim: a strip the height of the notch / status bar, in
   the page colour, fixed at the top so content scrolls under it. */
export function SafeAreaTopScrim({ backgroundColor }: { backgroundColor: string }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-40"
      style={{ height: "env(safe-area-inset-top, 0px)", backgroundColor }}
    />
  );
}
