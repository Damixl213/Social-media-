# 💰 PAYSTACK PAYMENT INTEGRATION GUIDE

## 🚀 Setup Instructions

### Step 1: Get Paystack Account & API Keys

1. Go to https://paystack.com (Africa's best payment platform)
2. Create account (free)
3. Get **API Keys**:
   - Go to: Settings → API Keys & Webhooks
   - Copy **Public Key** and **Secret Key**

### Step 2: Add Environment Variables

Create or update `.env` file in `backend/` directory:

```
PAYSTACK_PUBLIC_KEY=pk_live_xxxxx...
PAYSTACK_SECRET_KEY=sk_live_xxxxx...
```

### Step 3: Create Migrations

Run migrations to create PaystackPayment table:

```bash
python manage.py makemigrations ai_moderation
python manage.py migrate
```

### Step 4: Configure Webhook (Optional)

In Paystack Dashboard:
1. Settings → API Keys & Webhooks
2. Webhook URL: `https://yourdomain.com/api/moderation/payment/webhook/`
3. Select events: `charge.success`, `charge.failed`
4. Save

---

## 📊 Payment Flow

### User Journey:

```
1. User clicks "Upgrade to Premium"
   ↓
2. Frontend calls: POST /api/moderation/payment/initialize/
   ↓
3. Backend initializes payment with Paystack
   ↓
4. Paystack returns authorization URL
   ↓
5. Frontend redirects user to Paystack checkout
   ↓
6. User enters card details and pays
   ↓
7. User redirected back to app with reference code
   ↓
8. Frontend calls: POST /api/moderation/payment/verify/ (with reference)
   ↓
9. Backend verifies payment with Paystack
   ↓
10. If successful → Activate premium subscription
    ↓
11. User can use unlimited fact-checks
```

---

## 🔌 API ENDPOINTS

### 1️⃣ Initialize Payment

**Endpoint:** `POST /api/moderation/payment/initialize/`

**Headers:**
```
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json
```

**Request Body:**
```json
{
  "amount": 2500
}
```
(Optional - defaults to 2500 NGN)

**Response:**
```json
{
  "status": "success",
  "message": "Payment initialized. Redirect user to authorization URL.",
  "authorization_url": "https://checkout.paystack.com/vq6qfvzn9u67hjn",
  "access_code": "vq6qfvzn9u67hjn",
  "reference": "premium_12345_1234567890",
  "amount": 2500,
  "currency": "NGN"
}
```

**Frontend Action:**
Redirect user to `authorization_url`

---

### 2️⃣ Verify Payment

**Endpoint:** `POST /api/moderation/payment/verify/`

**Headers:**
```
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json
```

**Request Body:**
```json
{
  "reference": "premium_12345_1234567890"
}
```

**Response (if successful):**
```json
{
  "status": "success",
  "message": "Payment verified! Premium subscription activated.",
  "payment_status": "success",
  "subscription": {
    "tier": "premium",
    "is_premium": true,
    "premium_until": "2026-06-30T10:21:09Z",
    "prompts_used_this_month": 0
  }
}
```

**Response (if pending):**
```json
{
  "status": "pending",
  "message": "Payment is pending. Please try again later.",
  "payment_status": "pending"
}
```

---

### 3️⃣ Webhook Handler (Automatic)

**Endpoint:** `POST /api/moderation/payment/webhook/`

Paystack automatically calls this when payment is completed.

**No authentication needed** (Paystack verifies via signature)

---

## 💳 Supported Payment Methods

Paystack supports:
- ✅ Card (Visa, Mastercard, American Express)
- ✅ Bank Transfer
- ✅ USSD
- ✅ Unified Payments (GTB, Zenith, Stanbic)
- ✅ Mobile Money (MTN, Airtel, Vodafone)
- ✅ Apple Pay
- ✅ Google Pay

---

## 🧪 Testing Payment Flow

### Test with Postman

#### Step 1: Initialize Payment
```
POST http://localhost:8000/api/moderation/payment/initialize/
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "amount": 2500
}
```

Expected: `authorization_url` returned

#### Step 2: Open Authorization URL
Open the `authorization_url` in browser (you get test card details)

#### Step 3: Use Test Card

**Test Cards for Paystack:**
- Card: `4111 1111 1111 1111`
- CVV: `123`
- Expiry: `12/25`
- OTP: `123456`

#### Step 4: Get Reference Code
After payment, you get reference from:
- URL param: `?reference=xxx`
- OR browser console: `window.PaystackPop.setup()` callback

#### Step 5: Verify Payment
```
POST http://localhost:8000/api/moderation/payment/verify/
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json

{
  "reference": "premium_12345_1234567890"
}
```

Expected: `"status": "success"` and `"tier": "premium"`

---

## 🔐 Security Features

1. **Signature Verification**: Webhook signatures validated with HMAC
2. **API Key Protection**: Keys stored in environment variables
3. **User-Specific Payments**: Verified that payment matches requesting user
4. **Reference Uniqueness**: Each payment has unique reference
5. **Status Tracking**: Payment status stored in database

---

## 📱 Frontend Integration Example (React)

```javascript
// Initialize Payment
async function handleUpgrade() {
  const response = await fetch('/api/moderation/payment/initialize/', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ amount: 2500 })
  });
  
  const data = await response.json();
  
  // Redirect to Paystack
  window.location.href = data.authorization_url;
}

// Handle Callback
useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  const reference = params.get('reference');
  
  if (reference) {
    verifyPayment(reference);
  }
}, []);

async function verifyPayment(reference) {
  const response = await fetch('/api/moderation/payment/verify/', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ reference })
  });
  
  const data = await response.json();
  
  if (data.status === 'success') {
    alert('Premium activated!');
    // Update user tier in state
  }
}
```

---

## 📊 Admin Features

### View Payments in Django Admin

Go to: `http://localhost:8000/admin/ai_moderation/paystackpayment/`

See:
- User
- Amount (NGN)
- Status (pending/success/failed)
- Reference code
- Created date

### Filter by Status
- Click "Status" filter
- See pending, successful, failed payments

### Search by Reference
- Click search box
- Type reference code

---

## 🐛 Troubleshooting

### Issue: "PAYSTACK_SECRET_KEY not found"
**Solution:** Add to `.env` file:
```
PAYSTACK_SECRET_KEY=sk_live_xxxxx
```

### Issue: "Payment initialization failed"
**Solution:** 
1. Check API keys are correct
2. Check internet connection
3. Check Paystack server status
4. Check request body format

### Issue: Webhook not triggered
**Solution:**
1. Set webhook URL in Paystack dashboard
2. Make sure webhook endpoint is public (not localhost)
3. Check Paystack logs for errors
4. Verify webhook signature code

### Issue: "Payment verified but user not upgraded"
**Solution:**
1. Check payment status is 'success' (not 'pending')
2. Check PaystackPayment record in admin
3. Check UserSubscription was created
4. Check premium_until timestamp

---

## 💰 Pricing

### Current Setting:
- **Amount**: 2,500 NGN (~$6 USD)
- **Duration**: 30 days
- **Queries**: Unlimited

### To Change Price:
Edit `backend/core/settings.py`:
```python
PREMIUM_PRICE_NGN = 5000  # Change from 2500 to 5000
```

---

## 📈 Revenue Tracking

### View Revenue in Admin

1. Go to Paystack Dashboard
2. Analytics → Transactions
3. Filter by date range
4. See total revenue

### Export Payments

In Django Admin:
1. Go to Paystack Payments
2. Select payments
3. Action dropdown → Export as CSV

---

## 🚀 Production Checklist

- [ ] Set `DEBUG = False` in settings.py
- [ ] Use production API keys (sk_live_xxx)
- [ ] Configure webhook URL
- [ ] Test with real card (or ask Paystack for test)
- [ ] Set up SSL certificate
- [ ] Monitor payment logs
- [ ] Add email confirmations on payment
- [ ] Create refund policy

---

## 📞 Support

**Paystack Support:**
- Website: https://paystack.com
- Docs: https://paystack.com/docs/api/
- Help: https://paystack.com/support

**Your Bot Support:**
- Check logs: `python manage.py runserver` console
- Check admin: `/admin/ai_moderation/paystackpayment/`
- Check `.env`: Verify API keys

---

## 🎉 You're All Set!

Paystack is now integrated and ready to process payments! 💰

Users can:
1. ✅ Click "Upgrade to Premium"
2. ✅ Pay via card/bank/USSD
3. ✅ Get instant premium access
4. ✅ Use unlimited fact-checks

**Happy payments!** 🚀
