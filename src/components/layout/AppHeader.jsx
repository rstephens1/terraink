export default function AppHeader() {
  return (
    <header className="app-header">
      <div className="brand-row">
        <div className="brand-copy">
          <p className="app-kicker">50/50 Club Date Poster</p>
          <h1>Food Map Poster</h1>
          <p className="app-copy">
            Choose a date and render a static poster of all food locations up to
            that day, using the shared `food-map-data.json` dataset.
          </p>
        </div>
        <img
          className="brand-logo"
          src="/assets/logo.png"
          alt="Food map poster logo"
        />
      </div>
    </header>
  );
}
