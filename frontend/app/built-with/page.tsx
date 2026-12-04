import { LandingShell, BuiltWith } from "@/components/landing/Landing";
import "../landing.css";

export const metadata = { title: "Built with · Baton" };

export default function Page() {
  return (
    <LandingShell>
      <BuiltWith />
    </LandingShell>
  );
}
