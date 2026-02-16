import { createBrowserRouter, Navigate } from "react-router";
import { AppLayout } from "./components/layout/AppLayout";
import { AuthLayout } from "./components/layout/AuthLayout";
import { RequireAuth } from "./components/layout/RequireAuth";
import { LoginPage } from "./pages/LoginPage";
import { SignUpPage } from "./pages/SignUpPage";
import { DashboardPage } from "./pages/DashboardPage";
import { TopicsListPage } from "./pages/TopicsListPage";
import { TopicCreatePage } from "./pages/TopicCreatePage";
import { TopicDetailPage } from "./pages/TopicDetailPage";
import { SourcesPage } from "./pages/SourcesPage";
import { DigestsListPage } from "./pages/DigestsListPage";
import { DigestDetailPage } from "./pages/DigestDetailPage";
import { SettingsPage } from "./pages/SettingsPage";

export const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    children: [
      { path: "/login", element: <LoginPage /> },
      { path: "/signup", element: <SignUpPage /> },
    ],
  },
  {
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { path: "/", element: <DashboardPage /> },
      { path: "/topics", element: <TopicsListPage /> },
      { path: "/topics/new", element: <TopicCreatePage /> },
      { path: "/topics/:id", element: <TopicDetailPage /> },
      { path: "/sources", element: <SourcesPage /> },
      { path: "/digests", element: <DigestsListPage /> },
      { path: "/digests/:id", element: <DigestDetailPage /> },
      { path: "/settings", element: <SettingsPage /> },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
