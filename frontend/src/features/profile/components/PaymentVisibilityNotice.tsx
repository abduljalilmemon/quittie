import { Alert } from "@/components/ui/Alert";

// Show this in every form that saves a PayPal.me name or bank details, above the Save button.
export function PaymentVisibilityNotice() {
  return (
    <Alert>
      Members of your groups can see this so they can pay you. Anyone who joins with an invite link
      becomes a member.
    </Alert>
  );
}
