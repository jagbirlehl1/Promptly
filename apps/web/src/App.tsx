import {
  Routes,
  Route,
  NavLink,
  Navigate,
  useLocation,
  useNavigate,
  Outlet,
} from "react-router-dom";
import { ErrorBoundary } from "./ErrorBoundary";
import { NewScriptPage } from "./pages/NewScriptPage";
import { ReviewPage } from "./pages/ReviewPage";
import { LibraryPage } from "./pages/LibraryPage";
import { NextPlaceholderPage } from "./pages/NextPlaceholderPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { PracticePage } from "./pages/PracticePage";
import { RehearsalPage } from "./pages/RehearsalPage";
import { LoginPage } from "./pages/LoginPage";
import { postLogout } from "./api";
import { getSessionToken, isAuthenticated } from "./authStorage";
import { ThemeSelect } from "./components/ThemeSelect";

function RequireAuth() {
  const loc = useLocation();
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  }
  return <Outlet />;
}

function AppHeader() {
  const loc = useLocation();
  const nav = useNavigate();
  const hideNav = loc.pathname.startsWith("/rehearsal");
  const session = getSessionToken();

  async function signOut() {
    await postLogout();
    nav("/login", { replace: true });
  }

  if (hideNav) return null;

  return (
    <header className="header">
      <NavLink to="/" className="logo" end>
        Promptly
      </NavLink>
      <div className="header-right">
        <ThemeSelect />
        <nav className="nav">
          <NavLink to="/scripts/new">Add script</NavLink>
          <NavLink to="/scripts">My scripts</NavLink>
          {session ? (
            <button type="button" className="btn btn-secondary" onClick={() => void signOut()}>
              Sign out
            </button>
          ) : null}
        </nav>
      </div>
    </header>
  );
}

export function App() {
  const loc = useLocation();
  const hideNav = loc.pathname.startsWith("/rehearsal");
  const isLogin = loc.pathname === "/login";

  return (
    <div className="app">
      {!hideNav && !isLogin && <AppHeader />}
      <main className={hideNav ? "main main-rehearsal" : "main"}>
        <ErrorBoundary>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<RequireAuth />}>
              <Route path="/" element={<Navigate to="/scripts/new" replace />} />
              <Route path="/scripts/new" element={<NewScriptPage />} />
              <Route path="/scripts/:id/review" element={<ReviewPage />} />
              <Route path="/scripts/:id/practice" element={<PracticePage />} />
              <Route path="/rehearsal/:sessionId" element={<RehearsalPage />} />
              <Route path="/scripts/:id/next" element={<NextPlaceholderPage />} />
              <Route path="/scripts" element={<LibraryPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </ErrorBoundary>
      </main>
    </div>
  );
}
