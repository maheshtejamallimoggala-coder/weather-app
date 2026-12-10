import React from "react";

function Navbar({ onLogout }) {
return ( <header className="navbar"> <div className="navbar-inner">

```
    {/* Brand */}
    <a className="brand" href="#top">
      <span className="brand-icon">☁</span>
      <span className="brand-text">
        <span className="brand-name">SkyCast</span>
        <span className="brand-tagline">
          Your Weather. Your World.
        </span>
      </span>
    </a>

    {/* Navigation */}
    <nav className="nav-links">
      <a href="#top" className="nav-link active">Home</a>
      <a href="#forecast" className="nav-link">Forecast</a>
      <a href="#map" className="nav-link">Maps</a>
      <a href="#tips" className="nav-link">Tips</a>
      <a href="#about" className="nav-link">About</a>
    </nav>

    {/* Actions */}
    <div className="navbar-actions">
      <button
        className="logout-link"
        type="button"
        onClick={onLogout}
      >
        Log out
      </button>
    </div>

  </div>
</header>
);
}
