-- Migration: Update Category enum to KBLICategory (A-U)
-- This migration preserves existing data

-- Step 1: Create new KBLICategory enum type
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'KBLICategory') THEN
        CREATE TYPE "KBLICategory" AS ENUM ('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U');
    END IF;
END $$;

-- Step 2: Check if old Category column exists and what type it is
DO $$
DECLARE
    col_type text;
BEGIN
    -- Get current column type
    SELECT data_type INTO col_type
    FROM information_schema.columns
    WHERE table_name = 'Business' AND column_name = 'category';

    IF col_type IS NOT NULL THEN
        -- Add temporary column
        ALTER TABLE "Business" ADD COLUMN IF NOT EXISTS "category_new" "KBLICategory";

        -- Copy valid data (only A-U values)
        UPDATE "Business"
        SET "category_new" = "category"::text::"KBLICategory"
        WHERE "category" IS NOT NULL
        AND "category"::text IN ('A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','T','U');

        -- Drop old column
        ALTER TABLE "Business" DROP COLUMN "category";

        -- Rename new column
        ALTER TABLE "Business" RENAME COLUMN "category_new" TO "category";

        RAISE NOTICE 'Migration completed successfully!';
    ELSE
        RAISE NOTICE 'Column category does not exist, skipping migration.';
    END IF;
END $$;

-- Step 3: Drop old Category enum type if exists
DROP TYPE IF EXISTS "Category";

-- Step 4: Recreate index on category
DROP INDEX IF EXISTS "Business_category_idx";
CREATE INDEX "Business_category_idx" ON "Business"("category");

-- Verify migration
SELECT
    'Total businesses' as info,
    COUNT(*) as count
FROM "Business"
UNION ALL
SELECT
    'With category' as info,
    COUNT(*) as count
FROM "Business"
WHERE category IS NOT NULL;
