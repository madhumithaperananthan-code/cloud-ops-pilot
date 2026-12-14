import { formatDistanceToNowStrict, format } from "date-fns";

export const timeAgo = (d) => (d ? `${formatDistanceToNowStrict(new Date(d))} ago` : "—");
export const fmtDate = (d) => (d ? format(new Date(d), "MMM d, HH:mm") : "—");
export const incidentLabel = (n) => `INC-${String(n).padStart(3, "0")}`;
