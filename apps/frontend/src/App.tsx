import { Navigate, createBrowserRouter } from "react-router-dom";
import MonitorPage from "./pages/MonitorPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Navigate to="/monitor" replace />
  },
  {
    path: "/monitor",
    element: <MonitorPage />
  }
]);