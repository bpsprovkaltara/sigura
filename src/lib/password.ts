// Hash password memakai Bun.password (bcrypt) agar hash lama tetap valid.
// bcrypt hanya membaca 72 byte pertama, sedangkan Bun mem-pre-hash input yang
// lebih panjang; potong ke 72 byte supaya hasilnya sama dengan library bcrypt.
const BCRYPT_MAX_BYTES = 72;

function bcryptInput(password: string): Uint8Array {
  return new TextEncoder().encode(password).subarray(0, BCRYPT_MAX_BYTES);
}

export function hashPassword(password: string, cost = 12): Promise<string> {
  return Bun.password.hash(bcryptInput(password), { algorithm: "bcrypt", cost });
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return Bun.password.verify(bcryptInput(password), hash);
}
