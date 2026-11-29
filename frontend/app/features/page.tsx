import { LandingShell, Features } from "@/components/landing/Landing";
import "../landing.css";

export const metadata = { title: "Features · Agent Team" };

export default function Page() {
  return (
    <LandingShell>
      <Features />
    </LandingShell>
  );
}
