import { Link, useParams } from "react-router-dom";

/** T-040 / capability §2.3 — character selection & rehearsal come later */
export function NextPlaceholderPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="card">
      <h1>What’s next</h1>
      <p>Character selection and rehearsal will be available in a future milestone. Your script is saved.</p>
      <div className="stack">
        <Link to={`/scripts/${id}/review`} className="btn">
          Back to review
        </Link>
        <Link to="/scripts" className="btn btn-secondary">
          My scripts
        </Link>
      </div>
    </div>
  );
}
