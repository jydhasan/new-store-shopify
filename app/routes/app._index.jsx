import { useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const totalOrders = await db.order.count({ where: { shop } });
  const pendingOrders = await db.order.count({ where: { shop, status: "pending" } });
  const confirmedOrders = await db.order.count({ where: { shop, status: "confirmed" } });
  const intransitOrders = await db.order.count({ where: { shop, status: "intransit" } });
  const deliveredOrders = await db.order.count({ where: { shop, status: "delivered" } });
  const returnedOrders = await db.order.count({ where: { shop, status: "returned" } });

  const recentOrders = await db.order.findMany({
    where: { shop },
    orderBy: { createdAt: "desc" },
    take: 5,
  });

  const totalRevenue = await db.order.aggregate({
    where: { shop, status: "delivered" },
    _sum: { totalPrice: true },
  });

  const activeCouriers = await db.courierSetting.findMany({
    where: { shop, isActive: true },
  });

  return {
    stats: {
      totalOrders,
      pendingOrders,
      confirmedOrders,
      intransitOrders,
      deliveredOrders,
      returnedOrders,
      totalRevenue: totalRevenue._sum.totalPrice || 0,
    },
    recentOrders,
    activeCouriers: activeCouriers.map((c) => c.courierName),
  };
};

export default function HomePage() {
  const { stats, recentOrders, activeCouriers } = useLoaderData();

  const statusBadge = (status) => {
    const map = {
      pending: "attention",
      confirmed: "info",
      intransit: "warning",
      delivered: "success",
      returned: "critical",
      cancelled: "critical",
    };
    return map[status] || "default";
  };

  const statusLabel = (status) => {
    const map = {
      pending: "Pending",
      confirmed: "Confirmed",
      intransit: "In Transit",
      delivered: "Delivered",
      returned: "Returned",
      cancelled: "Cancelled",
    };
    return map[status] || status;
  };

  return (
    <s-page heading="CoD Management Dashboard">
      {/* ── Stats Row ── */}
      <s-section heading="📊 Overview">
        <s-stack direction="inline" gap="base">
          <s-box padding="base" borderWidth="base" borderRadius="base" background="subdued" style={{ flex: 1, textAlign: "center" }}>
            <s-heading>Total Orders</s-heading>
            <s-text size="large">{stats.totalOrders}</s-text>
          </s-box>
          <s-box padding="base" borderWidth="base" borderRadius="base" background="subdued" style={{ flex: 1, textAlign: "center" }}>
            <s-heading>Pending</s-heading>
            <s-text size="large" tone="caution">{stats.pendingOrders}</s-text>
          </s-box>
          <s-box padding="base" borderWidth="base" borderRadius="base" background="subdued" style={{ flex: 1, textAlign: "center" }}>
            <s-heading>Confirmed</s-heading>
            <s-text size="large" tone="info">{stats.confirmedOrders}</s-text>
          </s-box>
          <s-box padding="base" borderWidth="base" borderRadius="base" background="subdued" style={{ flex: 1, textAlign: "center" }}>
            <s-heading>In Transit</s-heading>
            <s-text size="large" tone="caution">{stats.intransitOrders}</s-text>
          </s-box>
          <s-box padding="base" borderWidth="base" borderRadius="base" background="subdued" style={{ flex: 1, textAlign: "center" }}>
            <s-heading>Delivered</s-heading>
            <s-text size="large" tone="success">{stats.deliveredOrders}</s-text>
          </s-box>
          <s-box padding="base" borderWidth="base" borderRadius="base" background="subdued" style={{ flex: 1, textAlign: "center" }}>
            <s-heading>Returned</s-heading>
            <s-text size="large" tone="critical">{stats.returnedOrders}</s-text>
          </s-box>
        </s-stack>
      </s-section>

      {/* ── How It Works ── */}
      <s-section heading="🚀 How This App Works">
        <s-stack direction="block" gap="base">
          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-stack direction="block" gap="tight">
              <s-heading>Step 1 — Form Design (Popup Checkout)</s-heading>
              <s-paragraph>
                <strong>Form Design</strong> পেজে গিয়ে আপনার CoD checkout popup কাস্টমাইজ করুন। 
                রং, বাটন টেক্সট, ফর্ম ফিল্ড সব কিছু সেট করুন। এই ফর্ম আপনার Shopify store-এর প্রতিটি 
                প্রোডাক্ট পেজে "Buy Now" বাটনে ক্লিক করলে popup হিসেবে দেখাবে। কাস্টমার নাম, ফোন, 
                ঠিকানা দিয়ে সরাসরি অর্ডার করতে পারবে — কোনো Shopify checkout ছাড়াই।
              </s-paragraph>
            </s-stack>
          </s-box>

          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-stack direction="block" gap="tight">
              <s-heading>Step 2 — Orders Management</s-heading>
              <s-paragraph>
                <strong>Orders</strong> পেজে সব CoD অর্ডার দেখতে পাবেন। অর্ডার <em>Confirm</em> করুন, 
                তারপর <strong>In Transit</strong>-এ পাঠালে সয়ংক্রিয়ভাবে কুরিয়ার API-তে পার্সেল এন্ট্রি হবে 
                এবং ট্র্যাকিং নম্বর পাবেন। কুরিয়ার ডেলিভার করলে অর্ডার <strong>Delivered</strong>-এ 
                আসবে, রিটার্ন হলে <strong>Returned</strong>-এ আসবে — সব অটোমেটিক।
              </s-paragraph>
            </s-stack>
          </s-box>

          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-stack direction="block" gap="tight">
              <s-heading>Step 3 — Delivery Partners Integration</s-heading>
              <s-paragraph>
                <strong>Delivery Partners</strong> পেজে <em>SteadFast</em>, <em>Pathao</em>, এবং <em>RedX</em> 
                কুরিয়ারের API Key দিয়ে কানেক্ট করুন। একবার সেট করলে Orders পেজ থেকে এক ক্লিকে 
                যেকোনো কুরিয়ারে পার্সেল বুক হবে। কুরিয়ার স্ট্যাটাস Webhook/polling-এর মাধ্যমে 
                স্বয়ংক্রিয়ভাবে সিঙ্ক হবে।
              </s-paragraph>
            </s-stack>
          </s-box>

          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-stack direction="block" gap="tight">
              <s-heading>Step 4 — Payment Settings (Advance Payment)</s-heading>
              <s-paragraph>
                <strong>Settings</strong> পেজে <em>bKash</em>, <em>Nagad</em>, <em>SSLCommerz</em> 
                পেমেন্ট গেটওয়ে সেটআপ করুন। Form Design-এ Advance Payment চালু করলে কাস্টমার 
                অর্ডার দেওয়ার সময়ই আংশিক পেমেন্ট করতে পারবে, বাকি টাকা ডেলিভারিতে দেবে। 
                এটি fake order কমাতে সাহায্য করে।
              </s-paragraph>
            </s-stack>
          </s-box>
        </s-stack>
      </s-section>

      {/* ── Quick Links ── */}
      <s-section heading="⚡ Quick Setup Checklist" slot="aside">
        <s-stack direction="block" gap="tight">
          <s-box padding="tight" borderWidth="base" borderRadius="base">
            <s-stack direction="inline" gap="tight">
              <s-text tone={activeCouriers.length > 0 ? "success" : "caution"}>
                {activeCouriers.length > 0 ? "✅" : "⬜"}
              </s-text>
              <s-link href="/app/delivery">Courier Integration</s-link>
            </s-stack>
          </s-box>
          <s-box padding="tight" borderWidth="base" borderRadius="base">
            <s-stack direction="inline" gap="tight">
              <s-text>⬜</s-text>
              <s-link href="/app/form-design">Popup Form Design</s-link>
            </s-stack>
          </s-box>
          <s-box padding="tight" borderWidth="base" borderRadius="base">
            <s-stack direction="inline" gap="tight">
              <s-text>⬜</s-text>
              <s-link href="/app/settings">Payment Gateway Setup</s-link>
            </s-stack>
          </s-box>
          <s-box padding="tight" borderWidth="base" borderRadius="base">
            <s-stack direction="inline" gap="tight">
              <s-text>⬜</s-text>
              <s-link href="/app/orders">Manage Orders</s-link>
            </s-stack>
          </s-box>
        </s-stack>

        <s-box padding="base" borderWidth="base" borderRadius="base" background="subdued" style={{ marginTop: "16px" }}>
          <s-heading>💰 Total Revenue (Delivered)</s-heading>
          <s-text size="large" tone="success">৳ {stats.totalRevenue.toLocaleString("bn-BD")}</s-text>
        </s-box>

        {activeCouriers.length > 0 && (
          <s-box padding="base" borderWidth="base" borderRadius="base" style={{ marginTop: "16px" }}>
            <s-heading>Active Couriers</s-heading>
            {activeCouriers.map((c) => (
              <s-badge key={c} tone="success">{c}</s-badge>
            ))}
          </s-box>
        )}
      </s-section>

      {/* ── Recent Orders ── */}
      {recentOrders.length > 0 && (
        <s-section heading="🕐 Recent Orders">
          <s-data-table
            columnContentTypes={["text", "text", "text", "numeric", "text"]}
            headings={["Order #", "Customer", "Product", "Amount (৳)", "Status"]}
            rows={recentOrders.map((o) => [
              o.orderNumber,
              o.customerName,
              o.productName,
              o.totalPrice.toLocaleString(),
              o.status,
            ])}
          />
          <s-stack direction="inline" gap="base" style={{ marginTop: "12px" }}>
            <s-link href="/app/orders">View All Orders →</s-link>
          </s-stack>
        </s-section>
      )}

      {recentOrders.length === 0 && (
        <s-section heading="🕐 Recent Orders">
          <s-box padding="base" background="subdued" borderRadius="base">
            <s-paragraph>
              এখনো কোনো অর্ডার নেই। আপনার Shopify store-এ CoD Form থেকে অর্ডার আসলে এখানে দেখাবে।
            </s-paragraph>
          </s-box>
        </s-section>
      )}
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
