import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Mail, Lock, User, ExternalLink, KeyRound } from "lucide-react";
import { BeaconIcon } from "@/components/BeaconIcon";
import { supabase } from "@/integrations/supabase/client";

export default function AuthPage() {
  const { signIn, signUp, signInWithMagicLink } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");
  const [signUpEmail, setSignUpEmail] = useState("");
  const [signUpPassword, setSignUpPassword] = useState("");
  const [signUpName, setSignUpName] = useState("");
  const [magicEmail, setMagicEmail] = useState("");
  const [ssoEmail, setSsoEmail] = useState("");

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { error } = await signIn(signInEmail, signInPassword);
    if (error) toast.error(error.message);
    setIsLoading(false);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { error } = await signUp(signUpEmail, signUpPassword, signUpName);
    if (error) toast.error(error.message);
    else toast.success("Check your email to confirm your account");
    setIsLoading(false);
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    const { error } = await signInWithMagicLink(magicEmail);
    if (error) toast.error(error.message);
    else toast.success("Check your email for the sign-in link");
    setIsLoading(false);
  };

  const handleSSO = async (e: React.FormEvent) => {
    e.preventDefault();
    const domain = ssoEmail.split("@")[1]?.trim().toLowerCase();
    if (!domain) { toast.error("Enter your work email"); return; }
    setIsLoading(true);
    const { data, error } = await supabase.auth.signInWithSSO({
      domain,
      options: { redirectTo: window.location.origin },
    });
    if (error) { toast.error(error.message); setIsLoading(false); return; }
    if (data?.url) window.location.href = data.url;
  };

  const TEST_ACCOUNTS = [
    { email: "admin@pmhc.test", password: "Test1234!", label: "Super Admin", color: "bg-destructive text-destructive-foreground" },
    { email: "it.agent@pmhc.test", password: "Test1234!", label: "IT Agent", color: "bg-[#1B4F8A] text-white" },
    { email: "hr.agent@pmhc.test", password: "Test1234!", label: "HR Agent", color: "bg-[#7C3AED] text-white" },
    { email: "legal.agent@pmhc.test", password: "Test1234!", label: "Legal Agent", color: "bg-[#047857] text-white" },
    { email: "staff@pmhc.test", password: "Test1234!", label: "Staff User", color: "bg-secondary text-secondary-foreground" },
  ];

  const handleTestLogin = async (email: string, password: string) => {
    setIsLoading(true);
    const { error } = await signIn(email, password);
    if (error) toast.error(error.message);
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: "#0F2D54" }}>
      <div className="w-full max-w-[420px] space-y-4">
        {/* Brand Card */}
        <Card className="rounded-xl shadow-2xl">
          <CardContent className="pt-8 pb-6 text-center space-y-3">
            <BeaconIcon size={64} arcColor="#1B4F8A" dotColor="#00A651" className="mx-auto" />
            <h1 className="text-[32px] font-bold tracking-[0.04em]" style={{ color: "#1B4F8A", fontFamily: "Inter, sans-serif" }}>
              Beacon
            </h1>
            <p className="text-sm text-muted-foreground tracking-[0.1em]">Find. Guide. Resolve.</p>

            <div className="border-t my-4" />

            {/* Test Quick Login */}
            <div className="space-y-2 text-left">
              <p className="text-xs font-medium text-muted-foreground">Quick Login (Testing)</p>
              <div className="grid grid-cols-2 gap-2">
                {TEST_ACCOUNTS.map((acc) => (
                  <Button
                    key={acc.email}
                    variant="outline"
                    size="sm"
                    className={`${acc.color} border-0 h-9 text-xs font-medium`}
                    disabled={isLoading}
                    onClick={() => handleTestLogin(acc.email, acc.password)}
                  >
                    {acc.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2 text-left">
              <p className="text-xs font-medium text-muted-foreground">External Access (Testing)</p>
              <Button
                variant="outline"
                size="sm"
                className="w-full h-9 text-xs font-medium gap-2"
                onClick={() => window.open("/external/matter/test-external-token-2026", "_blank")}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View External Matter Link
              </Button>
            </div>

            <div className="border-t my-4" />

            <Tabs defaultValue="signin" className="w-full">
              <TabsList className="w-full">
                <TabsTrigger value="signin" className="flex-1">Sign In</TabsTrigger>
                <TabsTrigger value="signup" className="flex-1">Sign Up</TabsTrigger>
                <TabsTrigger value="magic" className="flex-1">Magic Link</TabsTrigger>
                <TabsTrigger value="sso" className="flex-1">SSO</TabsTrigger>
              </TabsList>

              <TabsContent value="signin" className="mt-4">
                <form onSubmit={handleSignIn} className="space-y-3 text-left">
                  <div className="space-y-1.5">
                    <Label htmlFor="signin-email" className="text-xs">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input id="signin-email" type="email" placeholder="name@pmhc.nsw.gov.au" value={signInEmail} onChange={e => setSignInEmail(e.target.value)} className="pl-8 h-9 text-sm" required />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signin-password" className="text-xs">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input id="signin-password" type="password" placeholder="••••••••" value={signInPassword} onChange={e => setSignInPassword(e.target.value)} className="pl-8 h-9 text-sm" required />
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-9" disabled={isLoading}>
                    {isLoading ? "Signing in..." : "Sign In"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup" className="mt-4">
                <form onSubmit={handleSignUp} className="space-y-3 text-left">
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-name" className="text-xs">Full Name</Label>
                    <div className="relative">
                      <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input id="signup-name" placeholder="Jane Smith" value={signUpName} onChange={e => setSignUpName(e.target.value)} className="pl-8 h-9 text-sm" required />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-email" className="text-xs">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input id="signup-email" type="email" placeholder="name@pmhc.nsw.gov.au" value={signUpEmail} onChange={e => setSignUpEmail(e.target.value)} className="pl-8 h-9 text-sm" required />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-password" className="text-xs">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input id="signup-password" type="password" placeholder="Min 6 characters" value={signUpPassword} onChange={e => setSignUpPassword(e.target.value)} className="pl-8 h-9 text-sm" minLength={6} required />
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-9" disabled={isLoading}>
                    {isLoading ? "Creating account..." : "Create Account"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="magic" className="mt-4">
                <form onSubmit={handleMagicLink} className="space-y-3 text-left">
                  <CardDescription className="text-xs">Enter your email and we'll send you a sign-in link.</CardDescription>
                  <div className="space-y-1.5">
                    <Label htmlFor="magic-email" className="text-xs">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input id="magic-email" type="email" placeholder="name@pmhc.nsw.gov.au" value={magicEmail} onChange={e => setMagicEmail(e.target.value)} className="pl-8 h-9 text-sm" required />
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-9" disabled={isLoading}>
                    {isLoading ? "Sending..." : "Send Magic Link"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="sso" className="mt-4">
                <form onSubmit={handleSSO} className="space-y-3 text-left">
                  <CardDescription className="text-xs">Sign in with your organisation's identity provider (SAML SSO).</CardDescription>
                  <div className="space-y-1.5">
                    <Label htmlFor="sso-email" className="text-xs">Work Email</Label>
                    <div className="relative">
                      <KeyRound className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input id="sso-email" type="email" placeholder="name@pmhc.nsw.gov.au" value={ssoEmail} onChange={e => setSsoEmail(e.target.value)} className="pl-8 h-9 text-sm" required />
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-9" disabled={isLoading}>
                    {isLoading ? "Redirecting..." : "Continue with SSO"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        <p className="text-center text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>
          Port Macquarie-Hastings Council — Internal Services Platform
        </p>
      </div>
    </div>
  );
}
