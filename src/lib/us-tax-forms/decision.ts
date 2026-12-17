export type UsTaxFormAnswers = {
  usPerson: string;
  recipientType: string;
  beneficialOwner: string;
  intermediary: string;
  effectivelyConnected: string;
  servicesPerformedInUs: string;
  foreignGovernmentOrExemptOrganization: string;
  entityTaxClassification: string;
};

export type UsTaxFormResult = {
  status: "likely_match" | "specialist_review" | "need_more_information";
  form: string;
  title: string;
  explanation: string;
  reasons: string[];
  nextSteps: string[];
};

const unknown = (value: string) =>
  !value || value === "unsure";

export function recommendUsTaxForm(
  answers: UsTaxFormAnswers
): UsTaxFormResult {
  const review = (
    form: string,
    title: string,
    explanation: string,
    reasons: string[],
    nextSteps: string[] = []
  ): UsTaxFormResult => ({
    status: "specialist_review",
    form,
    title,
    explanation,
    reasons,
    nextSteps: [
      ...nextSteps,
      "Confirm the correct documentation with the U.S. payer or withholding agent before submitting a form."
    ]
  });

  const missing: string[] = [];

  if (unknown(answers.usPerson)) missing.push("whether you are a U.S. person for federal tax purposes");
  if (unknown(answers.recipientType)) missing.push("whether the payee is an individual or entity");

  if (missing.length) {
    return {
      status: "need_more_information",
      form: "Not determined",
      title: "More information is needed",
      explanation: "The likely form depends on facts that have not yet been established.",
      reasons: missing.map((item) => `Confirm ${item}.`),
      nextSteps: [
        "Check your U.S. federal tax status rather than relying only on citizenship or current address.",
        "Identify the legal person or entity that owns the income."
      ]
    };
  }

  if (answers.usPerson === "yes") {
    return {
      status: "likely_match",
      form: "Form W-9",
      title: "W-9 is likely the correct starting point",
      explanation: "Form W-9 is generally used by U.S. persons to provide their taxpayer identification number and certifications to a requester.",
      reasons: [
        "You indicated that the payee is a U.S. person for federal tax purposes.",
        "U.S. citizens and resident aliens generally use W-9, including when living outside the United States."
      ],
      nextSteps: [
        "Confirm the payee's legal name and federal tax classification.",
        "Use the current IRS Form W-9 and provide it to the requester."
      ]
    };
  }

  if (unknown(answers.foreignGovernmentOrExemptOrganization)) {
    return {
      status: "need_more_information",
      form: "Not determined",
      title: "Confirm the payee's organization status",
      explanation: "A foreign government or certain qualifying foreign organizations may use different documentation. The checker cannot assume ordinary individual or entity documentation while this is uncertain.",
      reasons: ["It is not clear whether the payee is an ordinary foreign person or a potentially qualifying foreign government or exempt organization."],
      nextSteps: ["Confirm the legal and tax status of the payee before selecting a withholding certificate."]
    };
  }

  if (answers.foreignGovernmentOrExemptOrganization === "yes") {
    return review(
      "Form W-8EXP may apply",
      "Specialist review: foreign government or exempt organization",
      "W-8EXP is designed for specified foreign governments, international organizations, foreign central banks and certain other foreign tax-exempt organizations. Ordinary freelancers and creator businesses should not select it merely because they are outside the United States.",
      [
        "You identified the payee as a foreign government or potentially qualifying exempt organization."
      ],
      [
        "Confirm that the organization falls within an eligible W-8EXP category."
      ]
    );
  }

  if (unknown(answers.intermediary)) {
    return {
      status: "need_more_information",
      form: "Not determined",
      title: "Confirm who owns the payment",
      explanation: "The form changes if you receive or hold the payment for another person or entity.",
      reasons: ["It is not yet clear whether the payee acts as an intermediary, agent, nominee or custodian."],
      nextSteps: ["Confirm whether the payee receives the income for its own account or on behalf of another beneficial owner."]
    };
  }

  if (answers.intermediary === "yes") {
    return review(
      "Form W-8IMY may apply",
      "Specialist review: intermediary or flow-through arrangement",
      "A foreign intermediary, nominee, custodian or certain flow-through entities may need W-8IMY with supporting documentation rather than an individual or entity beneficial-owner certificate.",
      ["You indicated that the payee receives or handles income for another person or entity."],
      ["Identify each beneficial owner and the payee's legal role."]
    );
  }

  if (unknown(answers.effectivelyConnected)) {
    return {
      status: "need_more_information",
      form: "Not determined",
      title: "Confirm the U.S. business connection",
      explanation: "Income effectively connected with a U.S. trade or business can require a different certificate.",
      reasons: ["The U.S. effectively connected income question is unanswered."],
      nextSteps: ["Ask a qualified U.S. tax professional whether the income is effectively connected with a U.S. trade or business."]
    };
  }

  if (answers.effectivelyConnected === "yes") {
    return review(
      "Form W-8ECI may apply",
      "Specialist review: effectively connected income",
      "A foreign beneficial owner claiming that income is effectively connected with a U.S. trade or business may need W-8ECI. Partnership and other special situations can require different documentation.",
      ["You indicated that the income may be effectively connected with a U.S. trade or business."],
      ["Confirm the income's source and connection with the U.S. business activity."]
    );
  }

  if (answers.recipientType === "individual") {
    if (unknown(answers.servicesPerformedInUs)) {
      return {
        status: "need_more_information",
        form: "Not determined",
        title: "Confirm where personal services are performed",
        explanation: "Compensation for personal services physically performed in the United States can have different documentation requirements.",
        reasons: ["The location of service performance has not been confirmed."],
        nextSteps: ["Confirm whether any of the paid personal services were physically performed in the United States."]
      };
    }

    if (answers.servicesPerformedInUs === "yes") {
      return review(
        "Form 8233 or Form W-4 may apply",
        "Specialist review: services performed in the United States",
        "A nonresident alien individual claiming an exemption from withholding on compensation for independent or dependent personal services performed in the United States may need Form 8233 or Form W-4, depending on the circumstances.",
        ["You indicated that personal services were physically performed in the United States."],
        ["Identify the service dates, location, type of compensation and any treaty claim."]
      );
    }

    if (unknown(answers.beneficialOwner)) {
      return {
        status: "need_more_information",
        form: "Not determined",
        title: "Confirm beneficial ownership",
        explanation: "W-8BEN is generally for a foreign individual who is the beneficial owner of the income.",
        reasons: ["It is not clear whether the individual owns the income for their own account."],
        nextSteps: ["Confirm whether the payment belongs to you or is held for another person."]
      };
    }

    if (answers.beneficialOwner !== "yes") {
      return review(
        "Another W-8 series form may apply",
        "Specialist review: beneficial ownership is not established",
        "W-8BEN is not the default form when the individual is not the beneficial owner. An intermediary or other arrangement may require different documentation.",
        ["You indicated that the individual is not the beneficial owner."]
      );
    }

    return {
      status: "likely_match",
      form: "Form W-8BEN",
      title: "W-8BEN is likely the correct starting point",
      explanation: "W-8BEN is generally used by a foreign individual who is the beneficial owner of the income to certify foreign status and, where eligible, claim treaty benefits.",
      reasons: [
        "You indicated that the payee is not a U.S. person.",
        "The payee is an individual and the beneficial owner of the income.",
        "You indicated that the relevant personal services were not physically performed in the United States."
      ],
      nextSteps: [
        "Use the current IRS Form W-8BEN for individuals.",
        "Check the treaty-residence and foreign tax identification details before making a treaty claim.",
        "Give the completed form to the payer or withholding agent, not directly to the IRS."
      ]
    };
  }

  if (answers.recipientType === "entity") {
    if (unknown(answers.entityTaxClassification)) {
      return {
        status: "need_more_information",
        form: "Not determined",
        title: "Confirm the entity's U.S. tax classification",
        explanation: "A foreign entity's classification, including whether it is disregarded or flow-through, can change who provides the documentation.",
        reasons: ["The entity's tax classification has not been established."],
        nextSteps: ["Confirm the entity's classification for U.S. federal tax purposes, not just its local legal name."]
      };
    }

    if (answers.entityTaxClassification !== "beneficial_owner") {
      return review(
        "Owner documentation or Form W-8IMY may apply",
        "Specialist review: disregarded or flow-through entity",
        "A disregarded entity, branch or flow-through entity generally cannot assume W-8BEN-E is the correct beneficial-owner form. The owner or an intermediary may need to document the payment.",
        ["You identified a disregarded, flow-through or otherwise non-beneficial-owner entity classification."],
        ["Confirm the entity's classification and identify the person or entity treated as the beneficial owner."]
      );
    }

    if (unknown(answers.beneficialOwner)) {
      return {
        status: "need_more_information",
        form: "Not determined",
        title: "Confirm entity beneficial ownership",
        explanation: "W-8BEN-E is generally for a foreign entity documenting its status as beneficial owner, subject to its classification and FATCA status.",
        reasons: ["Entity beneficial ownership has not been confirmed."],
        nextSteps: ["Confirm whether the entity owns the income for its own account."]
      };
    }

    if (answers.beneficialOwner !== "yes") {
      return review(
        "W-8IMY or other documentation may apply",
        "Specialist review: entity is not the beneficial owner",
        "W-8BEN-E is not the default beneficial-owner certificate when the entity receives income for another party.",
        ["You indicated that the entity is not the beneficial owner."]
      );
    }

    return {
      status: "likely_match",
      form: "Form W-8BEN-E",
      title: "W-8BEN-E is likely the correct starting point",
      explanation: "W-8BEN-E is generally used by a foreign entity that is the beneficial owner to document foreign status and applicable Chapter 4 (FATCA) status.",
      reasons: [
        "You indicated that the payee is a foreign entity.",
        "You identified it as the beneficial owner rather than a disregarded or flow-through entity."
      ],
      nextSteps: [
        "Confirm the entity's classification and FATCA status before completing the relevant parts.",
        "Use the current IRS Form W-8BEN-E and instructions.",
        "Give the completed form to the payer or withholding agent, not directly to the IRS."
      ]
    };
  }

  return {
    status: "need_more_information",
    form: "Not determined",
    title: "Select a valid payee type",
    explanation: "The checker needs to know whether the payee is an individual or an entity.",
    reasons: ["The selected payee type was not recognised."],
    nextSteps: ["Choose individual or entity."]
  };
}