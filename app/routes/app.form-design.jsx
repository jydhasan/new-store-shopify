import { useLoaderData, useFetcher } from "react-router";
import { useState } from "react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import db from "../db.server";

// ─── Loader ───────────────────────────────────────────────────────────────

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const design = await db.formDesign.findUnique({ where: { shop } });

  const paymentSettings = await db.paymentSetting.findMany({
    where: { shop, isActive: true },
  });

  return {
    design: design || {
      primaryColor: "#008060",
      bgColor: "#ffffff",
      buttonText: "Place Order",
      formTitle: "Complete Your Order",
      showQuantity: true,
      showAddress: true,
      showCity: true,
      showArea: true,
      showNote: false,
      advancePaymentEnabled: false,
      advanceAmount: 0,
      advancePercent: 0,
      usePercent: false,
    },
    activeGateways: paymentSettings.map((p) => p.gateway),
  };
};

// ─── Action ───────────────────────────────────────────────────────────────

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const fd = await request.formData();

  const data = {
    primaryColor: fd.get("primaryColor") || "#008060",
    bgColor: fd.get("bgColor") || "#ffffff",
    buttonText: fd.get("buttonText") || "Place Order",
    formTitle: fd.get("formTitle") || "Complete Your Order",
    showQuantity: fd.get("showQuantity") === "true",
    showAddress: fd.get("showAddress") === "true",
    showCity: fd.get("showCity") === "true",
    showArea: fd.get("showArea") === "true",
    showNote: fd.get("showNote") === "true",
    advancePaymentEnabled: fd.get("advancePaymentEnabled") === "true",
    advanceAmount: parseFloat(fd.get("advanceAmount") || "0"),
    advancePercent: parseFloat(fd.get("advancePercent") || "0"),
    usePercent: fd.get("usePercent") === "true",
    updatedAt: new Date(),
  };

  await db.formDesign.upsert({
    where: { shop },
    update: data,
    create: { shop, ...data },
  });

  return { success: true, message: "Form design saved successfully!" };
};

// ─── Toggle Helper ─────────────────────────────────────────────────────────

function Toggle({ label, name, defaultChecked }) {
  const [checked, setChecked] = useState(defaultChecked);
  return (
    <s-stack direction="inline" gap="base" style={{ alignItems: "center", padding: "8px 0" }}>
      <div
        onClick={() => setChecked(!checked)}
        style={{
          width: "44px",
          height: "24px",
          borderRadius: "12px",
          background: checked ? "#008060" : "#c4cdd6",
          cursor: "pointer",
          position: "relative",
          transition: "background 0.2s",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "3px",
            left: checked ? "23px" : "3px",
            width: "18px",
            height: "18px",
            borderRadius: "50%",
            background: "#fff",
            transition: "left 0.2s",
          }}
        />
      </div>
      <input type="hidden" name={name} value={checked ? "true" : "false"} />
      <s-text>{label}</s-text>
    </s-stack>
  );
}

// ─── Preview Component ─────────────────────────────────────────────────────

function FormPreview({ primaryColor, bgColor, buttonText, formTitle, showQuantity, showAddress, showCity, showArea, showNote, advanceEnabled, advanceLabel }) {
  return (
    <div
      style={{
        background: "rgba(0,0,0,0.5)",
        padding: "20px",
        borderRadius: "8px",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        minHeight: "400px",
      }}
    >
      <div
        style={{
          background: bgColor,
          borderRadius: "12px",
          padding: "24px",
          width: "100%",
          maxWidth: "380px",
          boxShadow: "0 8px 32px rgba(0,0,0,0.3)",
        }}
      >
        <div
          style={{
            background: primaryColor,
            color: "#fff",
            padding: "12px 16px",
            borderRadius: "8px",
            marginBottom: "16px",
            fontSize: "16px",
            fontWeight: "bold",
            textAlign: "center",
          }}
        >
          {formTitle}
        </div>

        {[
          { show: true, label: "Full Name", placeholder: "আপনার নাম লিখুন" },
          { show: true, label: "Phone Number", placeholder: "০১XXXXXXXXX" },
          { show: showAddress, label: "Address", placeholder: "বিস্তারিত ঠিকানা" },
          { show: showCity, label: "City", placeholder: "জেলা / শহর" },
          { show: showArea, label: "Area", placeholder: "এলাকা / থানা" },
          { show: showQuantity, label: "Quantity", placeholder: "1", type: "number" },
          { show: showNote, label: "Note", placeholder: "বিশেষ নির্দেশনা (ঐচ্ছিক)" },
        ]
          .filter((f) => f.show)
          .map((field, i) => (
            <div key={i} style={{ marginBottom: "10px" }}>
              <div style={{ fontSize: "12px", fontWeight: "600", marginBottom: "4px", color: "#333" }}>
                {field.label}
              </div>
              <input
                readOnly
                placeholder={field.placeholder}
                style={{
                  width: "100%",
                  padding: "8px 10px",
                  border: "1px solid #e0e0e0",
                  borderRadius: "6px",
                  fontSize: "13px",
                  boxSizing: "border-box",
                  color: "#999",
                  background: "#f9f9f9",
                }}
              />
            </div>
          ))}

        {advanceEnabled && (
          <div
            style={{
              background: "#fff8e1",
              border: "1px solid #ffc107",
              borderRadius: "8px",
              padding: "10px",
              marginBottom: "12px",
              fontSize: "13px",
            }}
          >
            💳 Advance Payment: <strong>{advanceLabel}</strong>
          </div>
        )}

        <button
          style={{
            width: "100%",
            padding: "12px",
            background: primaryColor,
            color: "#fff",
            border: "none",
            borderRadius: "8px",
            fontSize: "16px",
            fontWeight: "bold",
            cursor: "pointer",
            marginTop: "8px",
          }}
        >
          {buttonText}
        </button>
      </div>
    </div>
  );
}

// ─── Page Component ────────────────────────────────────────────────────────

export default function FormDesignPage() {
  const { design, activeGateways } = useLoaderData();
  const fetcher = useFetcher();

  const [primaryColor, setPrimaryColor] = useState(design.primaryColor);
  const [bgColor, setBgColor] = useState(design.bgColor);
  const [buttonText, setButtonText] = useState(design.buttonText);
  const [formTitle, setFormTitle] = useState(design.formTitle);
  const [showQuantity, setShowQuantity] = useState(design.showQuantity);
  const [showAddress, setShowAddress] = useState(design.showAddress);
  const [showCity, setShowCity] = useState(design.showCity);
  const [showArea, setShowArea] = useState(design.showArea);
  const [showNote, setShowNote] = useState(design.showNote);
  const [advanceEnabled, setAdvanceEnabled] = useState(design.advancePaymentEnabled);
  const [usePercent, setUsePercent] = useState(design.usePercent);
  const [advanceAmount, setAdvanceAmount] = useState(design.advanceAmount);
  const [advancePercent, setAdvancePercent] = useState(design.advancePercent);

  const isLoading = fetcher.state !== "idle";
  const feedbackMsg = fetcher.data?.message || fetcher.data?.error;

  const advanceLabel = usePercent
    ? `${advancePercent}% of order total`
    : `৳${advanceAmount} fixed`;

  return (
    <s-page heading="Form Design — Popup Checkout">
      {feedbackMsg && (
        <s-banner tone={fetcher.data?.error ? "critical" : "success"} onDismiss={() => {}}>
          {feedbackMsg}
        </s-banner>
      )}

      <s-stack direction="inline" gap="base" style={{ alignItems: "flex-start" }}>
        {/* ── Left: Settings Panel ── */}
        <s-box style={{ flex: 1, minWidth: "300px" }}>
          <fetcher.Form method="POST">
            {/* Visual */}
            <s-section heading="🎨 Visual Settings">
              <s-stack direction="block" gap="base">
                <s-stack direction="inline" gap="base" style={{ alignItems: "center" }}>
                  <s-text weight="bold" style={{ minWidth: "120px" }}>Primary Color</s-text>
                  <input
                    type="color"
                    name="primaryColor"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    style={{ width: "48px", height: "36px", cursor: "pointer", border: "none", padding: 0 }}
                  />
                  <s-text tone="subdued">{primaryColor}</s-text>
                </s-stack>

                <s-stack direction="inline" gap="base" style={{ alignItems: "center" }}>
                  <s-text weight="bold" style={{ minWidth: "120px" }}>Background Color</s-text>
                  <input
                    type="color"
                    name="bgColor"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    style={{ width: "48px", height: "36px", cursor: "pointer", border: "none", padding: 0 }}
                  />
                  <s-text tone="subdued">{bgColor}</s-text>
                </s-stack>

                <s-stack direction="block" gap="tight">
                  <s-text weight="bold">Form Title</s-text>
                  <input
                    name="formTitle"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Complete Your Order"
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

                <s-stack direction="block" gap="tight">
                  <s-text weight="bold">Button Text</s-text>
                  <input
                    name="buttonText"
                    value={buttonText}
                    onChange={(e) => setButtonText(e.target.value)}
                    placeholder="Place Order"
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
              </s-stack>
            </s-section>

            {/* Fields */}
            <s-section heading="📋 Form Fields">
              <s-stack direction="block" gap="tight">
                {[
                  { label: "Show Quantity", name: "showQuantity", val: showQuantity, set: setShowQuantity },
                  { label: "Show Address", name: "showAddress", val: showAddress, set: setShowAddress },
                  { label: "Show City/District", name: "showCity", val: showCity, set: setShowCity },
                  { label: "Show Area/Thana", name: "showArea", val: showArea, set: setShowArea },
                  { label: "Show Note Field", name: "showNote", val: showNote, set: setShowNote },
                ].map(({ label, name, val, set }) => (
                  <s-stack key={name} direction="inline" gap="base" style={{ alignItems: "center", padding: "6px 0", borderBottom: "1px solid #f0f0f0" }}>
                    <div
                      onClick={() => set(!val)}
                      style={{
                        width: "44px",
                        height: "24px",
                        borderRadius: "12px",
                        background: val ? "#008060" : "#c4cdd6",
                        cursor: "pointer",
                        position: "relative",
                        transition: "background 0.2s",
                        flexShrink: 0,
                      }}
                    >
                      <div
                        style={{
                          position: "absolute",
                          top: "3px",
                          left: val ? "23px" : "3px",
                          width: "18px",
                          height: "18px",
                          borderRadius: "50%",
                          background: "#fff",
                          transition: "left 0.2s",
                        }}
                      />
                    </div>
                    <input type="hidden" name={name} value={val ? "true" : "false"} />
                    <s-text>{label}</s-text>
                  </s-stack>
                ))}
              </s-stack>
            </s-section>

            {/* Advance Payment */}
            <s-section heading="💳 Advance Payment">
              {activeGateways.length === 0 ? (
                <s-box padding="base" background="subdued" borderRadius="base">
                  <s-paragraph>
                    Advance payment চালু করতে আগে{" "}
                    <s-link href="/app/settings">Settings → Payment Gateways</s-link> সেটআপ করুন।
                  </s-paragraph>
                </s-box>
              ) : (
                <s-stack direction="block" gap="base">
                  <s-stack direction="inline" gap="base" style={{ alignItems: "center" }}>
                    <div
                      onClick={() => setAdvanceEnabled(!advanceEnabled)}
                      style={{
                        width: "44px",
                        height: "24px",
                        borderRadius: "12px",
                        background: advanceEnabled ? "#008060" : "#c4cdd6",
                        cursor: "pointer",
                        position: "relative",
                        transition: "background 0.2s",
                        flexShrink: 0,
                      }}
                    >
                      <div
                        style={{
                          position: "absolute",
                          top: "3px",
                          left: advanceEnabled ? "23px" : "3px",
                          width: "18px",
                          height: "18px",
                          borderRadius: "50%",
                          background: "#fff",
                          transition: "left 0.2s",
                        }}
                      />
                    </div>
                    <input type="hidden" name="advancePaymentEnabled" value={advanceEnabled ? "true" : "false"} />
                    <s-text weight="bold">Enable Advance Payment</s-text>
                  </s-stack>

                  {advanceEnabled && (
                    <>
                      <s-stack direction="inline" gap="base" style={{ alignItems: "center" }}>
                        <input
                          type="radio"
                          name="usePercent"
                          value="false"
                          checked={!usePercent}
                          onChange={() => setUsePercent(false)}
                          id="fixed"
                        />
                        <label htmlFor="fixed">Fixed Amount (৳)</label>
                        <input
                          type="radio"
                          name="usePercent"
                          value="true"
                          checked={usePercent}
                          onChange={() => setUsePercent(true)}
                          id="percent"
                        />
                        <label htmlFor="percent">Percentage (%)</label>
                      </s-stack>

                      {!usePercent ? (
                        <s-stack direction="block" gap="tight">
                          <s-text weight="bold">Advance Amount (৳)</s-text>
                          <input
                            name="advanceAmount"
                            type="number"
                            min="0"
                            value={advanceAmount}
                            onChange={(e) => setAdvanceAmount(e.target.value)}
                            placeholder="e.g. 100"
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
                      ) : (
                        <s-stack direction="block" gap="tight">
                          <s-text weight="bold">Advance Percentage (%)</s-text>
                          <input
                            name="advancePercent"
                            type="number"
                            min="1"
                            max="100"
                            value={advancePercent}
                            onChange={(e) => setAdvancePercent(e.target.value)}
                            placeholder="e.g. 30"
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

                      <s-box padding="tight" background="subdued" borderRadius="base">
                        <s-text tone="subdued" style={{ fontSize: "12px" }}>
                          Active Gateways: {activeGateways.join(", ")}. কাস্টমার এই গেটওয়েগুলোর মাধ্যমে
                          অ্যাডভান্স পেমেন্ট করতে পারবে।
                        </s-text>
                      </s-box>
                    </>
                  )}
                </s-stack>
              )}
            </s-section>

            <s-button submit variant="primary" loading={isLoading} style={{ marginTop: "16px" }}>
              💾 Save Form Design
            </s-button>
          </fetcher.Form>
        </s-box>

        {/* ── Right: Live Preview ── */}
        <s-box style={{ flex: 1, minWidth: "300px" }}>
          <s-section heading="👁️ Live Preview">
            <FormPreview
              primaryColor={primaryColor}
              bgColor={bgColor}
              buttonText={buttonText}
              formTitle={formTitle}
              showQuantity={showQuantity}
              showAddress={showAddress}
              showCity={showCity}
              showArea={showArea}
              showNote={showNote}
              advanceEnabled={advanceEnabled}
              advanceLabel={advanceLabel}
            />
            <s-box padding="tight" background="subdued" borderRadius="base" style={{ marginTop: "12px" }}>
              <s-text tone="subdued" style={{ fontSize: "12px" }}>
                এই ফর্মটি আপনার Shopify store-এর প্রতিটি প্রোডাক্ট পেজে "Buy Now" বাটনে ক্লিক করলে
                popup হিসেবে দেখাবে।
              </s-text>
            </s-box>
          </s-section>
        </s-box>
      </s-stack>
    </s-page>
  );
}

export const headers = (headersArgs) => {
  return boundary.headers(headersArgs);
};
