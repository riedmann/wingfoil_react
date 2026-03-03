import { createBrowserRouter } from "react-router";
import { Overview } from "./pages/Overview";
import { TrackDetail } from "./pages/TrackDetail";
import { Login } from "./pages/Login";
import { Statistics } from "./pages/Statistics";
import { ProtectedRoute } from "./components/ProtectedRoute";

export const router = createBrowserRouter([
  {
    path: "/login",
    Component: Login,
  },
  {
    path: "/",
    Component: Overview,
  },
  {
    path: "/track/:id",
    Component: TrackDetail,
  },
  {
    path: "/statistics",
    Component: Statistics,
  },
]);
