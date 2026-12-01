# Local HTTPS for SIGURA development

Camera and location access on field devices require a secure context. [Development](../development.md) is the main setup; local certificates and CA are not production configuration.

## Local certificate

Install mkcert and its local CA. The development script reads fixed filenames; add the actual LAN IP as an mkcert argument without changing those names.

```sh
mkcert -install
mkcert -cert-file certs/localhost+3.pem -key-file certs/localhost+3-key.pem localhost 127.0.0.1 ::1
openssl x509 -in certs/localhost+3.pem -noout -dates -ext subjectAltName
mkcert -CAROOT
```

For phone access, regenerate with the current machine LAN IP as an additional SAN. Check SAN and expiration instead of assuming old values. The mkcert `rootCA.pem` can be installed as a CA certificate on a test Android device; menu names vary. Never share `rootCA-key.pem` or the server private key. This establishes local test-device trust, not a public CA.

## Run and access

```sh
bun run dev:https
```

Next listens on HTTP port 3000; local-ssl-proxy listens on HTTPS port 3001 on `0.0.0.0`. Use `https://localhost:3001` or the actual LAN IP on the same Wi-Fi and set `NEXTAUTH_URL` to the test origin for matching sessions and callbacks.

## PWA and testing limits

`next.config.ts` disables next-pwa in development. Development HTTPS enables a secure camera/GPS context but does not prove production service-worker or installation behavior. Smoke-test a production build in a test HTTPS environment and verify manifest, icons and worker registration. Exercise camera/GPS permissions, field contrast/touch, outbox ownership, offline status, offline-to-online submission and cold relaunch with pinned snapshots. Do not test retired V1 business-photo/IndexedDB flows or claim unsupported push notifications.

## Troubleshooting

- Untrusted certificate: verify device CA, SAN and expiration.
- Camera/GPS failure: check HTTPS port 3001, browser/device permissions and secure context.
- Connection failure: check Next/proxy, IP, Wi-Fi and targeted firewall rules; do not disable the firewall wholesale.
- IP changed: regenerate the certificate with the new SAN and the same filenames.
- PWA install missing: confirm a production build and inspect the manifest, icons and worker.

## References

[README](../../README.md), [development](../development.md), [PWA icons](pwa-icons-guide.md), [production operations](../operations.md).
