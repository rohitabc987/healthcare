import { isDemoMode } from "@/lib/env";
import { DEMO_ACCOUNTS } from "@/lib/repositories/seed-data";
import { LoginForm } from "@/components/auth/login-form";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const demo = isDemoMode();
  return (
    <LoginForm
      demoMode={demo}
      demoAccounts={demo ? [...DEMO_ACCOUNTS] : []}
    />
  );
}
