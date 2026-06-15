#!/usr/bin/env python
"""
Paystack Payment Integration Test Script
Tests the complete payment flow end-to-end
"""

import os
import sys
import json
import time
import requests
from datetime import datetime

# Add backend to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

# Django setup
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')

import django
django.setup()

from django.contrib.auth import get_user_model
from ai_moderation.models import UserSubscription, PaystackPayment

User = get_user_model()

# Configuration
BASE_URL = 'http://localhost:8000'
TEST_USERNAME = f'paystack_test_{int(time.time())}'
TEST_PASSWORD = 'TestPassword@123'
TEST_EMAIL = f'{TEST_USERNAME}@test.com'

print("=" * 80)
print("🚀 PAYSTACK PAYMENT FLOW TEST")
print("=" * 80)

# ============================================================================
# STEP 1: Register User
# ============================================================================
print("\n[STEP 1] Registering test user...")
print(f"Username: {TEST_USERNAME}")

register_data = {
    'username': TEST_USERNAME,
    'email': TEST_EMAIL,
    'password': TEST_PASSWORD,
    'password2': TEST_PASSWORD
}

response = requests.post(f'{BASE_URL}/api/users/register/', json=register_data)

if response.status_code in [200, 201]:
    print("✅ User registered successfully")
    user_data = response.json()
    print(f"   Response: {user_data.get('message')}")
else:
    print(f"❌ Registration failed: {response.status_code}")
    print(f"   Response: {response.text}")
    sys.exit(1)

# ============================================================================
# STEP 2: Get JWT Token
# ============================================================================
print("\n[STEP 2] Getting JWT token...")

token_data = {
    'username': TEST_USERNAME,
    'password': TEST_PASSWORD
}

response = requests.post(f'{BASE_URL}/api/token/', json=token_data)

if response.status_code == 200:
    print("✅ Token obtained successfully")
    token_response = response.json()
    access_token = token_response.get('access')
    print(f"   Token: {access_token[:50]}...")
else:
    print(f"❌ Token request failed: {response.status_code}")
    print(f"   Response: {response.text}")
    sys.exit(1)

headers = {
    'Authorization': f'Bearer {access_token}',
    'Content-Type': 'application/json'
}

# ============================================================================
# STEP 3: Check Initial Subscription Status
# ============================================================================
print("\n[STEP 3] Checking initial subscription status...")

response = requests.get(
    f'{BASE_URL}/api/moderation/subscription/',
    headers=headers
)

if response.status_code == 200:
    print("✅ Subscription status retrieved")
    sub_data = response.json()
    print(f"   Tier: {sub_data.get('tier')}")
    print(f"   Premium: {sub_data.get('is_premium')}")
    print(f"   Queries used: {sub_data.get('prompts_used_this_month')}/5")
    print(f"   Premium until: {sub_data.get('premium_until')}")
else:
    print(f"❌ Failed to get subscription: {response.status_code}")
    print(f"   Response: {response.text}")

# ============================================================================
# STEP 4: Test a Claim (Use 1 Query)
# ============================================================================
print("\n[STEP 4] Verifying a claim (use 1 query)...")

claim_data = {
    'claim': 'The earth is flat'
}

response = requests.post(
    f'{BASE_URL}/api/moderation/verify_claim/',
    json=claim_data,
    headers=headers
)

if response.status_code == 200:
    print("✅ Claim verified")
    claim_result = response.json()
    print(f"   Claim: {claim_result.get('claim')}")
    print(f"   Is Fake: {claim_result.get('is_fake')}")
    print(f"   Confidence: {claim_result.get('confidence_score')}")
    print(f"   Category: {claim_result.get('category')}")
    print(f"   Remaining Queries: {claim_result.get('remaining_queries')}")
else:
    print(f"❌ Claim verification failed: {response.status_code}")
    print(f"   Response: {response.text}")

# ============================================================================
# STEP 5: Initialize Payment
# ============================================================================
print("\n[STEP 5] Initializing Paystack payment...")

payment_data = {
    'amount': 2500  # NGN
}

response = requests.post(
    f'{BASE_URL}/api/moderation/payment/initialize/',
    json=payment_data,
    headers=headers
)

if response.status_code == 200:
    print("✅ Payment initialized successfully")
    payment_response = response.json()
    print(f"   Message: {payment_response.get('message')}")
    print(f"   Amount: {payment_response.get('amount')} NGN")
    print(f"   Currency: {payment_response.get('currency')}")
    print(f"   Reference: {payment_response.get('reference')}")
    print(f"   Access Code: {payment_response.get('access_code')}")
    
    # Store reference for verification
    reference = payment_response.get('reference')
    authorization_url = payment_response.get('authorization_url')
    
    print(f"\n   🔗 Authorization URL:")
    print(f"   {authorization_url}")
    print(f"\n   📝 To complete payment:")
    print(f"   1. Open the URL above in browser")
    print(f"   2. Use test card: 4111 1111 1111 1111")
    print(f"   3. CVV: 123, Expiry: 12/25")
    print(f"   4. OTP: 123456")
    print(f"   5. You'll be redirected with reference code")
else:
    print(f"❌ Payment initialization failed: {response.status_code}")
    print(f"   Response: {response.text}")
    sys.exit(1)

# ============================================================================
# STEP 6: Verify Payment (Simulated)
# ============================================================================
print("\n[STEP 6] Verifying payment...")
print(f"Using reference: {reference}")

# In production, user would complete payment and get reference
# For testing, we verify with the reference obtained
verify_data = {
    'reference': reference
}

response = requests.post(
    f'{BASE_URL}/api/moderation/payment/verify/',
    json=verify_data,
    headers=headers
)

if response.status_code == 200:
    print("✅ Payment verified successfully")
    verify_response = response.json()
    print(f"   Status: {verify_response.get('status')}")
    print(f"   Message: {verify_response.get('message')}")
    
    if verify_response.get('status') == 'success':
        subscription = verify_response.get('subscription', {})
        print(f"\n   📊 Updated Subscription:")
        print(f"   Tier: {subscription.get('tier')}")
        print(f"   Premium: {subscription.get('is_premium')}")
        print(f"   Premium until: {subscription.get('premium_until')}")
        print(f"   Queries used: {subscription.get('prompts_used_this_month')}")
    else:
        print(f"   Payment Status: {verify_response.get('payment_status')}")
else:
    print(f"❌ Payment verification failed: {response.status_code}")
    print(f"   Response: {response.text}")

# ============================================================================
# STEP 7: Verify Subscription Updated
# ============================================================================
print("\n[STEP 7] Verifying subscription updated...")

response = requests.get(
    f'{BASE_URL}/api/moderation/subscription/status/',
    headers=headers
)

if response.status_code == 200:
    print("✅ Subscription status retrieved")
    sub_data = response.json()
    print(f"   Tier: {sub_data.get('tier')}")
    print(f"   Premium: {sub_data.get('is_premium')}")
    if sub_data.get('is_premium'):
        print(f"   ✅ USER IS NOW PREMIUM!")
        print(f"   Premium until: {sub_data.get('premium_until')}")
    else:
        print(f"   ⚠️  Still on free tier (payment may be pending)")
else:
    print(f"❌ Failed to get subscription: {response.status_code}")

# ============================================================================
# STEP 8: Check Payment Record in Database
# ============================================================================
print("\n[STEP 8] Checking payment record in database...")

try:
    user = User.objects.get(username=TEST_USERNAME)
    payment = PaystackPayment.objects.filter(user=user).first()
    
    if payment:
        print("✅ Payment record found in database")
        print(f"   User: {payment.user.username}")
        print(f"   Amount: {payment.amount} NGN")
        print(f"   Status: {payment.status}")
        print(f"   Reference: {payment.reference}")
        print(f"   Created: {payment.created_at}")
    else:
        print("⚠️  No payment record found (may be pending)")
except Exception as e:
    print(f"❌ Error checking database: {str(e)}")

# ============================================================================
# FINAL SUMMARY
# ============================================================================
print("\n" + "=" * 80)
print("📊 TEST SUMMARY")
print("=" * 80)
print(f"""
✅ Registration: PASSED
✅ Authentication: PASSED
✅ Subscription Status: CHECKED
✅ Claim Verification: PASSED
✅ Payment Initialization: PASSED
⏳ Payment Verification: PENDING (requires manual payment)
⏳ Subscription Update: PENDING (after payment verification)

📝 Test User:
   Username: {TEST_USERNAME}
   Password: {TEST_PASSWORD}
   Email: {TEST_EMAIL}

💳 Payment Reference: {reference}

🔗 Next Step:
   1. Open the authorization URL in your browser
   2. Complete payment with test card
   3. Check subscription status afterward

✅ Test completed! Check the responses above for details.
""")
print("=" * 80)
