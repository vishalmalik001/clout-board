import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import type { OrderStatus } from "../contracts";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { EmptyState } from "../components/EmptyState";

/** How long to keep checking for the payment confirmation before saying it is taking longer. */
const POLL_MS = 2000;
const GIVE_UP_MS = 90_000;

type View = OrderStatus | "slow" | "invalid";

/** Where Dodo Payments sends the visitor after checkout. The listing changes only when the webhook confirms payment. */
export function CheckoutReturnPage() {
  useDocumentTitle("Confirming payment");
  const [params] = useSearchParams();
  const orderId = params.get("order");
  const [view, setView] = useState<View>(orderId && api.getOrder ? "pending" : "invalid");
  const [creatorId, setCreatorId] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId || !api.getOrder) return;
    const getOrder = api.getOrder;
    let stopped = false;
    let timer: number | undefined;
    const started = Date.now();

    async function check() {
      try {
        const order = await getOrder(orderId!);
        if (stopped) return;
        setCreatorId(order.creatorId);
        if (order.status !== "pending") {
          setView(order.status);
          return;
        }
      } catch {
        if (stopped) return;
        // Network hiccup or unknown order: keep trying until the deadline.
      }
      if (Date.now() - started > GIVE_UP_MS) {
        setView("slow");
        return;
      }
      timer = window.setTimeout(() => void check(), POLL_MS);
    }
    void check();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [orderId]);

  const back = (
    <Link to="/" className="btn btn--ghost">
      Back to the leaderboard
    </Link>
  );

  const content: Record<View, { title: string; description: string; action?: JSX.Element }> = {
    pending: {
      title: "Confirming your payment…",
      description: "This usually takes a few seconds. Keep this page open.",
    },
    paid: {
      title: "Payment confirmed",
      description: "Your listing has been updated.",
      action: creatorId ? (
        <Link to={`/c/${creatorId}`} className="btn btn--primary">
          View the listing
        </Link>
      ) : (
        back
      ),
    },
    failed: {
      title: "The payment didn't go through",
      description: "Nothing was added to the board. You can try again from the leaderboard.",
      action: back,
    },
    review: {
      title: "We're checking your payment",
      description:
        "Your payment was received but needs a manual check before it is added to the board. We'll update the listing once it's confirmed.",
      action: back,
    },
    slow: {
      title: "Still confirming",
      description:
        "Your payment is taking longer than usual to confirm. Check the board again in a few minutes; a completed payment is never lost.",
      action: back,
    },
    invalid: {
      title: "Nothing to confirm",
      description: "This page is only used after a checkout.",
      action: back,
    },
  };
  const c = content[view];

  return (
    <main id="main" className="page page--narrow">
      <div role="status" aria-live="polite">
        <EmptyState as="h1" title={c.title} description={c.description} action={c.action} />
      </div>
    </main>
  );
}
