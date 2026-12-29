import { Loader2 } from "lucide-react";
import { Button, Card } from "./ui.jsx";

export const Loading = ({ label = "Loading…" }) => <p className="mt-16 flex items-center justify-center gap-2 text-charcoal-soft" role="status"><Loader2 className="h-5 w-5 animate-spin" aria-hidden />{label}</p>;
export const ErrorBox = ({ message, onRetry }) => (
  <Card className="p-6"><p role="alert" className="text-rose">{message}</p>{onRetry && <Button className="mt-4" onClick={onRetry}>Try again</Button>}</Card>
);
