import { Link } from "react-router-dom";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <p>
          <strong>CloutBoard</strong> is a public ranking for Instagram and YouTube creators. This is a demo build: no
          real payments are processed and data stays in this browser.
        </p>
        <nav aria-label="Footer">
          <Link to="/rules">Rules</Link>
          <Link to="/about">About</Link>
          <Link to="/categories">Categories</Link>
        </nav>
      </div>
    </footer>
  );
}
