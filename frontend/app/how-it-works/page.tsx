import { LandingShell } from "@/components/landing/Landing";
import HowPage from "@/components/landing/HowPage";
import "../landing.css";

export const metadata = { title: "How it works · Baton" };

export default function Page() {
  return (
    <LandingShell>
      <HowPage />
    </LandingShell>
  );
}
