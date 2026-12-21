import Link from "next/link";
import { BrandLogo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <BrandLogo />
      <Card className="mt-8 w-full max-w-md">
        <CardContent className="space-y-4 p-7 text-center">
          <h1 className="text-xl font-bold text-slate-900">
            No password needed
          </h1>
          <p className="text-sm text-slate-600">
            All accounts sign in securely with a registered <strong>mobile number + one-time password (OTP)</strong> via Firebase Phone Authentication.
          </p>
          <Link href="/login" className="block">
            <Button className="w-full">Go to Mobile OTP Login</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
