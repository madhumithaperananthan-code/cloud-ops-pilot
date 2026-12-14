import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

// Edit actions: disabled with a lock for read-only roles (the API enforces the same rule).
export const GuardedButton = ({ adminOnly = false, children, disabled, ...props }) => {
  const { canEdit, isAdmin } = useAuth();
  const allowed = adminOnly ? isAdmin : canEdit;
  return (
    <Button
      {...props}
      disabled={!allowed || disabled}
      title={allowed ? props.title : adminOnly ? "Admins only" : "Read-only: reviewers cannot make changes"}
    >
      {!allowed && props.size !== "icon" && <Lock className="mr-1 h-3.5 w-3.5" />}
      {children}
    </Button>
  );
};
