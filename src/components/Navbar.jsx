function Navbar({ isDark, toggleTheme }) {
  return (
    <nav className="navbar container">
      <div className="navbar-logo">SaaSFlow</div>

      <ul className="navbar-links">
        <li><a href="#">Features</a></li>
        <li><a href="#">Solutions</a></li>
        <li><a href="#">Pricing</a></li>
        <li><a href="#">Company</a></li>
      </ul>

      <div className="navbar-actions">
        <button
          className="theme-toggle"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          title={isDark ? 'Light mode' : 'Dark mode'}
        >
          {isDark ? '☀️' : '🌙'}
        </button>
        <a href="#" className="btn-login">Log In</a>
        <a href="#" className="btn-get-started">Get Started</a>
      </div>
    </nav>
  )
}

export default Navbar
