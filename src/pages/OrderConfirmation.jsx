import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, PackageCheck, RotateCw } from "lucide-react";
import { supabase } from "@/api/supabaseClient";
import { formatMoney, ORDER_STATUS_LABELS } from "@/lib/payments";
import BottomNav from "@/components/BottomNav";

const isPaidStatus = (status) => ["paid", "in_transit", "completed"].includes(status);

export default function OrderConfirmation() {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("order");
  const [order, setOrder] = useState(null);
  const [state, setState] = useState("loading");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer;
    let attempts = 0;
    const check = async () => {
      if (!orderId) {
        setState("error");
        return;
      }
      const { data: savedOrder } = await supabase.from("orders").select("*").eq("id", orderId).maybeSingle();
      if (cancelled) return;
      if (savedOrder) {
        setOrder(savedOrder);
        if (isPaidStatus(savedOrder.status)) {
          setState("paid");
          return;
        }
      }
      const { data, error } = await supabase.functions.invoke("confirmCheckout", { body: { orderId } });
      if (cancelled) return;
      if (data?.order) setOrder(data.order);
      if (isPaidStatus(data?.order?.status)) {
        setState("paid");
        return;
      }
      if (!error && !data?.error && attempts++ < 60) {
        setState("processing");
        timer = window.setTimeout(check, 2000);
      } else setState(error || data?.error ? "error" : "timed_out");
    };
    check();
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [orderId, retry]);

  const confirmed = state === "paid";
  const title = confirmed ? "Order confirmed" : state === "loading" ? "Checking your order" : state === "processing" ? "Payment processing" : state === "timed_out" ? "Payment is taking longer" : "Payment not confirmed";

  return <main className="min-h-screen px-4 pb-28 pt-10">
    <div className="mx-auto max-w-lg">
      <section className="acid-card bg-card p-6">
        <div className="text-center">
          {confirmed ? <CheckCircle2 className="mx-auto mb-4 h-12 w-12 text-brand-red" /> : state === "loading" || state === "processing" ? <Loader2 className="mx-auto mb-4 h-10 w-10 animate-spin text-brand-red" /> : <PackageCheck className="mx-auto mb-4 h-10 w-10 text-brand-red" />}
          <h1 className="font-display text-3xl uppercase">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{confirmed ? "Payment confirmed with success!" : state === "processing" || state === "loading" ? "Checking the payment status." : "Your order details are below. Check your orders or retry the payment check."}</p>
        </div>

        {order && <div className="mt-6 space-y-3">
          <div className="acid-card-sm flex items-center gap-3 bg-muted p-3">
            {order.item_image && <img src={order.item_image} alt="" className="h-16 w-16 border-2 border-border object-cover" />}
            <div className="min-w-0"><p className="truncate font-heading font-bold">{order.item_title}</p><p className="text-xs text-muted-foreground">Order #{order.id}</p></div>
          </div>
          <div className="acid-card-sm space-y-2 bg-muted p-3 text-sm">
            <div className="flex justify-between"><span>Item</span><span>{formatMoney(order.item_price)}</span></div>
            <div className="flex justify-between"><span>Buyer protection</span><span>{formatMoney(order.buyer_protection_fee)}</span></div>
            <div className="flex justify-between"><span>Shipping{order.shipping_option_name ? ` · ${order.shipping_option_name}` : ""}</span><span>{formatMoney(order.shipping_price)}</span></div>
            <div className="flex justify-between border-t-2 border-border pt-2 font-display text-lg"><span>Total paid</span><span>{formatMoney(order.total)}</span></div>
            <div className="flex justify-between border-t border-border pt-2"><span>Payment status</span><span>{ORDER_STATUS_LABELS[order.status] || order.status}</span></div>
            {order.paid_date && <div className="flex justify-between"><span>Paid on</span><time dateTime={order.paid_date}>{new Date(order.paid_date).toLocaleString()}</time></div>}
            {order.delivery_type && <div className="flex justify-between"><span>Delivery</span><span className="capitalize">{order.delivery_type} · {order.delivery_country}</span></div>}
          </div>
        </div>}

        {(state === "timed_out" || state === "error") && <button type="button" onClick={() => { setState("loading"); setRetry((value) => value + 1); }} className="acid-btn mt-4 w-full bg-card"><RotateCw className="h-4 w-4" /> Check payment again</button>}
      </section>
      <Link to="/orders" className="acid-btn mt-5 flex w-full justify-center bg-brand-red text-white">Go to my orders</Link>
    </div>
    <BottomNav />
  </main>;
}
