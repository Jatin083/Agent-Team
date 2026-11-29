import { LandingShell, HowItWorks } from "@/components/landing/Landing";
import "../landing.css";

export const metadata = { title: "How it works · Agent Team" };

export default function Page() {
  return (
    <LandingShell>
      <HowItWorks />
    </LandingShell>
  );
}
