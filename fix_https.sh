#!/bin/bash

# Warna untuk output
GREEN='\033[0;32m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== Memperbaiki Setup HTTPS ===${NC}\n"

# 1. Install Root CA ke System Keychain (Membutuhkan Password)
echo -e "1. Menginstall Root CA ke Mac System Keychain..."
echo -e "${RED}Note: Jika diminta password, masukkan password login Mac anda.${NC}"
mkcert -install

if [ $? -ne 0 ]; then
    echo -e "${RED}Gagal menginstall mkcert. Pastikan anda memasukkan password dengan benar.${NC}"
    exit 1
fi

# 2. Hapus sertifikat lama
echo -e "\n2. Menghapus sertifikat lama..."
rm -f certs/localhost+3.pem certs/localhost+3-key.pem

# 3. Generate sertifikat baru
echo -e "3. Membuat sertifikat SSL baru..."
mkdir -p certs
# Ambil IP Address local
IP_ADDRESS=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -n 1)
echo -e "Detected IP: ${IP_ADDRESS}"

mkcert -key-file certs/localhost+3-key.pem -cert-file certs/localhost+3.pem localhost 127.0.0.1 $IP_ADDRESS ::1

# 4. Tampilkan lokasi CA untuk Android
CA_PATH="$(mkcert -CAROOT)/rootCA.pem"
echo -e "\n${GREEN}=== SETUP SELESAI ===${NC}"
echo -e "File Root CA ada di: ${CA_PATH}"
echo -e "\n${GREEN}Langkah selanjutnya untuk Android:${NC}"
echo "1. Transfer file 'rootCA.pem' di atas ke Android"
echo "2. Install sebagai 'CA Certificate' (Lihat panduan di HTTPS_SETUP.md)"
echo "3. Restart Chrome di Android"
echo "4. Jalankan 'npm run dev:https'"
