import { Link } from "react-router-dom";
import { MODE_NOTICE, IS_DEMO } from "../siteMode";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <p>
          <strong>CloutBoard</strong> is a public ranking for Instagram and YouTube creators.{" "}
          {IS_DEMO
            ? "This is a demo build: no real payments are processed and data stays in this browser."
            : "Rank is what you pay. Payments are processed by Dodo Payments."}
          {!IS_DEMO && MODE_NOTICE && ` ${MODE_NOTICE.text}`}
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
