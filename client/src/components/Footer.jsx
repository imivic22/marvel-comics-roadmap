import config from '../app.config.js';

// Site-wide attribution — a compliance feature, not decoration: GCD's CC BY-SA
// credit + Marvel copyright + the unofficial disclaimer. Rendered on every page.
export default function Footer() {
  return (
    <footer className="sitefoot meta">
      <span>
        Comic metadata from the{' '}
        <a href="https://www.comics.org/" target="_blank" rel="noopener noreferrer">Grand Comics Database</a>, licensed{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>.
      </span>
      <span>{config.attribution.covers}</span>
      <span>{config.attribution.unofficial}</span>
    </footer>
  );
}
