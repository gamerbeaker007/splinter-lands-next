import { DecPowerDirection } from "@/lib/shared/decPower";
import { Bolt, FlashOff, SvgIconComponent } from "@mui/icons-material";

export interface DecPowerVariant {
  /** "Stake" / "Unstake" — button + confirm labels. */
  verb: string;
  /** "Staked" / "Unstaked" — past-tense for result alerts. */
  pastVerb: string;
  /** "Staking" / "Unstaking" — gerund for the harvest warning. */
  gerund: string;
  /** MUI palette color used for the button, dialog action, and amount column. */
  color: "info" | "warning";
  icon: SvgIconComponent;
  /** Header for the per-region amount column. */
  amountHeader: string;
  /** Shown in the dialog when the plan is empty. */
  emptyMessage: string;
  /** Tooltip when the action is available. */
  enabledTooltip: string;
  /** Tooltip when there's nothing to do. */
  disabledTooltip: string;
  /** Stake spends DEC (show balance + insufficient guard); unstake returns it. */
  showBalance: boolean;
}

export const DEC_POWER_VARIANTS: Record<DecPowerDirection, DecPowerVariant> = {
  up: {
    verb: "Stake",
    pastVerb: "Staked",
    gerund: "Staking",
    color: "info",
    icon: Bolt,
    amountHeader: "Stake",
    emptyMessage:
      "No region is short of its needed DEC stake. Nothing to stake.",
    enabledTooltip: "Stake DEC into each region short of its needed stake",
    disabledTooltip: "No region is short of its needed DEC stake",
    showBalance: true,
  },
  down: {
    verb: "Unstake",
    pastVerb: "Unstaked",
    gerund: "Unstaking",
    color: "warning",
    icon: FlashOff,
    amountHeader: "Unstake",
    emptyMessage:
      "No region is staked beyond its needed DEC. Nothing to unstake.",
    enabledTooltip:
      "Power down (unstake) DEC from each region staked beyond its need",
    disabledTooltip: "No region is staked beyond its needed DEC",
    showBalance: false,
  },
};
