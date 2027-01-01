/** A main account and the alt accounts linked to it. */
export interface AccountGroup {
  main: string;
  /** In the order they were added. */
  alts: string[];
}

/** Alt accounts listed in the user menu; the rest are in the account settings. */
export const MAX_MENU_ALT_ACCOUNTS = 25;

export const MAX_ALT_ACCOUNTS = 100;
