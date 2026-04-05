import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="card">
      <h1>Page not found</h1>
      <p className="muted">That URL does not match any screen in this app.</p>
      <Link to="/scripts" className="btn">
        My scripts
      </Link>
    </div>
  );
}
