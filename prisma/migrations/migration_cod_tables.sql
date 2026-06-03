-- CreateTable
CREATE TABLE IF NOT EXISTS "Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "shopifyOrderId" TEXT NOT NULL,
    "orderNumber" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "customerAddress" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "area" TEXT,
    "productName" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "totalPrice" REAL NOT NULL,
    "advancePayment" REAL NOT NULL DEFAULT 0,
    "codAmount" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "courierName" TEXT,
    "courierTrackingId" TEXT,
    "courierStatus" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS "CourierSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "courierName" TEXT NOT NULL,
    "apiKey" TEXT,
    "apiSecret" TEXT,
    "username" TEXT,
    "password" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CourierSetting_shop_courierName_key" UNIQUE ("shop", "courierName")
);

CREATE TABLE IF NOT EXISTS "PaymentSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL,
    "gateway" TEXT NOT NULL,
    "merchantNumber" TEXT,
    "appKey" TEXT,
    "appSecret" TEXT,
    "storeId" TEXT,
    "storePassword" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "isSandbox" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PaymentSetting_shop_gateway_key" UNIQUE ("shop", "gateway")
);

CREATE TABLE IF NOT EXISTS "FormDesign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "shop" TEXT NOT NULL UNIQUE,
    "primaryColor" TEXT NOT NULL DEFAULT '#008060',
    "bgColor" TEXT NOT NULL DEFAULT '#ffffff',
    "buttonText" TEXT NOT NULL DEFAULT 'Place Order',
    "formTitle" TEXT NOT NULL DEFAULT 'Complete Your Order',
    "showQuantity" BOOLEAN NOT NULL DEFAULT true,
    "showAddress" BOOLEAN NOT NULL DEFAULT true,
    "showCity" BOOLEAN NOT NULL DEFAULT true,
    "showArea" BOOLEAN NOT NULL DEFAULT true,
    "showNote" BOOLEAN NOT NULL DEFAULT false,
    "advancePaymentEnabled" BOOLEAN NOT NULL DEFAULT false,
    "advanceAmount" REAL NOT NULL DEFAULT 0,
    "advancePercent" REAL NOT NULL DEFAULT 0,
    "usePercent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
