/** Setup project: login UI sekali per akun uji aktif, simpan storageState. */
import { expect, test as setup } from "@playwright/test";
import { TEST_ACCOUNTS, TEST_PASSWORD } from "../prisma/test-accounts";
import { logIn, storageStatePath } from "./steps";

for (const account of TEST_ACCOUNTS.filter((a) => a.isActive)) {
    setup(`login ${account.email}`, async ({ page }) => {
        await logIn(page, account.email, TEST_PASSWORD);
        // Login pertama setelah server start bisa >5 dtk di runner bps6500 (cold start).
        await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
        await page.context().storageState({ path: storageStatePath(account.email) });
    });
}
