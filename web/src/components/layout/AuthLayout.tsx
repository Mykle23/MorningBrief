import { Outlet, Navigate } from "react-router";
import { useAuth } from "@/lib/auth-provider";

export function AuthLayout() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold">MorningBrief</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Your AI content digest
          </p>
        </div>
        <Outlet />
      </div>
    </div>
  );
}
