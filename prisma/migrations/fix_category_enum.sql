-- Migration: Change category from enum to varchar
-- Run this on production database to fix the Category enum issue

-- Step 1: Add new temporary column
ALTER TABLE "Business" ADD COLUMN "category_new" VARCHAR(10);

-- Step 2: Copy data from old column (if any existing data)
UPDATE "Business" SET "category_new" = "category"::text WHERE "category" IS NOT NULL;

-- Step 3: Drop old column
ALTER TABLE "Business" DROP COLUMN "category";

-- Step 4: Rename new column
ALTER TABLE "Business" RENAME COLUMN "category_new" TO "category";

-- Step 5: Drop the old enum type (if exists)
DROP TYPE IF EXISTS "Category";
