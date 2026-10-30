import path from "node:path";
import type { Page } from "@playwright/test";

export function storageStatePath(email: string): string {
    return path.join(__dirname, ".auth", `${email.split("@")[0]}.json`);
}

export async function logIn(page: Page, email: string, password: string): Promise<void> {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Masuk Aplikasi" }).click();
}
