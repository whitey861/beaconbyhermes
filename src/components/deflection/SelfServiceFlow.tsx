import { useState, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, X, Eye, EyeOff, ArrowRight } from "lucide-react";
import { useDeflection } from "@/hooks/useDeflection";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface SelfServiceFlowProps {
  action: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    icon: string | null;
    verification_required: string;
    integration_type: string;
    workspace_id: string;
  };
  onClose: () => void;
}

export default function SelfServiceFlow({ action, onClose }: SelfServiceFlowProps) {
  const { profile, isAgent, isSuperAdmin } = useAuth();
  const { logEvent } = useDeflection(action.workspace_id);
  const [step, setStep] = useState(1);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpAttempts, setOtpAttempts] = useState(0);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [selectedBrowser, setSelectedBrowser] = useState("");
  const [selectedPrinter, setSelectedPrinter] = useState("");
  const [completed, setCompleted] = useState(false);
  const [simProgress, setSimProgress] = useState(0);

  const isSimulation = action.integration_type === "simulation";
  const showSimBadge = isSimulation && (isAgent || isSuperAdmin);
  const maskedEmail = profile?.email ? profile.email.replace(/^(.).*@/, "$1***@") : "***@pmhc.nsw.gov.au";
  const needsOtp = action.verification_required === "email_otp";
  const totalSteps = needsOtp ? (action.slug === "password_reset" ? 4 : 3) : (action.slug === "clear_cache" || action.slug === "printer_driver" ? 3 : 2);

  const handleSendOtp = () => {
    setOtpSent(true);
    if (isSimulation) setOtp("123456");
  };

  const handleVerifyOtp = () => {
    if (otp === "123456" || !isSimulation) {
      setStep(prev => prev + 1);
    } else {
      setOtpAttempts(prev => prev + 1);
    }
  };

  const handleComplete = useCallback(async () => {
    // Simulate progress
    setSimProgress(0);
    const interval = setInterval(() => {
      setSimProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 20;
      });
    }, 300);

    setTimeout(async () => {
      setCompleted(true);
      await logEvent({ entry_point: "self_service_action", outcome: "deflected_self_service", self_service_shown: true });
      // Increment usage
      supabase.from("self_service_actions").update({ total_uses: (action as any).total_uses + 1 } as any).eq("id", action.id).then(() => {});
    }, 1800);
  }, [logEvent, action]);

  const passwordStrength = useCallback((pw: string) => {
    let score = 0;
    if (pw.length >= 12) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[a-z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    return score;
  }, []);

  const strength = passwordStrength(password);
  const strengthLabel = ["", "Weak", "Fair", "Fair", "Strong", "Very Strong"][strength] || "";
  const strengthColor = ["", "bg-red-500", "bg-orange-500", "bg-yellow-500", "bg-green-500", "bg-green-600"][strength] || "";

  if (completed) {
    return (
      <Card className="border-green-200 bg-green-50/50">
        <CardContent className="p-6 text-center space-y-3">
          <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto" />
          <h3 className="text-base font-semibold text-green-900">
            {action.slug === "password_reset" ? "Your password has been reset successfully." :
             action.slug === "account_unlock" ? "Your account has been unlocked." :
             action.slug === "clear_cache" ? "Browser cache cleared successfully." :
             action.slug === "printer_driver" ? "Printer driver installed successfully." :
             "VPN configuration reset successfully."}
          </h3>
          <p className="text-sm text-green-800">It may take up to 2 minutes to take effect across all systems.</p>
          <Button onClick={onClose} className="mt-2">Close</Button>
        </CardContent>
      </Card>
    );
  }

  if (simProgress > 0 && simProgress < 100) {
    return (
      <Card>
        <CardContent className="p-6 text-center space-y-4">
          <p className="text-sm font-medium">Processing...</p>
          <Progress value={simProgress} className="h-2" />
          {showSimBadge && <Badge variant="secondary" className="text-2xs">SIMULATION MODE</Badge>}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{action.name}</h3>
        <div className="flex items-center gap-2">
          {showSimBadge && <Badge variant="secondary" className="text-2xs">SIMULATION</Badge>}
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onClose}><X className="h-4 w-4" /></Button>
        </div>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-1">
        {Array.from({ length: totalSteps }).map((_, i) => (
          <div key={i} className="flex items-center gap-1 flex-1">
            <div className={`h-6 w-6 rounded-full flex items-center justify-center text-2xs font-medium ${step > i ? "bg-primary text-primary-foreground" : step === i + 1 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
              {i + 1}
            </div>
            {i < totalSteps - 1 && <div className={`flex-1 h-0.5 ${step > i + 1 ? "bg-primary" : "bg-border"}`} />}
          </div>
        ))}
      </div>

      {/* OTP step (for password_reset and account_unlock) */}
      {needsOtp && step === 1 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <p className="text-sm">To keep your account secure, we'll send a one-time code to your registered email address.</p>
            <p className="text-sm font-mono bg-muted px-3 py-2 rounded">{maskedEmail}</p>
            {!otpSent ? (
              <Button onClick={handleSendOtp} className="w-full">Send Code</Button>
            ) : (
              <div className="space-y-3">
                <Label className="text-xs">Enter 6-digit code</Label>
                <Input
                  value={otp}
                  onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  className="text-center text-lg font-mono tracking-[0.5em]"
                  maxLength={6}
                  autoFocus
                />
                {otpAttempts >= 3 ? (
                  <p className="text-xs text-destructive">Too many attempts — please contact IT.</p>
                ) : (
                  <Button onClick={handleVerifyOtp} disabled={otp.length !== 6} className="w-full">Verify</Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Password reset: new password step */}
      {action.slug === "password_reset" && needsOtp && step === 2 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs">New Password</Label>
              <div className="relative">
                <Input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} />
                <button className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground" onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {password && (
                <div className="space-y-1">
                  <div className="flex gap-1">
                    {[1,2,3,4,5].map(i => (
                      <div key={i} className={`h-1 flex-1 rounded ${i <= strength ? strengthColor : "bg-muted"}`} />
                    ))}
                  </div>
                  <p className="text-2xs text-muted-foreground">{strengthLabel}</p>
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Confirm Password</Label>
              <Input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
              {confirmPassword && password !== confirmPassword && (
                <p className="text-2xs text-destructive">Passwords don't match</p>
              )}
            </div>
            <div className="text-2xs text-muted-foreground space-y-0.5">
              <p className={password.length >= 12 ? "text-green-600" : ""}>✓ Min 12 characters</p>
              <p className={/[A-Z]/.test(password) ? "text-green-600" : ""}>✓ Uppercase letter</p>
              <p className={/[a-z]/.test(password) ? "text-green-600" : ""}>✓ Lowercase letter</p>
              <p className={/[0-9]/.test(password) ? "text-green-600" : ""}>✓ Number</p>
              <p className={/[^A-Za-z0-9]/.test(password) ? "text-green-600" : ""}>✓ Special character</p>
            </div>
            <Button onClick={handleComplete} disabled={strength < 4 || password !== confirmPassword} className="w-full">
              Set New Password
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Account unlock: after OTP, just complete */}
      {action.slug === "account_unlock" && needsOtp && step === 2 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <p className="text-sm">Your identity has been verified. Click below to unlock your account.</p>
            <Button onClick={handleComplete} className="w-full">Unlock Account</Button>
          </CardContent>
        </Card>
      )}

      {/* Clear cache: browser selection */}
      {action.slug === "clear_cache" && step === 1 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <p className="text-sm font-medium">Which browser are you using?</p>
            {["Chrome", "Edge", "Firefox", "Other"].map(b => (
              <button key={b} onClick={() => { setSelectedBrowser(b); setStep(2); }}
                className="w-full text-left px-4 py-3 rounded-lg border hover:bg-muted/50 transition-all text-sm">
                {b}
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      {action.slug === "clear_cache" && step === 2 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <p className="text-sm font-medium">Clear cache in {selectedBrowser}</p>
            <div className="text-sm space-y-2 bg-muted/50 p-3 rounded-md">
              {selectedBrowser === "Chrome" && (
                <>
                  <p>1. Press <kbd className="px-1 py-0.5 bg-background rounded border text-xs">Ctrl+Shift+Delete</kbd></p>
                  <p>2. Select "All time" in the Time range dropdown</p>
                  <p>3. Check "Cached images and files"</p>
                  <p>4. Click "Clear data"</p>
                </>
              )}
              {selectedBrowser === "Edge" && (
                <>
                  <p>1. Press <kbd className="px-1 py-0.5 bg-background rounded border text-xs">Ctrl+Shift+Delete</kbd></p>
                  <p>2. Select "All time"</p>
                  <p>3. Check "Cached images and files"</p>
                  <p>4. Click "Clear now"</p>
                </>
              )}
              {selectedBrowser === "Firefox" && (
                <>
                  <p>1. Press <kbd className="px-1 py-0.5 bg-background rounded border text-xs">Ctrl+Shift+Delete</kbd></p>
                  <p>2. Select "Everything" in Time range</p>
                  <p>3. Check "Cache"</p>
                  <p>4. Click "Clear Now"</p>
                </>
              )}
              {selectedBrowser === "Other" && (
                <p>Open your browser settings, find "Privacy" or "Clear browsing data", and clear the cache.</p>
              )}
            </div>
            <Button onClick={handleComplete} className="w-full">I've done this <ArrowRight className="h-4 w-4 ml-1" /></Button>
          </CardContent>
        </Card>
      )}

      {/* Printer driver */}
      {action.slug === "printer_driver" && step === 1 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <p className="text-sm font-medium">Which printer are you trying to use?</p>
            {["Main Office — HP LaserJet", "Level 2 — Ricoh", "Finance — Canon", "Depot — Kyocera", "Airport — HP"].map(p => (
              <button key={p} onClick={() => { setSelectedPrinter(p); setStep(2); }}
                className="w-full text-left px-4 py-3 rounded-lg border hover:bg-muted/50 transition-all text-sm">
                {p}
              </button>
            ))}
          </CardContent>
        </Card>
      )}

      {action.slug === "printer_driver" && step === 2 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <p className="text-sm">We'll reinstall the driver for <strong>{selectedPrinter}</strong>.</p>
            <Button onClick={handleComplete} className="w-full">Reinstall Driver</Button>
          </CardContent>
        </Card>
      )}

      {/* VPN check */}
      {action.slug === "vpn_check" && step === 1 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <p className="text-sm">This will run a connectivity check and reset your VPN client configuration.</p>
            <Button onClick={handleComplete} className="w-full">Run VPN Check</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
