export type ProfessionalGroup =
  | "ceo_company_owner"
  | "employee_full_part_time"
  | "civil_servant"
  | "union_salaried"
  | "self_employed_solo";

export const PROFESSIONAL_GROUP_OPTIONS: Array<{
  value: ProfessionalGroup;
  label: string;
}> = [
  { value: "employee_full_part_time", label: "Vollzeit / Teilzeit (Angestellter)" },
  { value: "civil_servant", label: "Angestellter im Öffentlichen Dienst / Beamter" },
  { value: "union_salaried", label: "Angestellter (Gewerkschaft / Tarifgebunden)" },
  { value: "self_employed_solo", label: "Freiberufler" },
];

export const FIXFINANZ_CATEGORIES = {
  INCOME: "Einkommen & Existenz",
  HEALTH: "Gesundheit & Vorsorge",
  RETIREMENT: "Ruhestand & Vermögen",
  REAL_ESTATE: "Immobilien & Finanzierung",
  BUSINESS: "Unternehmen & Mitarbeiter",
  EVERYDAY: "Alltag & Fixkosten",
} as const;

export function isProfessionalGroup(value: unknown): value is ProfessionalGroup {
  return (
    value === "ceo_company_owner" ||
    value === "employee_full_part_time" ||
    value === "civil_servant" ||
    value === "union_salaried" ||
    value === "self_employed_solo"
  );
}

/**
 * Returns allowed category names for the currently logged-in end user.
 *
 * Rules (confirmed):
 * - CEO (B2B) can see ALL categories.
 * - Private users (B2C) must NOT see `Unternehmen & Mitarbeiter`.
 * - Professional groups (role=user) will be used to further restrict categories/advisors.
 *
 * NOTE: The exact per-group mapping is business-specific. Right now we only enforce
 * the strict B2B vs B2C separation and provide a single place to extend the mapping.
 */
export function getAllowedCategoryNames(params: {
  role?: string | null;
  professionalGroup?: ProfessionalGroup | null;
}): string[] | null {
  const role = params.role;

  // B2B: CEOs see all
  if (role === "ceo") return null;

  // B2C: private users must not see business category
  if (role === "user") {
    return [
      FIXFINANZ_CATEGORIES.INCOME,
      FIXFINANZ_CATEGORIES.HEALTH,
      FIXFINANZ_CATEGORIES.RETIREMENT,
      FIXFINANZ_CATEGORIES.REAL_ESTATE,
      FIXFINANZ_CATEGORIES.EVERYDAY,
    ];
  }

  // not logged in / other roles => no filtering
  return null;
}
