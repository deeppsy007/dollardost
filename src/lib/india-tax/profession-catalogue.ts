import type { IndiaTaxPeriod } from "./types";
import { validateIndiaTaxPeriod } from "./period.ts";

export type ProfessionId =
  | "legal"
  | "medical"
  | "engineering"
  | "architectural"
  | "accountancy"
  | "technical_consultancy"
  | "interior_decoration"
  | "information_technology"
  | "company_secretary"
  | "company_secretary_in_practice"
  | "other_notified_profession"
  | "film_artist"
  | "authorised_representative"
  | "creator"
  | "freelance_creator"
  | "general_consultant"
  | "other"
  | "unknown";

export type ProfessionClassificationStatus =
  | "listed_in_statute"
  | "not_in_core_list_requires_notification_check"
  | "requires_review";

export interface ProfessionClassification {
  professionId: ProfessionId | "invalid";
  status: ProfessionClassificationStatus;
  specifiedProfessionAnswer: "yes" | "unknown";
  act: "income_tax_act_1961" | "income_tax_act_2025" | "unknown";
  provision: string;
  authority: string;
  sourceUrl: string;
  checkedOn: string;
  explanation: string;
}

const CHECKED_ON = "2026-11-30";

const OLD_ACT_CORE = new Set<ProfessionId>([
  "legal",
  "medical",
  "engineering",
  "architectural",
  "accountancy",
  "technical_consultancy",
  "interior_decoration",
  "information_technology",
  "company_secretary_in_practice",
]);

const NEW_ACT_CORE = new Set<ProfessionId>([
  "legal",
  "medical",
  "engineering",
  "architectural",
  "accountancy",
  "technical_consultancy",
  "interior_decoration",
  "information_technology",
  "company_secretary",
]);

const VALID_PROFESSIONS = new Set<string>([
  "legal",
  "medical",
  "engineering",
  "architectural",
  "accountancy",
  "technical_consultancy",
  "interior_decoration",
  "information_technology",
  "company_secretary",
  "company_secretary_in_practice",
  "other_notified_profession",
  "film_artist",
  "authorised_representative",
  "creator",
  "freelance_creator",
  "general_consultant",
  "other",
  "unknown",
]);

const OLD_ACT_SOURCE =
  "https://incometaxindia.gov.in/pages/acts/income-tax-act.aspx";

const NEW_ACT_SOURCE =
  "https://www.indiacode.nic.in/";

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function reviewResult(
  professionId: ProfessionId | "invalid",
  explanation: string
): ProfessionClassification {
  return {
    professionId,
    status: "requires_review",
    specifiedProfessionAnswer: "unknown",
    act: "unknown",
    provision: "Tax-period validation",
    authority: "Income Tax Department, Government of India",
    sourceUrl: "",
    checkedOn: CHECKED_ON,
    explanation,
  };
}

export function classifySpecifiedProfession(
  periodInput: unknown,
  professionInput: unknown
): ProfessionClassification {
  if (!isRecord(periodInput)) {
    return reviewResult(
      "invalid",
      "A valid assessment-year or tax-year period is required."
    );
  }

  let validPeriod = false;

  try {
    validPeriod = validateIndiaTaxPeriod(
      periodInput as unknown as IndiaTaxPeriod
    ).valid;
  } catch {
    validPeriod = false;
  }

  if (!validPeriod) {
    return reviewResult(
      "invalid",
      "The supplied tax period is invalid."
    );
  }

  if (
    typeof professionInput !== "string" ||
    !VALID_PROFESSIONS.has(professionInput)
  ) {
    return reviewResult(
      "invalid",
      "Select a supported profession category."
    );
  }

  const professionId = professionInput as ProfessionId;
  const isOldAct = periodInput.kind === "assessment_year";

  const act = isOldAct
    ? "income_tax_act_1961"
    : "income_tax_act_2025";

  const provision = isOldAct
    ? "Section 44AA(1), as referenced by Section 44ADA"
    : "Section 62(4)";

  const sourceUrl = isOldAct
    ? OLD_ACT_SOURCE
    : NEW_ACT_SOURCE;

  const coreList = isOldAct
    ? OLD_ACT_CORE
    : NEW_ACT_CORE;

  if (professionId === "unknown") {
    return {
      professionId,
      status: "requires_review",
      specifiedProfessionAnswer: "unknown",
      act,
      provision,
      authority: "Government of India",
      sourceUrl,
      checkedOn: CHECKED_ON,
      explanation: "The profession has not been identified.",
    };
  }

  if (professionId === "other_notified_profession") {
    return {
      professionId,
      status: "requires_review",
      specifiedProfessionAnswer: "unknown",
      act,
      provision,
      authority: "Central Board of Direct Taxes",
      sourceUrl,
      checkedOn: CHECKED_ON,
      explanation:
        "The relevant notification and its applicability to this tax period must be verified before classification.",
    };
  }

  if (coreList.has(professionId)) {
    return {
      professionId,
      status: "listed_in_statute",
      specifiedProfessionAnswer: "yes",
      act,
      provision,
      authority: "Government of India",
      sourceUrl,
      checkedOn: CHECKED_ON,
      explanation:
        professionId === "information_technology" && isOldAct
          ? "Information technology is notified under Section 44AA(1) by CBDT Notification No. 385(E), dated 4 May 2001. This classification alone does not establish every other eligibility condition."
          : professionId === "company_secretary_in_practice" && isOldAct
            ? "Company secretary is notified under Section 44AA(1) by CBDT Notification No. S.O. 2675, dated 25 September 1992. This category is limited to an ICSI member in practice. This classification alone does not establish every other eligibility condition."
            : "This profession appears in the statutory core list for the selected Act. This classification alone does not establish every other eligibility condition.",
    };
  }

  return {
    professionId,
    status: "not_in_core_list_requires_notification_check",
    specifiedProfessionAnswer: "unknown",
    act,
    provision,
    authority: "Government of India",
    sourceUrl,
    checkedOn: CHECKED_ON,
    explanation:
      "This category is not in the statutory core list used by this catalogue. Check applicable notifications and the exact nature of the work before deciding whether it is a specified profession.",
  };
}
