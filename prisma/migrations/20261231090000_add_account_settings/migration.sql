-- CreateTable
CREATE TABLE "account_settings" (
    "player" TEXT NOT NULL,
    "alt_accounts" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "account_settings_pkey" PRIMARY KEY ("player")
);

-- CreateIndex
CREATE INDEX "account_settings_alt_accounts_idx" ON "account_settings" USING GIN ("alt_accounts");

