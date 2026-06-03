import { useLoaderData, useFetcher } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";

// ─── Loader ───────────────────────────────────────────────────────────────

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const couriers = await db.courierSetting.findMany({ where: { shop } });
  const courierMap = {};
  couriers.forEach((c) => (courierMap[c.courierName] = c));

  return { courierMap };
};

// ─── Action ───────────────────────────────────────────────────────────────

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const formData = await request.formData();
  const courierName = formData.get("courierName");
  const apiKey = formData.get("apiKey") || "";
  const apiSecret = formData.get("apiSecret") || "";
  const username = formData.get("username") || "";
  const password = formData.get("password") || "";
  const isActive = formData.get("isActive") === "true";

  await db.courierSetting.upsert({
    where: { shop_courierName: { shop, courierName } },
    update: { apiKey, apiSecret, username, password, isActive, updatedAt: new Date() },
    create: { shop, courierName, apiKey, apiSecret, username, password, isActive },
  });

  return { success: true, message: `${courierName} settings saved successfully!` };
};

// ─── Courier Card Component ────────────────────────────────────────────────

function CourierCard({ name, label, logo, fields, data, fetcher }) {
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
          <s-text size="large">{logo}</s-text>
          <s-heading>{label}</s-heading>
          {saved.isActive && <s-badge tone="success">✅ Connected</s-badge>}
          {!saved.isActive && saved.apiKey && (
            <s-badge tone="attention">⚠️ Inactive</s-badge>
          )}
        </s-stack>

        {/* Form */}
        <fetcher.Form method="POST">
          <input type="hidden" name="courierName" value={name} />
          <s-stack direction="block" gap="base">
            {fields.includes("apiKey") && (
              <s-stack direction="block" gap="tight">
                <s-text weight="bold">API Key</s-text>
                <input
                  name="apiKey"
                  defaultValue={saved.apiKey || ""}
                  placeholder={`Enter ${label} API Key`}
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
            )}
            {fields.includes("apiSecret") && (
              <s-stack direction="block" gap="tight">
                <s-text weight="bold">API Secret / Secret Key</s-text>
                <input
                  name="apiSecret"
                  defaultValue={saved.apiSecret || ""}
                  placeholder={`Enter ${label} Secret Key`}
                  type="password"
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
            )}
            {fields.includes("username") && (
              <s-stack direction="block" gap="tight">
                <s-text weight="bold">Username / Client ID</s-text>
                <input
                  name="username"
                  defaultValue={saved.username || ""}
                  placeholder="Enter Username or Client ID"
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
            )}
            {fields.includes("password") && (
              <s-stack direction="block" gap="tight">
                <s-text weight="bold">Password / Client Secret</s-text>
                <input
                  name="password"
                  defaultValue={saved.password || ""}
                  placeholder="Enter Password or Client Secret"
                  type="password"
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
            )}

            {/* Active toggle */}
            <s-stack direction="inline" gap="base" style={{ alignItems: "center" }}>
              <input
                type="checkbox"
                name="isActive"
                value="true"
                defaultChecked={saved.isActive || false}
                id={`active-${name}`}
                style={{ width: "18px", height: "18px", cursor: "pointer" }}
              />
              <label htmlFor={`active-${name}`} style={{ fontSize: "14px", cursor: "pointer" }}>
                Enable this courier
              </label>
            </s-stack>

            <s-button submit variant="primary" loading={isLoading}>
              💾 Save {label} Settings
            </s-button>
          </s-stack>
        </fetcher.Form>

        {/* Info box */}
        <s-box padding="tight" background="subdued" borderRadius="base">
          <s-text tone="subdued" style={{ fontSize: "12px" }}>
            {name === "steadfast" &&
              "SteadFast API Key ও Secret Key পেতে: portal.steadfast.com.bd → Profile → API Credentials"}
            {name === "pathao" &&
              "Pathao Courier API পেতে: courier.pathao.com → তাদের সাপোর্টে যোগাযোগ করুন Client ID ও Secret নিন"}
            {name === "redx" &&
              "RedX API Token পেতে: redx.com.bd → Merchant Portal → Settings → API Access"}
          </s-text>
        </s-box>
      </s-stack>
    </s-box>
  );
}

// ─── Page Component ────────────────────────────────────────────────────────

export default function DeliveryPage() {
  const { courierMap } = useLoaderData();
  const fetcher = useFetcher();
  const feedbackMsg = fetcher.data?.message || fetcher.data?.error;

  return (
    <s-page heading="Delivery Partners">
      {feedbackMsg && (
        <s-banner
          tone={fetcher.data?.error ? "critical" : "success"}
          onDismiss={() => {}}
        >
          {feedbackMsg}
        </s-banner>
      )}

      <s-section heading="কুরিয়ার ইন্টিগ্রেশন">
        <s-paragraph>
          নিচের কুরিয়ারগুলোর API Credentials দিয়ে কানেক্ট করুন। একবার সংযুক্ত হলে Orders পেজ থেকে
          সরাসরি পার্সেল বুক করতে পারবেন এবং ডেলিভারি স্ট্যাটাস অটোমেটিক আপডেট হবে।
        </s-paragraph>
      </s-section>

      {/* SteadFast */}
      <CourierCard
        name="steadfast"
        label="SteadFast Courier"
        logo="🟢"
        fields={["apiKey", "apiSecret"]}
        data={courierMap["steadfast"]}
        fetcher={fetcher}
      />

      {/* Pathao */}
      <CourierCard
        name="pathao"
        label="Pathao Courier"
        logo="🔵"
        fields={["username", "password"]}
        data={courierMap["pathao"]}
        fetcher={fetcher}
      />

      {/* RedX */}
      <CourierCard
        name="redx"
        label="RedX"
        logo="🔴"
        fields={["apiKey"]}
        data={courierMap["redx"]}
        fetcher={fetcher}
      />

      {/* How it works */}
      <s-section heading="⚙️ কিভাবে কাজ করে?">
        <s-stack direction="block" gap="base">
          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-heading>১. Credentials সেভ করুন</s-heading>
            <s-paragraph>
              উপরে সংশ্লিষ্ট কুরিয়ারের API Key/Secret দিয়ে Save করুন এবং Enable checkbox টিক করুন।
            </s-paragraph>
          </s-box>
          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-heading>২. Orders পেজ থেকে পার্সেল পাঠান</s-heading>
            <s-paragraph>
              Orders পেজে কোনো Confirmed অর্ডারে গিয়ে কুরিয়ার সিলেক্ট করে ক্লিক করলেই পার্সেল
              বুক হবে এবং ট্র্যাকিং নম্বর সেভ হবে।
            </s-paragraph>
          </s-box>
          <s-box padding="base" borderWidth="base" borderRadius="base">
            <s-heading>৩. অটোমেটিক স্ট্যাটাস আপডেট</s-heading>
            <s-paragraph>
              Orders পেজে "Sync Courier Status" বাটন ক্লিক করলে অথবা প্রতি ঘণ্টায় সয়ংক্রিয়ভাবে
              কুরিয়ার API চেক করে Delivered বা Returned স্ট্যাটাস আপডেট হবে।
            </s-paragraph>
          </s-box>
        </s-stack>
      </s-section>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
