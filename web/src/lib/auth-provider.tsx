import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { authClient } from "./api/auth";

// Define a local User type compatible with better-auth or infer it if possible
// better-auth client returns user with specific fields including id, email, name, etc.
// Adjust this interface based on your actual schema if needed.
interface User {
  id: string;
  name: string;
  email: string;
  language?: string;
  summaryLength?: string;
  userContext?: string | null;
  telegramChatId?: string | null;
  createdAt?: Date | string;
  image?: string | null;
  emailVerified?: boolean;
  updatedAt?: Date | string;
}

interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Initial session check
    const checkSession = async () => {
      try {
        const { data } = await authClient.getSession();
        setUser((data?.user as User) ?? null);
      } catch (error) {
        console.error("Failed to get session", error);
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };
    checkSession();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await authClient.signIn.email({
      email,
      password,
    });

    if (error) {
      throw error;
    }

    // After sign in, get session to be sure or use returned data if sufficient
    // authClient.signIn usually sets the session cookie.
    // Fetching session again to ensure state consistency is safer.
    const session = await authClient.getSession();
    setUser((session.data?.user as User) ?? null);
  }, []);

  const signUp = useCallback(
    async (name: string, email: string, password: string) => {
      const { error } = await authClient.signUp.email({
        email,
        password,
        name,
      });

      if (error) {
        throw error;
      }

      // Similarly, update user state
      const session = await authClient.getSession();
      setUser((session.data?.user as User) ?? null);
    },
    [],
  );

  const signOut = useCallback(async () => {
    await authClient.signOut();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isLoading,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
