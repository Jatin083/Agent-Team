import { LandingShell } from "@/components/landing/Landing";
import FeaturesPage from "@/components/landing/FeaturesPage";
import "../landing.css";

export const metadata = { title: "Features · Agent Team" };

export default function Page() {
  return (
    <LandingShell>
      <FeaturesPage />
    </LandingShell>
  );
}
