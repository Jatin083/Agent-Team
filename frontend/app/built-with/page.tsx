import { LandingShell, BuiltWith } from "@/components/landing/Landing";
import "../landing.css";

export const metadata = { title: "Built with · Agent Team" };

export default function Page() {
  return (
    <LandingShell>
      <BuiltWith />
    </LandingShell>
  );
}
