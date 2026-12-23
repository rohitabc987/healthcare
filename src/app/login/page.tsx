import { getServerConfig, isDemoMode } from "@/lib/env";
import { DEMO_ACCOUNTS } from "@/lib/repositories/seed-data";
import { LoginForm } from "@/components/auth/login-form";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const demo = isDemoMode();
  const cfg = getServerConfig();
  return (
    <LoginForm
      demoMode={demo}
      otpProvider={cfg.otpProvider}
      demoAccounts={demo ? [...DEMO_ACCOUNTS] : []}
    />
  );
}
