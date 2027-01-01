"use client";

import { useState } from "react";
import type { Dictionary } from "@/lib/i18n";
import type { RefItem, Wilaya } from "@/lib/services/reference";
import AuthShell from "./AuthShell";
import SignupWizard from "./SignupWizard";

/** Owns the wizard step so the side panel's step rail stays in sync. */
export default function SignupScreen(props: {
  locale: "ar" | "fr";
  d: Dictionary;
  subjects: RefItem[];
  levels: (RefItem & { stage: string })[];
  wilayas: Wilaya[];
}) {
  const { d } = props;
  const [step, setStep] = useState(1);
  const stateOf = (n: number): "done" | "active" | "todo" =>
    step > n ? "done" : step === n ? "active" : "todo";

  return (
    <AuthShell
      locale={props.locale}
      d={d}
      title={d.auth.signupTitle}
      subtitle={d.meta.tagline}
      panelTitle={d.auth.signupPanelTitle}
      steps={[
        { label: d.auth.signupStep1, state: stateOf(1) },
        { label: d.auth.signupStep2, state: stateOf(2) },
        { label: d.auth.signupStep3, state: stateOf(3) },
      ]}
    >
      <SignupWizard {...props} step={step} setStep={setStep} />
    </AuthShell>
  );
}
