#!/bin/bash

# Generate NEXTAUTH_SECRET
echo "🔐 Generating NEXTAUTH_SECRET..."
SECRET=$(openssl rand -base64 32)

echo ""
echo "✅ Generated secret:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "$SECRET"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Add this to your .env.production file:"
echo "NEXTAUTH_SECRET=\"$SECRET\""
echo ""
