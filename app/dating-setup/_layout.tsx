import { Redirect, Stack } from "expo-router";
import { DatingSetupProvider } from "@/components/dating/DatingSetupContext";
import { useAuth } from "@/hooks/useAuth";

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Redirect href={"/dating" as never} />;
  }
  return <>{children}</>;
}

export default function DatingSetupLayout() {
  return (
    <AuthGuard>
      <DatingSetupProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            animation: "slide_from_right",
          }}
        />
      </DatingSetupProvider>
    </AuthGuard>
  );
}
