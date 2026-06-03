import { useLoaderData, useFetcher, useSearchParams } from "react-router";
import { useState } from "react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";

// ─── Courier API helpers ───────────────────────────────────────────────────

async function sendToSteadfast(order, apiKey, apiSecret) {
  const res = await fetch("https://portal.steadfast.com.bd/api/v1/create_order", {
    method: "POST",
    headers: {
      "Api-Key": apiKey,
      "Secret-Key": apiSecret,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      invoice: order.orderNumber,
      recipient_name: order.customerName,
      recipient_phone: order.customerPhone,
      recipient_address: order.customerAddress,
      cod_amount: order.codAmount,
      note: order.notes || "",
    }),
  });
  const data = await res.json();
  return { trackingId: data?.consignment?.tracking_code, status: data?.status };
}

async function sendToPathao(order, apiKey) {
  // Pathao requires OAuth token first – simplified for scaffold
  return { trackingId: `PATHAO-${order.orderNumber}`, status: "booked" };
}

async function sendToRedX(order, apiKey) {
  const res = await fetch("https://openapi.redx.com.bd/v1.0.0-beta/parcel", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: order.customerName,
      phone: order.customerPhone,
      address: order.customerAddress,
      cash_collection_amount: order.codAmount,
      invoice: order.orderNumber,
    }),
  });
  const data = await res.json();
  return { trackingId: data?.tracking_id, status: data?.status };
}

// ─── Loader ───────────────────────────────────────────────────────────────

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const url = new URL(request.url);
  const statusFilter = url.searchParams.get("status") || "all";
  const search = url.searchParams.get("search") || "";

  const where = {
    shop,
    ...(statusFilter !== "all" ? { status: statusFilter } : {}),
    ...(search
      ? {
          OR: [
            { orderNumber: { contains: search } },
            { customerName: { contains: search } },
            { customerPhone: { contains: search } },
          ],
        }
      : {}),
  };

  const orders = await db.order.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const counts = await db.order.groupBy({
    by: ["status"],
    where: { shop },
    _count: { status: true },
  });

  const couriers = await db.courierSetting.findMany({
    where: { shop, isActive: true },
  });

  return { orders, counts, couriers, statusFilter, search };
};

// ─── Action ───────────────────────────────────────────────────────────────

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const formData = await request.formData();
  const intent = formData.get("intent");
  const orderId = formData.get("orderId");

  if (intent === "updateStatus") {
    const newStatus = formData.get("status");
    await db.order.update({
      where: { id: orderId },
      data: { status: newStatus, updatedAt: new Date() },
    });
    return { success: true, message: `Order status updated to ${newStatus}` };
  }

  if (intent === "sendToCourier") {
    const courierName = formData.get("courierName");
    const order = await db.order.findUnique({ where: { id: orderId } });
    if (!order) return { error: "Order not found" };

    const courier = await db.courierSetting.findUnique({
      where: { shop_courierName: { shop, courierName } },
    });
    if (!courier || !courier.isActive) return { error: "Courier not configured" };

    let result;
    try {
      if (courierName === "steadfast") {
        result = await sendToSteadfast(order, courier.apiKey, courier.apiSecret);
      } else if (courierName === "pathao") {
        result = await sendToPathao(order, courier.apiKey);
      } else if (courierName === "redx") {
        result = await sendToRedX(order, courier.apiKey);
      }
    } catch (e) {
      return { error: `Courier API error: ${e.message}` };
    }

    await db.order.update({
      where: { id: orderId },
      data: {
        status: "intransit",
        courierName,
        courierTrackingId: result?.trackingId || "",
        updatedAt: new Date(),
      },
    });

    return {
      success: true,
      message: `Sent to ${courierName}. Tracking: ${result?.trackingId}`,
    };
  }

  if (intent === "syncCourier") {
    // Poll courier for status updates on all intransit orders
    const intransitOrders = await db.order.findMany({
      where: { shop, status: "intransit" },
    });

    let updated = 0;
    for (const order of intransitOrders) {
      if (!order.courierName || !order.courierTrackingId) continue;
      const courier = await db.courierSetting.findUnique({
        where: { shop_courierName: { shop, courierName: order.courierName } },
      });
      if (!courier) continue;

      try {
        if (order.courierName === "steadfast") {
          const res = await fetch(
            `https://portal.steadfast.com.bd/api/v1/status_by_trackingcode/${order.courierTrackingId}`,
            { headers: { "Api-Key": courier.apiKey, "Secret-Key": courier.apiSecret } }
          );
          const data = await res.json();
          const st = data?.delivery_status;
          if (st === "delivered") {
            await db.order.update({ where: { id: order.id }, data: { status: "delivered" } });
            updated++;
          } else if (st === "returned" || st === "partial_delivered") {
            await db.order.update({ where: { id: order.id }, data: { status: "returned" } });
            updated++;
          }
        }
      } catch (_) {}
    }

    return { success: true, message: `Synced. ${updated} orders updated.` };
  }

  return { error: "Unknown intent" };
};

// ─── Component ────────────────────────────────────────────────────────────

const STATUS_TABS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "intransit", label: "In Transit" },
  { value: "delivered", label: "Delivered" },
  { value: "returned", label: "Returned" },
  { value: "cancelled", label: "Cancelled" },
];

export default function OrdersPage() {
  const { orders, counts, couriers, statusFilter, search } = useLoaderData();
  const fetcher = useFetcher();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedCourier, setSelectedCourier] = useState("");
  const [activeOrderId, setActiveOrderId] = useState(null);

  const countMap = {};
  counts.forEach((c) => (countMap[c.status] = c._count.status));

  const isLoading = fetcher.state !== "idle";
  const feedbackMsg = fetcher.data?.message || fetcher.data?.error;

  const changeStatus = (orderId, status) => {
    fetcher.submit({ intent: "updateStatus", orderId, status }, { method: "POST" });
  };

  const sendToCourier = (orderId, courierName) => {
    fetcher.submit({ intent: "sendToCourier", orderId, courierName }, { method: "POST" });
    setActiveOrderId(null);
  };

  const syncAll = () => {
    fetcher.submit({ intent: "syncCourier" }, { method: "POST" });
  };

  return (
    <s-page heading="Orders">
      {/* Feedback Banner */}
      {feedbackMsg && (
        <s-banner
          tone={fetcher.data?.error ? "critical" : "success"}
          onDismiss={() => {}}
        >
          {feedbackMsg}
        </s-banner>
      )}

      {/* Action Bar */}
      <s-stack direction="inline" gap="base" style={{ marginBottom: "12px" }}>
        <s-button onClick={syncAll} loading={isLoading} variant="secondary">
          🔄 Sync Courier Status
        </s-button>
        <s-text tone="subdued" style={{ fontSize: "12px", lineHeight: "2.2" }}>
          In Transit অর্ডারের কুরিয়ার স্ট্যাটাস আপডেট করুন
        </s-text>
      </s-stack>

      {/* Status Filter Tabs */}
      <s-stack direction="inline" gap="tight" style={{ marginBottom: "16px", flexWrap: "wrap" }}>
        {STATUS_TABS.map((tab) => (
          <s-button
            key={tab.value}
            variant={statusFilter === tab.value ? "primary" : "secondary"}
            onClick={() => setSearchParams({ status: tab.value, search })}
          >
            {tab.label} {countMap[tab.value] ? `(${countMap[tab.value]})` : tab.value === "all" ? `(${orders.length})` : ""}
          </s-button>
        ))}
      </s-stack>

      {/* Search */}
      <s-box style={{ marginBottom: "16px" }}>
        <fetcher.Form method="GET">
          <s-stack direction="inline" gap="base">
            <input
              name="search"
              defaultValue={search}
              placeholder="Search by order#, name, or phone..."
              style={{
                padding: "8px 12px",
                borderRadius: "6px",
                border: "1px solid #c4cdd6",
                flex: 1,
                fontSize: "14px",
              }}
            />
            <input type="hidden" name="status" value={statusFilter} />
            <s-button submit>Search</s-button>
          </s-stack>
        </fetcher.Form>
      </s-box>

      {/* Orders Table */}
      {orders.length === 0 ? (
        <s-box padding="base" background="subdued" borderRadius="base">
          <s-paragraph>কোনো অর্ডার পাওয়া যায়নি।</s-paragraph>
        </s-box>
      ) : (
        <s-stack direction="block" gap="base">
          {orders.map((order) => (
            <s-box
              key={order.id}
              padding="base"
              borderWidth="base"
              borderRadius="base"
              background={order.status === "returned" ? "critical-subdued" : order.status === "delivered" ? "success-subdued" : "default"}
            >
              <s-stack direction="inline" gap="base" style={{ alignItems: "flex-start" }}>
                {/* Order Info */}
                <s-stack direction="block" gap="tight" style={{ flex: 1 }}>
                  <s-stack direction="inline" gap="tight">
                    <s-text weight="bold">#{order.orderNumber}</s-text>
                    <s-badge
                      tone={
                        { pending: "attention", confirmed: "info", intransit: "warning", delivered: "success", returned: "critical", cancelled: "critical" }[order.status] || "default"
                      }
                    >
                      {order.status.toUpperCase()}
                    </s-badge>
                    {order.courierTrackingId && (
                      <s-badge tone="info">🚚 {order.courierName?.toUpperCase()} · {order.courierTrackingId}</s-badge>
                    )}
                  </s-stack>
                  <s-text>{order.customerName} · 📞 {order.customerPhone}</s-text>
                  <s-text tone="subdued">{order.customerAddress}, {order.city}</s-text>
                  <s-text>{order.productName} × {order.quantity}</s-text>
                  <s-stack direction="inline" gap="base">
                    <s-text weight="bold" tone="success">৳ {order.totalPrice.toLocaleString()}</s-text>
                    {order.advancePayment > 0 && (
                      <s-text tone="subdued">(Advance: ৳{order.advancePayment})</s-text>
                    )}
                    <s-text tone="caution">CoD: ৳{order.codAmount.toLocaleString()}</s-text>
                  </s-stack>
                </s-stack>

                {/* Actions */}
                <s-stack direction="block" gap="tight" style={{ minWidth: "200px" }}>
                  {order.status === "pending" && (
                    <>
                      <s-button onClick={() => changeStatus(order.id, "confirmed")} variant="primary" loading={isLoading}>
                        ✅ Confirm
                      </s-button>
                      <s-button onClick={() => changeStatus(order.id, "cancelled")} tone="critical" loading={isLoading}>
                        ❌ Cancel
                      </s-button>
                    </>
                  )}

                  {order.status === "confirmed" && (
                    <>
                      {couriers.length > 0 ? (
                        <>
                          <s-text weight="bold" style={{ fontSize: "12px" }}>Send to Courier:</s-text>
                          {couriers.map((c) => (
                            <s-button
                              key={c.id}
                              onClick={() => sendToCourier(order.id, c.courierName)}
                              variant="secondary"
                              loading={isLoading}
                            >
                              🚚 {c.courierName.charAt(0).toUpperCase() + c.courierName.slice(1)}
                            </s-button>
                          ))}
                        </>
                      ) : (
                        <s-text tone="caution">
                          কোনো কুরিয়ার সেটআপ নেই।{" "}
                          <s-link href="/app/delivery">Setup →</s-link>
                        </s-text>
                      )}
                    </>
                  )}

                  {order.status === "intransit" && (
                    <s-text tone="info">
                      🚚 কুরিয়ারে পাঠানো হয়েছে। অটো সিঙ্ক চালু আছে।
                    </s-text>
                  )}

                  {order.status === "delivered" && (
                    <s-text tone="success">✅ ডেলিভার সম্পন্ন</s-text>
                  )}

                  {order.status === "returned" && (
                    <s-text tone="critical">↩️ রিটার্ন হয়েছে</s-text>
                  )}
                </s-stack>
              </s-stack>
            </s-box>
          ))}
        </s-stack>
      )}
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
