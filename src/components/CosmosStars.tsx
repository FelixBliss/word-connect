/** The twinkling star field behind the home screen. Decorative only. */
export function CosmosStars() {
  return (
    <div className="cosmos-stars" aria-hidden="true">
      {Array.from({ length: 34 }, (_, i) => (
        <i key={i} style={{ left: ((i * 37 + 11) % 97) + "%", top: ((i * 53 + 7) % 96) + "%", animationDelay: ((i % 7) * -0.7) + "s", opacity: 0.25 + (i % 5) * 0.12 }} />
      ))}
    </div>
  );
}
