import { useLoaderData, useFetcher } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";

// ─── Loader ───────────────────────────────────────────────────────────────

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const payments = await db.paymentSetting.findMany({ where: { shop } });
  const paymentMap = {};
  payments.forEach((p) => (paymentMap[p.gateway] = p));

  return { paymentMap, shop };
};

// ─── Action ───────────────────────────────────────────────────────────────

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const fd = await request.formData();
  const gateway = fd.get("gateway");

  const data = {
    merchantNumber: fd.get("merchantNumber") || "",
    appKey: fd.get("appKey") || "",
    appSecret: fd.get("appSecret") || "",
    storeId: fd.get("storeId") || "",
    storePassword: fd.get("storePassword") || "",
    isActive: fd.get("isActive") === "true",
    isSandbox: fd.get("isSandbox") === "true",
    updatedAt: new Date(),
  };

  await db.paymentSetting.upsert({
    where: { shop_gateway: { shop, gateway } },
    update: data,
    create: { shop, gateway, ...data },
  });

  return { success: true, message: `${gateway} settings saved successfully!` };
};

// ─── Payment Card ─────────────────────────────────────────────────────────

function PaymentCard({ gateway, label, logo, color, fields, data, fetcher }) {
  const saved = data || {};
  const isLoading = fetcher.state !== "idle";

  return (
    <s-box
      padding="base"
      borderWidth="base"
      borderRadius="base"
      style={{ marginBottom: "16px" }}
    >
      <s-stack direction="block" gap="base">
        {/* Header */}
        <s-stack direction="inline" gap="base" style={{ alignItems: "center" }}>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "10px",
              background: color,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "22px",
              flexShrink: 0,
            }}
          >
            {logo}
          </div>
          <s-stack direction="block" gap="extra-tight">
            <s-heading>{label}</s-heading>
            <s-stack direction="inline" gap="tight">
              {saved.isActive && <s-badge tone="success">✅ Active</s-badge>}
              {!saved.isActive && saved.appKey && <s-badge tone="attention">⚠️ Inactive</s-badge>}
              {saved.isSandbox && saved.isActive && (
                <s-badge tone="warning">🧪 Sandbox Mode</s-badge>
              )}
            </s-stack>
          </s-stack>
        </s-stack>

        {/* Form */}
        <fetcher.Form method="POST">
          <input type="hidden" name="gateway" value={gateway} />
          <s-stack direction="block" gap="base">
            {fields.map((field) => (
              <s-stack key={field.name} direction="block" gap="tight">
                <s-text weight="bold">{field.label}</s-text>
                <input
                  name={field.name}
                  type={field.type || "text"}
                  defaultValue={saved[field.name] || ""}
                  placeholder={field.placeholder}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "6px",
                    border: "1px solid #c4cdd6",
                    fontSize: "14px",
                    boxSizing: "border-box",
                  }}
                />
              </s-stack>
            ))}

            {/* Sandbox toggle */}
            <s-stack direction="inline" gap="base" style={{ alignItems: "center" }}>
              <input
                type="checkbox"
                name="isSandbox"
                value="true"
                defaultChecked={saved.isSandbox !== false}
                id={`sandbox-${gateway}`}
                style={{ width: "16px", height: "16px", cursor: "pointer" }}
              />
              <label htmlFor={`sandbox-${gateway}`} style={{ fontSize: "14px", cursor: "pointer" }}>
                🧪 Sandbox / Test Mode
              </label>
            </s-stack>

            {/* Active toggle */}
            <s-stack direction="inline" gap="base" style={{ alignItems: "center" }}>
              <input
                type="checkbox"
                name="isActive"
                value="true"
                defaultChecked={saved.isActive || false}
                id={`active-${gateway}`}
                style={{ width: "16px", height: "16px", cursor: "pointer" }}
              />
              <label htmlFor={`active-${gateway}`} style={{ fontSize: "14px", cursor: "pointer" }}>
                Enable this payment gateway
              </label>
            </s-stack>

            <s-button submit variant="primary" loading={isLoading}>
              💾 Save {label}
            </s-button>
          </s-stack>
        </fetcher.Form>

        {/* Info */}
        <s-box padding="tight" background="subdued" borderRadius="base">
          <s-text tone="subdued" style={{ fontSize: "12px" }}>
            {gateway === "bkash" && "bKash Merchant API Credentials পেতে: merchant.bkash.com → Developer Console → Create App"}
            {gateway === "nagad" && "Nagad Merchant পেতে: nagad.com.bd/merchant → Business Account খুলুন → API Access পান"}
            {gateway === "sslcommerz" && "SSLCommerz Store ID পেতে: sslcommerz.com → Register → Merchant Panel"}
            {gateway === "others" && "অন্য যেকোনো payment gateway-র API credentials এখানে সংরক্ষণ করুন"}
          </s-text>
        </s-box>
      </s-stack>
    </s-box>
  );
}

// ─── Page Component ────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { paymentMap, shop } = useLoaderData();
  const fetcher = useFetcher();
  const feedbackMsg = fetcher.data?.message || fetcher.data?.error;

  const gateways = [
    {
      gateway: "bkash",
      label: "bKash",
      logo: "৳",
      color: "#E21E8C",
      fields: [
        { name: "merchantNumber", label: "Merchant Mobile Number", placeholder: "01XXXXXXXXX" },
        { name: "appKey", label: "App Key", placeholder: "bKash App Key" },
        { name: "appSecret", label: "App Secret", placeholder: "bKash App Secret", type: "password" },
      ],
    },
    {
      gateway: "nagad",
      label: "Nagad",
      logo: "🟠",
      color: "#F05A28",
      fields: [
        { name: "merchantNumber", label: "Merchant Account Number", placeholder: "01XXXXXXXXX" },
        { name: "appKey", label: "Merchant ID / Public Key", placeholder: "Nagad Merchant ID" },
        { name: "appSecret", label: "Private Key", placeholder: "Nagad Private Key", type: "password" },
      ],
    },
    {
      gateway: "sslcommerz",
      label: "SSLCommerz",
      logo: "🔒",
      color: "#003087",
      fields: [
        { name: "storeId", label: "Store ID", placeholder: "SSLCommerz Store ID" },
        { name: "storePassword", label: "Store Password", placeholder: "SSLCommerz Store Password", type: "password" },
      ],
    },
    {
      gateway: "others",
      label: "Other Gateway",
      logo: "💳",
      color: "#637381",
      fields: [
        { name: "merchantNumber", label: "Merchant Account / ID", placeholder: "Merchant ID or Number" },
        { name: "appKey", label: "API Key", placeholder: "API Key" },
        { name: "appSecret", label: "API Secret", placeholder: "API Secret", type: "password" },
      ],
    },
  ];

  return (
    <s-page heading="Settings — Payment Gateways">
      {feedbackMsg && (
        <s-banner tone={fetcher.data?.error ? "critical" : "success"} onDismiss={() => {}}>
          {feedbackMsg}
        </s-banner>
      )}

      <s-section heading="💳 Advance Payment Integration">
        <s-paragraph>
          এখানে payment gateway credentials সেটআপ করুন। সফলভাবে সেটআপ করার পর{" "}
          <s-link href="/app/form-design">Form Design</s-link> পেজে গিয়ে Advance Payment চালু করতে পারবেন।
          কাস্টমার অর্ডার দেওয়ার সময় আংশিক পেমেন্ট করতে পারবে — বাকি টাকা ডেলিভারিতে দেবে (CoD)।
        </s-paragraph>
      </s-section>

      {/* How it works */}
      <s-section heading="⚙️ Advance Payment কিভাবে কাজ করে?">
        <s-stack direction="inline" gap="base" style={{ flexWrap: "wrap" }}>
          {[
            { step: "১", title: "Gateway Setup", desc: "নিচে payment gateway credentials দিয়ে Enable করুন" },
            { step: "২", title: "Form Design", desc: "Form Design পেজে Advance Payment ON করুন, amount বা % সেট করুন" },
            { step: "৩", title: "Customer Checkout", desc: "কাস্টমার popup form-এ অর্ডার দিয়ে advance pay করে" },
            { step: "৪", title: "Auto Update", desc: "Payment confirmed হলে অর্ডার Orders পেজে confirmed স্ট্যাটাসে আসে" },
          ].map((item) => (
            <s-box
              key={item.step}
              padding="base"
              borderWidth="base"
              borderRadius="base"
              style={{ flex: "1 1 200px", textAlign: "center" }}
            >
              <div
                style={{
                  width: "36px",
                  height: "36px",
                  borderRadius: "50%",
                  background: "#008060",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 8px",
                  fontSize: "16px",
                  fontWeight: "bold",
                }}
              >
                {item.step}
              </div>
              <s-text weight="bold">{item.title}</s-text>
              <s-paragraph style={{ fontSize: "12px" }}>{item.desc}</s-paragraph>
            </s-box>
          ))}
        </s-stack>
      </s-section>

      {/* Payment Cards */}
      <s-section heading="Gateway Configurations">
        {gateways.map((g) => (
          <PaymentCard key={g.gateway} {...g} data={paymentMap[g.gateway]} fetcher={fetcher} />
        ))}
      </s-section>

      {/* Store info */}
      <s-section heading="ℹ️ App Info" slot="aside">
        <s-stack direction="block" gap="tight">
          <s-box padding="base" borderWidth="base" borderRadius="base" background="subdued">
            <s-text weight="bold">Connected Store</s-text>
            <s-text tone="subdued" style={{ fontSize: "12px", wordBreak: "break-all" }}>
              {shop}
            </s-text>
          </s-box>
          <s-box padding="base" borderWidth="base" borderRadius="base" background="subdued">
            <s-text weight="bold">App Type</s-text>
            <s-text tone="subdued" style={{ fontSize: "12px" }}>
              CoD Order Management System
            </s-text>
          </s-box>
          <s-box padding="base" borderWidth="base" borderRadius="base" background="subdued">
            <s-text weight="bold">Quick Links</s-text>
            <s-stack direction="block" gap="tight">
              <s-link href="/app/delivery">Delivery Partners →</s-link>
              <s-link href="/app/form-design">Form Design →</s-link>
              <s-link href="/app/orders">Orders →</s-link>
            </s-stack>
          </s-box>
        </s-stack>
      </s-section>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
