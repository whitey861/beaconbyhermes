import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Mail, Lock, User } from "lucide-react";

export default function AuthPage() {
  const { signIn, signUp, signInWithMagicLink } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  // Sign In state
  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");

  // Sign Up state
  const [signUpEmail, setSignUpEmail] = useState("");
  const [signUpPassword, setSignUpPassword] = useState("");
  const [signUpName, setSignUpName] = useState("");

  // Magic Link state
  const [magicEmail, setMagicEmail] = useState("");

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

  const TEST_ACCOUNTS = [
    { email: "admin@pmhc.test", password: "Test1234!", label: "Super Admin", color: "bg-destructive text-destructive-foreground" },
    { email: "it.agent@pmhc.test", password: "Test1234!", label: "IT Agent", color: "bg-[#1B4F8A] text-white" },
    { email: "hr.agent@pmhc.test", password: "Test1234!", label: "HR Agent", color: "bg-[#7C3AED] text-white" },
    { email: "staff@pmhc.test", password: "Test1234!", label: "Staff User", color: "bg-secondary text-secondary-foreground" },
  ];

  const handleTestLogin = async (email: string, password: string) => {
    setIsLoading(true);
    const { error } = await signIn(email, password);
    if (error) toast.error(error.message);
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-10 w-10 rounded-lg bg-primary items-center justify-center mb-2">
            <span className="text-primary-foreground text-sm font-bold">SH</span>
          </div>
          <h1 className="text-xl font-semibold text-foreground">PMHC ServiceHub</h1>
          <p className="text-sm text-muted-foreground">One portal for all internal services</p>
        </div>

        {/* Test Quick Login */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Quick Login (Testing)</CardTitle>
            <CardDescription className="text-xs">Click to sign in as a test user</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2">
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
          </CardContent>
        </Card>

        <Card>
          <Tabs defaultValue="signin">
            <CardHeader className="pb-3">
              <TabsList className="w-full">
                <TabsTrigger value="signin" className="flex-1">Sign In</TabsTrigger>
                <TabsTrigger value="signup" className="flex-1">Sign Up</TabsTrigger>
                <TabsTrigger value="magic" className="flex-1">Magic Link</TabsTrigger>
              </TabsList>
            </CardHeader>

            <CardContent>
              <TabsContent value="signin" className="mt-0">
                <form onSubmit={handleSignIn} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="signin-email" className="text-xs">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        id="signin-email"
                        type="email"
                        placeholder="name@pmhc.nsw.gov.au"
                        value={signInEmail}
                        onChange={e => setSignInEmail(e.target.value)}
                        className="pl-8 h-9 text-sm"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signin-password" className="text-xs">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        id="signin-password"
                        type="password"
                        placeholder="••••••••"
                        value={signInPassword}
                        onChange={e => setSignInPassword(e.target.value)}
                        className="pl-8 h-9 text-sm"
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-9" disabled={isLoading}>
                    {isLoading ? "Signing in..." : "Sign In"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="signup" className="mt-0">
                <form onSubmit={handleSignUp} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-name" className="text-xs">Full Name</Label>
                    <div className="relative">
                      <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        id="signup-name"
                        placeholder="Jane Smith"
                        value={signUpName}
                        onChange={e => setSignUpName(e.target.value)}
                        className="pl-8 h-9 text-sm"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-email" className="text-xs">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        id="signup-email"
                        type="email"
                        placeholder="name@pmhc.nsw.gov.au"
                        value={signUpEmail}
                        onChange={e => setSignUpEmail(e.target.value)}
                        className="pl-8 h-9 text-sm"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="signup-password" className="text-xs">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        id="signup-password"
                        type="password"
                        placeholder="Min 6 characters"
                        value={signUpPassword}
                        onChange={e => setSignUpPassword(e.target.value)}
                        className="pl-8 h-9 text-sm"
                        minLength={6}
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-9" disabled={isLoading}>
                    {isLoading ? "Creating account..." : "Create Account"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="magic" className="mt-0">
                <form onSubmit={handleMagicLink} className="space-y-3">
                  <CardDescription className="text-xs">
                    Enter your email and we'll send you a sign-in link.
                  </CardDescription>
                  <div className="space-y-1.5">
                    <Label htmlFor="magic-email" className="text-xs">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                      <Input
                        id="magic-email"
                        type="email"
                        placeholder="name@pmhc.nsw.gov.au"
                        value={magicEmail}
                        onChange={e => setMagicEmail(e.target.value)}
                        className="pl-8 h-9 text-sm"
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-9" disabled={isLoading}>
                    {isLoading ? "Sending..." : "Send Magic Link"}
                  </Button>
                </form>
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}
